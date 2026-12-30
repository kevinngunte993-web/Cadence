import crypto from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PENDING_STATES = 1000;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const MAX_SESSIONS = 5000;

export const STATE_COOKIE_NAME = 'oauth_state_nonce';
export const SESSION_COOKIE_NAME = 'oauth_session';

const PROVIDER_AUTHORIZE_URL = 'https://github.com/login/oauth/authorize';
const PROVIDER_TOKEN_URL = 'https://github.com/login/oauth/access_token';
const PROVIDER_SCOPE = 'repo read:user';

export interface GitHubUserProfile {
  login: string;
  name: string | null;
  avatarUrl: string;
  htmlUrl: string;
}

interface PendingStateEntry {
  nonceHash: string;
  expiresAt: number;
}

interface SessionPayload {
  accessToken: string;
  user: GitHubUserProfile;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __oauthPendingStates?: Map<string, PendingStateEntry>;
  __oauthConsumedStates?: Map<string, number>;
  __oauthSessions?: Map<string, SessionPayload>;
  __oauthFallbackSealKey?: Buffer;
  __oauthEnvTokenCache?: { tokenHash: string; user: GitHubUserProfile; fetchedAt: number };
};

const pendingStates = (globalStore.__oauthPendingStates ??= new Map());
const consumedStates = (globalStore.__oauthConsumedStates ??= new Map());
const sessions = (globalStore.__oauthSessions ??= new Map());

function getSealKey(): Buffer {
  const secretSource =
    process.env['SESSION_SECRET'] ||
    process.env['GITHUB_CLIENT_SECRET'] ||
    process.env['GEMINI_API_KEY'];

  if (secretSource && secretSource.trim().length > 0) {
    return crypto.createHash('sha256').update(`cadence-oauth:${secretSource}`).digest();
  }

  if (!globalStore.__oauthFallbackSealKey) {
    globalStore.__oauthFallbackSealKey = crypto.randomBytes(32);
  }
  return globalStore.__oauthFallbackSealKey;
}

function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value, 'utf8').digest('hex');
}

function hmacHex(value: string): string {
  return crypto.createHmac('sha256', getSealKey()).update(value, 'utf8').digest('hex');
}

function sealSessionPayload(payload: SessionPayload): string {
  const key = getSealKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unsealSessionPayload(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const cached = sessions.get(token);
  if (cached) {
    if (cached.expiresAt <= Date.now()) {
      sessions.delete(token);
      return null;
    }
    return cached;
  }

  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) return null;

    const decipher = crypto.createDecipheriv('aes-256-gcm', getSealKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as SessionPayload;
    if (!parsed?.accessToken || !parsed?.user?.login || typeof parsed.expiresAt !== 'number') {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      return null;
    }
    cacheSession(token, parsed);
    return parsed;
  } catch {
    return null;
  }
}

function cacheSession(cookieValue: string, payload: SessionPayload): void {
  const now = Date.now();
  for (const [key, entry] of sessions.entries()) {
    if (entry.expiresAt <= now) sessions.delete(key);
  }
  while (sessions.size >= MAX_SESSIONS) {
    const oldestKey = sessions.keys().next().value;
    if (!oldestKey) break;
    sessions.delete(oldestKey);
  }
  sessions.set(cookieValue, payload);
}

export function getAppUrl(): string {
  const explicit = process.env['APP_URL'];
  if (explicit && explicit.trim().length > 0) {
    return explicit.trim().replace(/\/+$/, '');
  }
  const vercelProd = process.env['VERCEL_PROJECT_PRODUCTION_URL'];
  if (vercelProd && vercelProd.trim().length > 0) {
    return `https://${vercelProd.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }
  const vercelUrl = process.env['VERCEL_URL'];
  if (vercelUrl && vercelUrl.trim().length > 0) {
    return `https://${vercelUrl.trim().replace(/^https?:\/\//, '').replace(/\/+$/, '')}`;
  }
  return 'http://localhost:3000';
}

export function getExpectedOrigin(): string {
  return new URL(getAppUrl()).origin;
}

