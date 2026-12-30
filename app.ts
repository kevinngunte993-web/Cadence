import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  ConnectorAuthError,
  type ConnectorContext,
  githubListRepos,
  vercelListProjects,
} from './connectors.ts';
import { executeConfirmedAction, runExecutiveAgent } from './agent.ts';
import {
  SESSION_COOKIE_NAME,
  getAppUrl,
  getGitHubSessionFromRequest,
  handleGetGitHubAuthStatus,
  handleGetGitHubAuthUrl,
  handleGitHubAuthCallback,
  handlePostGitHubLogout,
  isAllowedRequestOrigin,
  resolveEnvGitHubUserIfConfigured,
} from './githubAuth.ts';
import {
  VERCEL_SESSION_COOKIE_NAME,
  getVercelTokenFromRequest,
  handleConnectVercelToken,
  handleGetVercelStatus,
  handleLogoutVercel,
} from './vercelAuth.ts';
import {
  createVSCodeBridgeToken,
  generateVSCodeBridgeScript,
  getVSCodeBridgeStatus,
  pollBridgeJobs,
  resolveBridgeJobResult,
  updateBridgeHeartbeat,
  verifyVSCodeBridgeToken,
} from './vscodeBridge.ts';
import {
  BILLING_PACKS,
  TRIAL_INITIAL_CREDITS,
  activateFreeTrialWallet,
  activateOwnerWallet,
  createStripeCheckoutSession,
  deductMissionCredits,
  isOpenSourceAiConfigured,
  isStripeConfigured,
  sealWalletSummary,
  unsealAndVerifyWallet,
  updatePreferredTier,
  verifyFirebaseIdToken,
  verifyStripeCheckoutSession,
  type VerifiedFirebaseUser,
} from './billing.ts';
import { buildProjectZipBuffer, hasProjectSources } from './devZip.ts';
import type { AppLanguage, PreferredAiTier, WorkspaceBriefing } from '../src/types.ts';
import { estimateMissionCost } from '../src/lib/creditPricing.ts';

const VALID_LANGUAGES = new Set<AppLanguage>(['fr', 'en', 'es', 'zh', 'hi']);
const VALID_PACK_IDS = new Set(['starter', 'builder', 'studio']);
const VALID_TIERS = new Set<PreferredAiTier>(['auto', 'open_source', 'pro']);

export const app = express();

app.set('trust proxy', 1);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const ALLOWED_CONFIRM_TOOLS = new Set([
  'github_commit_file',
  'github_create_pull_request',
  'github_create_release',
  'vscode_run_terminal',
  'vercel_deploy_project',
]);