export function getAllowedOrigins(): Set<string> {
  const origins = new Set<string>();
  origins.add(getExpectedOrigin());
  for (const envKey of ['APP_URL', 'VERCEL_PROJECT_PRODUCTION_URL', 'VERCEL_URL']) {
    const raw = process.env[envKey];
    if (!raw || !raw.trim()) continue;
    const normalized = raw.trim().startsWith('http') ? raw.trim() : `https://${raw.trim()}`;
    try {
      origins.add(new URL(normalized).origin);
    } catch {
      // Ignore malformed env values
    }
  }
  return origins;
}

export function isAllowedRequestOrigin(originHeader: string | undefined): boolean {
  if (!originHeader) return false;
  return getAllowedOrigins().has(originHeader);
}

export function getRedirectUri(callbackPath = '/auth/callback'): string {
  return `${getAppUrl()}${callbackPath}`;
}

export function createOAuthState(): { state: string; nonce: string } {
  const now = Date.now();
  for (const [key, entry] of pendingStates.entries()) {
    if (entry.expiresAt <= now) pendingStates.delete(key);
  }
  for (const [key, exp] of consumedStates.entries()) {
    if (exp <= now) consumedStates.delete(key);
  }
  while (pendingStates.size >= MAX_PENDING_STATES) {
    const oldestKey = pendingStates.keys().next().value;
    if (!oldestKey) break;
    pendingStates.delete(oldestKey);
  }

  const stateId = crypto.randomBytes(16).toString('hex');
  const nonce = crypto.randomBytes(32).toString('hex');
  const nonceHash = sha256Hex(nonce);
  const expiresAt = now + STATE_TTL_MS;

  // Bind state both in memory and via signed payload so serverless invocations also validate safely
  const payload = `${stateId}.${nonceHash}.${expiresAt}`;
  const sig = hmacHex(payload);
  const state = `${payload}.${sig}`;

  pendingStates.set(state, { nonceHash, expiresAt });
  return { state, nonce };
}

export function consumeOAuthState(
  incomingState: string | undefined,
  cookieNonce: string | undefined
): boolean {
  if (!incomingState || !cookieNonce) return false;

  const actualBuf = Buffer.from(sha256Hex(cookieNonce), 'utf8');
  const entry = pendingStates.get(incomingState);
  if (entry) {
    pendingStates.delete(incomingState);
    if (entry.expiresAt <= Date.now()) return false;
    const expectedBuf = Buffer.from(entry.nonceHash, 'utf8');
    return (
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf)
    );
  }

  // Fallback verification for cross-instance serverless environments (still requires browser cookie nonce)
  const parts = incomingState.split('.');
  if (parts.length !== 4) return false;
  const [stateId, nonceHash, expStr, sig] = parts;
  const exp = Number(expStr);
  if (!stateId || !nonceHash || !Number.isFinite(exp) || exp <= Date.now()) {
    return false;
  }
  if (consumedStates.has(stateId)) return false;

  const expectedSig = hmacHex(`${stateId}.${nonceHash}.${expStr}`);
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedSigBuf = Buffer.from(expectedSig, 'utf8');
  if (
    sigBuf.length !== expectedSigBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedSigBuf)
  ) {
    return false;
  }

  const expectedNonceBuf = Buffer.from(nonceHash, 'utf8');
  if (
    expectedNonceBuf.length !== actualBuf.length ||
    !crypto.timingSafeEqual(expectedNonceBuf, actualBuf)
  ) {
    return false;
  }

  consumedStates.set(stateId, exp);
  return true;
}