function isTrustedCookieOrigin(req: Request): boolean {
  const origin = req.headers.origin;
  if (!origin) return false;
  if (isAllowedRequestOrigin(origin)) return true;
  try {
    const parsedOrigin = new URL(origin);
    const rawHost = getHeaderString(req, 'x-forwarded-host') || getHeaderString(req, 'host');
    if (rawHost && parsedOrigin.host === rawHost) {
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function resolveBridgeOrigin(req: Request): string {
  const rawHost = getHeaderString(req, 'x-forwarded-host') || getHeaderString(req, 'host');
  if (rawHost && /^[a-zA-Z0-9.-]+(:\d+)?$/.test(rawHost)) {
    const protoHeader = getHeaderString(req, 'x-forwarded-proto');
    const isLocal = rawHost.startsWith('localhost') || rawHost.startsWith('127.0.0.1');
    const proto = protoHeader === 'https' || (!isLocal && req.secure !== false) ? 'https' : 'http';
    const candidate = `${proto}://${rawHost}`;
    if (
      isAllowedRequestOrigin(candidate) ||
      isLocal ||
      rawHost.endsWith('.run.app') ||
      rawHost.endsWith('.vercel.app')
    ) {
      return candidate;
    }
  }
  return getAppUrl();
}

function extractContext(req: Request, userId?: string): {
  ctx: ConnectorContext;
  githubLogin?: string;
  hasSessionCookie: boolean;
} {
  const hasSessionCookie = Boolean(
    req.cookies?.[SESSION_COOKIE_NAME] || req.cookies?.[VERCEL_SESSION_COOKIE_NAME]
  );
  const ghSession = getGitHubSessionFromRequest(req);
  const vercelInfo = getVercelTokenFromRequest(req);
  return {
    ctx: {
      githubAccessToken: ghSession?.accessToken,
      githubLogin: ghSession?.user.login,
      vercelToken: vercelInfo.token,
      vercelSource: vercelInfo.source,
      userId,
    },
    githubLogin: ghSession?.user.login,
    hasSessionCookie,
  };
}

function getHeaderString(req: Request, name: string): string | undefined {
  const val = req.headers[name.toLowerCase()];
  if (typeof val === 'string' && val.trim().length > 0) {
    return val.trim();
  }
  return undefined;
}

async function requireVerifiedFirebaseUser(
  req: Request,
  res: Response
): Promise<VerifiedFirebaseUser | null> {
  const idToken = getHeaderString(req, 'x-firebase-id-token');
  if (!idToken) {
    res.status(401).json({
      code: 'AUTH_REQUIRED',
      error: 'Veuillez vous connecter avec votre compte Google pour continuer.',
    });
    return null;
  }
  try {
    return await verifyFirebaseIdToken(idToken);
  } catch (err) {
    res.status(401).json({
      code: 'AUTH_INVALID',
      error: err instanceof Error ? err.message : 'Authentification invalide.',
    });
    return null;
  }
}

// ============================================================================
// HEALTH & GITHUB 3P OAUTH
// ============================================================================

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.get('/api/project-zip', async (req: Request, res: Response) => {
  if (process.env.NODE_ENV === 'production') {
    const fbUser = await requireVerifiedFirebaseUser(req, res);
    if (!fbUser) return;
  }

  const rootDir = process.cwd();
  if (!hasProjectSources(rootDir)) {
    res.status(404).json({
      error:
        'Les fichiers sources complets ne sont pas disponibles sur cet environnement hébergé. Téléchargez le projet depuis l’aperçu AI Studio ou GitHub.',
    });
    return;
  }

  const zipBuffer = buildProjectZipBuffer(rootDir);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', 'attachment; filename="cadence-workspace.zip"');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', String(zipBuffer.length));
  res.send(zipBuffer);
});

app.get('/api/auth/url', handleGetGitHubAuthUrl);
app.get(['/auth/callback', '/auth/callback/'], handleGitHubAuthCallback);
app.get('/api/auth/status', (req: Request, res: Response, next) => {
  handleGetGitHubAuthStatus(req, res).catch(next);
});
app.post('/api/auth/logout', handlePostGitHubLogout);

// ============================================================================
// VERCEL DIRECT OR AUTOMATIC GITHUB-HUB DEPLOY AUTHENTICATION
// ============================================================================

app.get('/api/vercel/status', async (req: Request, res: Response) => {
  const vercelInfo = getVercelTokenFromRequest(req);
  if (vercelInfo.token) {
    res.json({
      connected: true,
      source: vercelInfo.source,
      username: vercelInfo.username,
      email: vercelInfo.email,
    });
    return;
  }

  const ghSession = getGitHubSessionFromRequest(req);
  if (ghSession) {
    const resolvedUser =
      ghSession.user.login === 'github-auto'
        ? (await resolveEnvGitHubUserIfConfigured()) || ghSession.user
        : ghSession.user;
    res.json({
      connected: true,
      source: 'github_auto',
      username: resolvedUser.login,
      githubLogin: resolvedUser.login,
    });
    return;
  }

  await handleGetVercelStatus(req, res);
});

app.post('/api/vercel/connect', async (req: Request, res: Response) => {
  if (req.headers.origin && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  await handleConnectVercelToken(req, res);
});

app.post('/api/vercel/logout', async (req: Request, res: Response) => {
  if (!isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  handleLogoutVercel(req, res);
});

// ============================================================================
// VS CODE & INTEGRATED TERMINAL BRIDGE
// ============================================================================

app.get('/api/vscode/status', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;
  const status = getVSCodeBridgeStatus(fbUser.uid);
  const bridgeToken = createVSCodeBridgeToken(fbUser.uid, fbUser.email);

  if (status.connected) {
    res.json({
      ...status,
      connected: true,
      mode: 'local_bridge',
      bridgeToken,
    });
    return;
  }

  const ghSession = getGitHubSessionFromRequest(req);
  if (ghSession) {
    const resolvedUser =
      ghSession.user.login === 'github-auto'
        ? (await resolveEnvGitHubUserIfConfigured()) || ghSession.user
        : ghSession.user;
    res.json({
      ...status,
      connected: true,
      mode: 'github_auto',
      workspaceName: resolvedUser.login,
      bridgeToken,
    });
    return;
  }

  res.json({
    ...status,
    connected: false,
    mode: 'offline',
    bridgeToken,
  });
});

app.get('/api/vscode/bridge-script', (req: Request, res: Response) => {
  const rawToken = typeof req.query.token === 'string' ? req.query.token : undefined;
  const verified = verifyVSCodeBridgeToken(rawToken);
  if (!verified || !rawToken) {
    res.status(401).type('text/plain').send('Jeton VS Code Bridge invalide ou manquant.');
    return;
  }
  const origin = resolveBridgeOrigin(req);
  const script = generateVSCodeBridgeScript(origin, rawToken);
  if (req.query.download === '1') {
    res.setHeader('Content-Disposition', 'attachment; filename="cadence-bridge.mjs"');
  }
  res.type('application/javascript; charset=utf-8').send(script);
});

app.post('/api/vscode/bridge/poll', async (req: Request, res: Response) => {
  const bridgeToken = getHeaderString(req, 'x-bridge-token');
  const verified = verifyVSCodeBridgeToken(bridgeToken);
  if (!verified) {
    res.status(401).json({ error: 'Jeton VS Code Bridge invalide.' });
    return;
  }
  const body = req.body as {
    workspaceName?: unknown;
    workspaceDir?: unknown;
    gitBranch?: unknown;
    gitRemote?: unknown;
  };
  updateBridgeHeartbeat(verified.uid, {
    workspaceName: typeof body?.workspaceName === 'string' ? body.workspaceName : undefined,
    workspaceDir: typeof body?.workspaceDir === 'string' ? body.workspaceDir : undefined,
    gitBranch: typeof body?.gitBranch === 'string' ? body.gitBranch : undefined,
    gitRemote: typeof body?.gitRemote === 'string' ? body.gitRemote : undefined,
  });
  const jobs = await pollBridgeJobs(verified.uid);
  res.json({ jobs });
});

app.post('/api/vscode/bridge/result', (req: Request, res: Response) => {
  const bridgeToken = getHeaderString(req, 'x-bridge-token');
  const verified = verifyVSCodeBridgeToken(bridgeToken);
  if (!verified) {
    res.status(401).json({ error: 'Jeton VS Code Bridge invalide.' });
    return;
  }
  const body = req.body as {
    jobId?: unknown;
    ok?: unknown;
    data?: unknown;
    error?: unknown;
  };
  if (typeof body?.jobId !== 'string' || !body.jobId) {
    res.status(400).json({ error: 'jobId manquant.' });
    return;
  }
  const data =
    body.data && typeof body.data === 'object' && !Array.isArray(body.data)
      ? (body.data as Record<string, unknown>)
      : undefined;
  const resolved = resolveBridgeJobResult(
    verified.uid,
    body.jobId,
    Boolean(body.ok),
    data,
    typeof body.error === 'string' ? body.error : undefined
  );
  res.json({ ok: resolved });
});

// ============================================================================
// BILLING, PAID ACCOUNT ACTIVATION & CREDIT WALLET
// ============================================================================

app.get('/api/billing/config', (_req: Request, res: Response) => {
  res.json({
    stripeConfigured: isStripeConfigured(),
    openSourceAiConfigured: isOpenSourceAiConfigured(),
    openSourceModel: isOpenSourceAiConfigured()
      ? process.env['OPEN_SOURCE_AI_MODEL']?.trim()
      : undefined,
    trialCredits: TRIAL_INITIAL_CREDITS,
    packs: BILLING_PACKS,
  });
});

app.post('/api/billing/sync', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const body = req.body as { walletToken?: unknown; trialClaimed?: unknown };
  const token =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');

  const ledger = unsealAndVerifyWallet(token, fbUser, Boolean(body?.trialClaimed));
  const wallet = sealWalletSummary(ledger);

  res.json({
    wallet,
    isOwnerAdmin: fbUser.isOwnerAdmin,
    stripeConfigured: isStripeConfigured(),
    openSourceAiConfigured: isOpenSourceAiConfigured(),
  });
});

app.post('/api/billing/activate-trial', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const body = req.body as { walletToken?: unknown; trialClaimed?: unknown };
  const token =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');

  try {
    const wallet = activateFreeTrialWallet(fbUser, token, Boolean(body?.trialClaimed));
    res.json({ wallet });
  } catch (err) {
    res.status(409).json({
      code: 'TRIAL_ALREADY_CLAIMED',
      error:
        err instanceof Error
          ? err.message
          : 'Essai gratuit déjà utilisé sur ce compte.',
    });
  }
});

app.post('/api/billing/activate-owner', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  if (!fbUser.isOwnerAdmin) {
    res.status(403).json({
      error: 'Activation directe réservée au propriétaire vérifié.',
    });
    return;
  }

  const body = req.body as { walletToken?: unknown };
  const token =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');

  try {
    const wallet = activateOwnerWallet(fbUser, token);
    res.json({ wallet });
  } catch (err) {
    res.status(403).json({
      error: err instanceof Error ? err.message : 'Activation propriétaire refusée.',
    });
  }
});