export function getGitHubSessionFromRequest(req: Request): SessionPayload | null {
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const fromCookie = unsealSessionPayload(cookieVal);
  if (fromCookie) return fromCookie;

  const envToken = process.env['GITHUB_TOKEN']?.trim();
  if (envToken) {
    const tokenHash = sha256Hex(envToken);
    const cached = globalStore.__oauthEnvTokenCache;
    if (cached && cached.tokenHash === tokenHash) {
      return {
        accessToken: envToken,
        user: cached.user,
        expiresAt: Date.now() + SESSION_TTL_MS,
      };
    }
    return {
      accessToken: envToken,
      user: {
        login: 'github-auto',
        name: 'GitHub',
        avatarUrl: '',
        htmlUrl: 'https://github.com',
      },
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
  }
  return null;
}

export async function resolveEnvGitHubUserIfConfigured(): Promise<GitHubUserProfile | null> {
  const envToken = process.env['GITHUB_TOKEN']?.trim();
  if (!envToken) return null;
  const tokenHash = sha256Hex(envToken);
  const cached = globalStore.__oauthEnvTokenCache;
  if (cached && cached.tokenHash === tokenHash && Date.now() - cached.fetchedAt < 10 * 60 * 1000) {
    return cached.user;
  }
  try {
    const resp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${envToken}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Cadence-Engineering-Agent',
      },
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      login?: string;
      name?: string | null;
      avatar_url?: string;
      html_url?: string;
    };
    if (!data.login) return null;
    const profile: GitHubUserProfile = {
      login: data.login,
      name: data.name ?? null,
      avatarUrl: data.avatar_url ?? '',
      htmlUrl: data.html_url ?? `https://github.com/${data.login}`,
    };
    globalStore.__oauthEnvTokenCache = {
      tokenHash,
      user: profile,
      fetchedAt: Date.now(),
    };
    return profile;
  } catch {
    return null;
  }
}

export function renderOAuthCallbackHtml(success: boolean, errorMessage?: string): string {
  const payload = success
    ? { type: 'OAUTH_AUTH_SUCCESS' }
    : { type: 'OAUTH_AUTH_ERROR', error: errorMessage || "L'authentification GitHub a échoué." };
  const safeJson = JSON.stringify(payload).replace(/</g, '\\u003c');
  const fallbackTarget = success
    ? '/?github_connected=1'
    : `/?github_error=${encodeURIComponent(errorMessage || "L'authentification GitHub a échoué.")}`;
  const safeRedirect = JSON.stringify(fallbackTarget).replace(/</g, '\\u003c');
  const statusText = success
    ? 'Connexion GitHub réussie. Redirection vers Cadence...'
    : 'Échec de la connexion GitHub. Redirection vers Cadence...';

  return `<!doctype html>
<html lang="fr">
  <head>
    <meta charset="utf-8" />
    <title>Connexion GitHub · Cadence</title>
  </head>
  <body style="font-family: system-ui, -apple-system, sans-serif; padding: 24px; color: #0f172a;">
    <script>
      (function () {
        var msg = ${safeJson};
        if (window.opener) {
          window.opener.postMessage(msg, window.location.origin);
          window.close();
        } else {
          window.location.replace(${safeRedirect});
        }
      })();
    </script>
    <p>${statusText}</p>
  </body>
</html>`;
}

const BASE_COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
};

const STATE_COOKIE_BASE: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/auth/callback',
};

export function handleGetGitHubAuthUrl(_req: Request, res: Response): void {
  const clientId = process.env['GITHUB_CLIENT_ID'];
  if (!clientId || !clientId.trim()) {
    res.status(500).json({
      error: "GITHUB_CLIENT_ID n'est pas configuré dans Settings > Secrets.",
    });
    return;
  }

  const { state, nonce } = createOAuthState();
  res.cookie(STATE_COOKIE_NAME, nonce, {
    ...STATE_COOKIE_BASE,
    maxAge: STATE_TTL_MS,
  });

  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: getRedirectUri('/auth/callback'),
    scope: PROVIDER_SCOPE,
    state,
  });

  res.json({ url: `${PROVIDER_AUTHORIZE_URL}?${params.toString()}` });
}