app.post('/api/billing/tier', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const body = req.body as { preferredTier?: unknown; walletToken?: unknown };
  if (
    typeof body?.preferredTier !== 'string' ||
    !VALID_TIERS.has(body.preferredTier as PreferredAiTier)
  ) {
    res.status(400).json({ error: 'Niveau de routage IA invalide.' });
    return;
  }

  const token =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');

  const wallet = updatePreferredTier(fbUser, token, body.preferredTier as PreferredAiTier);
  res.json({ wallet });
});

app.post('/api/billing/create-checkout-session', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const body = req.body as { packId?: unknown };
  if (typeof body?.packId !== 'string' || !VALID_PACK_IDS.has(body.packId)) {
    res.status(400).json({ error: 'Pack de crédits invalide.' });
    return;
  }

  if (!isStripeConfigured()) {
    res.status(503).json({
      code: 'STRIPE_NOT_CONFIGURED',
      error:
        'Stripe n’est pas encore configuré. Ajoutez STRIPE_SECRET_KEY dans Settings > Secrets ou vos variables Vercel pour activer le paiement par carte.',
    });
    return;
  }

  try {
    const session = await createStripeCheckoutSession(
      fbUser,
      body.packId as 'starter' | 'builder' | 'studio',
      req.headers.origin
    );
    res.json(session);
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Erreur lors de la création du paiement Stripe.',
    });
  }
});

app.post('/api/billing/verify-session', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const body = req.body as { sessionId?: unknown; walletToken?: unknown };
  if (typeof body?.sessionId !== 'string' || !body.sessionId.trim()) {
    res.status(400).json({ error: 'Identifiant de session Stripe manquant.' });
    return;
  }

  const token =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');

  try {
    const result = await verifyStripeCheckoutSession(fbUser, body.sessionId, token);
    res.json(result);
  } catch (err) {
    res.status(400).json({
      error: err instanceof Error ? err.message : 'Vérification Stripe impossible.',
    });
  }
});

// ============================================================================
// ENGINEERING WORKSPACE BRIEFING (VS CODE, GITHUB, VERCEL)
// ============================================================================

app.get('/api/workspace/briefing', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const walletToken = getHeaderString(req, 'x-wallet-token');
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);
  if (!ledger.accountPaid) {
    res.status(402).json({
      code: 'ACCOUNT_PAYMENT_REQUIRED',
      error: 'Un compte activé et payant est requis pour synchroniser votre espace de travail.',
    });
    return;
  }

  const { ctx } = extractContext(req, fbUser.uid);
  const ghSession = getGitHubSessionFromRequest(req);
  const resolvedGhUser =
    ghSession && ghSession.user.login === 'github-auto'
      ? (await resolveEnvGitHubUserIfConfigured()) || ghSession.user
      : ghSession?.user;
  const vscodeStatus = getVSCodeBridgeStatus(fbUser.uid);
  const bridgeToken = createVSCodeBridgeToken(fbUser.uid, fbUser.email);

  const [githubRes, vercelRes] = await Promise.allSettled([
    githubListRepos(ctx, { perPage: 8 }),
    vercelListProjects(ctx, { limit: 8 }),
  ]);

  const topRepo =
    githubRes.status === 'fulfilled' ? githubRes.value.repos[0] : undefined;

  const vscodeBriefing: WorkspaceBriefing['vscode'] = vscodeStatus.connected
    ? {
        ...vscodeStatus,
        connected: true,
        mode: 'local_bridge',
        bridgeToken,
      }
    : ghSession
    ? {
        connected: true,
        mode: 'github_auto',
        workspaceName: topRepo?.fullName || resolvedGhUser?.login || 'GitHub Workspace',
        linkedRepo: topRepo?.fullName,
        gitBranch: topRepo?.defaultBranch || 'main',
        gitRemote: topRepo ? `https://github.com/${topRepo.fullName}.git` : undefined,
        bridgeToken,
      }
    : {
        ...vscodeStatus,
        connected: false,
        mode: 'offline',
        bridgeToken,
      };

  const briefing: WorkspaceBriefing = {
    vscode: vscodeBriefing,
    github:
      githubRes.status === 'fulfilled'
        ? {
            connected: true,
            user: resolvedGhUser,
            repos: githubRes.value.repos,
          }
        : {
            connected: !(githubRes.reason instanceof ConnectorAuthError),
            user: resolvedGhUser,
            error:
              githubRes.reason instanceof Error
                ? githubRes.reason.message
                : 'Impossible de charger GitHub.',
            repos: [],
          },
    vercel:
      vercelRes.status === 'fulfilled'
        ? {
            connected: true,
            source: vercelRes.value.source,
            projects: vercelRes.value.projects,
          }
        : {
            connected: !(vercelRes.reason instanceof ConnectorAuthError),
            error:
              vercelRes.reason instanceof Error
                ? vercelRes.reason.message
                : 'Impossible de charger Vercel.',
            projects: [],
          },
  };

  res.json(briefing);
});