export async function handleGitHubAuthCallback(req: Request, res: Response): Promise<void> {
  const error = typeof req.query['error'] === 'string' ? req.query['error'] : undefined;
  const errorDesc =
    typeof req.query['error_description'] === 'string' ? req.query['error_description'] : undefined;
  const code = typeof req.query['code'] === 'string' ? req.query['code'] : undefined;
  const state = typeof req.query['state'] === 'string' ? req.query['state'] : undefined;
  const stateNonce = req.cookies?.[STATE_COOKIE_NAME] as string | undefined;

  res.clearCookie(STATE_COOKIE_NAME, STATE_COOKIE_BASE);

  if (error || !code || !consumeOAuthState(state, stateNonce)) {
    res
      .status(400)
      .type('html')
      .send(renderOAuthCallbackHtml(false, errorDesc || error || 'État OAuth invalide ou expiré.'));
    return;
  }

  const clientId = process.env['GITHUB_CLIENT_ID']?.trim() || '';
  const clientSecret = process.env['GITHUB_CLIENT_SECRET']?.trim() || '';

  if (!clientId || !clientSecret) {
    res
      .status(500)
      .type('html')
      .send(renderOAuthCallbackHtml(false, 'Identifiants OAuth GitHub manquants côté serveur.'));
    return;
  }

  try {
    const tokenResp = await fetch(PROVIDER_TOKEN_URL, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: getRedirectUri('/auth/callback'),
      }),
    });

    const tokenData = (await tokenResp.json()) as {
      access_token?: string;
      error?: string;
      error_description?: string;
    };

    if (!tokenResp.ok || !tokenData.access_token) {
      throw new Error(tokenData.error_description || tokenData.error || 'Échec échange de jeton GitHub');
    }

    const userResp = await fetch('https://api.github.com/user', {
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        Accept: 'application/vnd.github+json',
        'User-Agent': 'Cadence-Executive-Assistant',
      },
    });

    if (!userResp.ok) {
      throw new Error('Impossible de récupérer le profil GitHub connecté.');
    }

    const ghUser = (await userResp.json()) as {
      login: string;
      name?: string | null;
      avatar_url?: string;
      html_url?: string;
    };

    const sessionPayload: SessionPayload = {
      accessToken: tokenData.access_token,
      user: {
        login: ghUser.login,
        name: ghUser.name ?? null,
        avatarUrl: ghUser.avatar_url ?? '',
        htmlUrl: ghUser.html_url ?? `https://github.com/${ghUser.login}`,
      },
      expiresAt: Date.now() + SESSION_TTL_MS,
    };

    const sealedCookie = sealSessionPayload(sessionPayload);
    cacheSession(sealedCookie, sessionPayload);

    res.cookie(SESSION_COOKIE_NAME, sealedCookie, {
      ...BASE_COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS,
    });
    res.type('html').send(renderOAuthCallbackHtml(true));
  } catch (err) {
    console.error('GitHub OAuth callback error:', err);
    // Avoid 502/503/504 so Nginx does not replace the page with warmup.html
    res
      .status(500)
      .type('html')
      .send(
        renderOAuthCallbackHtml(
          false,
          err instanceof Error ? err.message : 'Échec de la connexion GitHub.'
        )
      );
  }
}

export async function handleGetGitHubAuthStatus(req: Request, res: Response): Promise<void> {
  const configured = Boolean(
    (process.env['GITHUB_CLIENT_ID']?.trim() && process.env['GITHUB_CLIENT_SECRET']?.trim()) ||
      process.env['GITHUB_TOKEN']?.trim()
  );
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  const cookieSession = unsealSessionPayload(cookieVal);
  if (cookieSession) {
    res.json({
      connected: true,
      configured,
      user: cookieSession.user,
    });
    return;
  }

  const envProfile = await resolveEnvGitHubUserIfConfigured();
  if (envProfile) {
    res.json({
      connected: true,
      configured,
      user: envProfile,
    });
    return;
  }

  res.json({ connected: false, configured });
}

export function handlePostGitHubLogout(req: Request, res: Response): void {
  if (!isAllowedRequestOrigin(req.headers.origin)) {
    res.status(403).json({ error: 'Forbidden origin' });
    return;
  }
  const cookieVal = req.cookies?.[SESSION_COOKIE_NAME] as string | undefined;
  if (cookieVal) {
    sessions.delete(cookieVal);
  }
  res.clearCookie(SESSION_COOKIE_NAME, BASE_COOKIE_OPTIONS);
  res.json({ ok: true });
}