// ============================================================================
// EXECUTIVE ASSISTANT AGENT & ACTION CONFIRMATION (PAY-PER-MISSION)
// ============================================================================

app.post('/api/assistant/chat', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const { ctx, githubLogin, hasSessionCookie } = extractContext(req, fbUser.uid);
  if (hasSessionCookie && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const body = req.body as {
    messages?: Array<{ role?: unknown; content?: unknown }>;
    timeZone?: unknown;
    language?: unknown;
    walletToken?: unknown;
    preferredTier?: unknown;
  };

  const walletToken =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);

  if (!ledger.accountPaid) {
    res.status(402).json({
      code: 'ACCOUNT_PAYMENT_REQUIRED',
      error:
        'Votre compte doit être activé par un paiement avant de pouvoir lancer des missions.',
    });
    return;
  }

  const preferredTier: PreferredAiTier =
    typeof body?.preferredTier === 'string' && VALID_TIERS.has(body.preferredTier as PreferredAiTier)
      ? (body.preferredTier as PreferredAiTier)
      : ledger.preferredTier;

  if (!Array.isArray(body?.messages) || body.messages.length === 0) {
    res.status(400).json({ error: 'Le tableau de messages est requis.' });
    return;
  }

  const sanitizedMessages = body.messages
    .filter(
      (m): m is { role: 'user' | 'assistant'; content: string } =>
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    )
    .slice(-16);

  if (sanitizedMessages.length === 0) {
    res.status(400).json({ error: 'Aucun message valide fourni.' });
    return;
  }

  const latestUserPrompt =
    [...sanitizedMessages].reverse().find((m) => m.role === 'user')?.content || '';
  const estimate = estimateMissionCost(latestUserPrompt, preferredTier);

  if (ledger.creditsBalance < estimate.minCredits) {
    res.status(402).json({
      code: 'INSUFFICIENT_CREDITS',
      requiredCredits: estimate.minCredits,
      estimatedMaxCredits: estimate.maxCredits,
      availableCredits: ledger.creditsBalance,
      error: `Crédits insuffisants : cette mission nécessite au minimum ${estimate.minCredits} crédit${estimate.minCredits > 1 ? 's' : ''} (solde actuel : ${ledger.creditsBalance}). Rechargez votre portefeuille dans Facturation & Crédits.`,
    });
    return;
  }

  const timeZone = typeof body.timeZone === 'string' ? body.timeZone : 'Europe/Paris';
  const language: AppLanguage =
    typeof body.language === 'string' && VALID_LANGUAGES.has(body.language as AppLanguage)
      ? (body.language as AppLanguage)
      : 'fr';

  try {
    const result = await runExecutiveAgent(ctx, {
      messages: sanitizedMessages,
      timeZone,
      userEmail: fbUser.email,
      githubLogin,
      language,
      preferredTier,
    });

    const actualDeducted = Math.max(0, Math.min(result.routing.creditsCharged, ledger.creditsBalance));
    const updatedWallet = deductMissionCredits(ledger, actualDeducted);
    res.json({
      ...result,
      routing: {
        ...result.routing,
        creditsCharged: actualDeducted,
      },
      wallet: updatedWallet,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erreur serveur lors de l’exécution.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/assistant/confirm-action', async (req: Request, res: Response) => {
  const fbUser = await requireVerifiedFirebaseUser(req, res);
  if (!fbUser) return;

  const { ctx, hasSessionCookie } = extractContext(req, fbUser.uid);
  if (hasSessionCookie && !isTrustedCookieOrigin(req)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }

  const body = req.body as {
    toolName?: unknown;
    args?: unknown;
    walletToken?: unknown;
  };

  const walletToken =
    typeof body?.walletToken === 'string'
      ? body.walletToken
      : getHeaderString(req, 'x-wallet-token');
  const ledger = unsealAndVerifyWallet(walletToken, fbUser);
  if (!ledger.accountPaid) {
    res.status(402).json({
      ok: false,
      code: 'ACCOUNT_PAYMENT_REQUIRED',
      error: 'Compte payant requis pour confirmer cette action.',
    });
    return;
  }

  if (typeof body?.toolName !== 'string' || !ALLOWED_CONFIRM_TOOLS.has(body.toolName)) {
    res.status(400).json({ error: 'Type d’action invalide ou non autorisé.' });
    return;
  }

  if (!body.args || typeof body.args !== 'object' || Array.isArray(body.args)) {
    res.status(400).json({ error: 'Paramètres d’action invalides.' });
    return;
  }

  try {
    const outcome = await executeConfirmedAction(
      ctx,
      body.toolName,
      body.args as Record<string, unknown>
    );
    res.json({ ok: true, ...outcome });
  } catch (err) {
    if (err instanceof ConnectorAuthError) {
      res.status(401).json({
        ok: false,
        authErrorService: err.service,
        error: err.message,
      });
      return;
    }
    const msg = err instanceof Error ? err.message : 'Échec lors de l’exécution confirmée.';
    res.status(500).json({ ok: false, error: msg });
  }
});

export default app;
