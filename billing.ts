import crypto from 'node:crypto';
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import type {
  AccountPlanId,
  BillingPack,
  PaymentRecord,
  PreferredAiTier,
  WalletSummary,
} from '../src/types.ts';
import { getAllowedOrigins, getAppUrl } from './githubAuth.ts';

export const OWNER_ADMIN_EMAIL = 'junejay503@gmail.com';
export const TRIAL_INITIAL_CREDITS = 100;

export const BILLING_PACKS: BillingPack[] = [
  {
    id: 'starter',
    name: 'Starter Access',
    amountEur: 19,
    credits: 1000,
  },
  {
    id: 'builder',
    name: 'Builder Access',
    amountEur: 49,
    credits: 3500,
    popular: true,
  },
  {
    id: 'studio',
    name: 'Studio Pro',
    amountEur: 129,
    credits: 12000,
  },
];

const PACK_MAP = new Map<BillingPack['id'], BillingPack>(
  BILLING_PACKS.map((p) => [p.id, p])
);

export interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  displayName: string;
  emailVerified: boolean;
  isOwnerAdmin: boolean;
}

export interface WalletLedgerPayload {
  uid: string;
  email: string;
  role: 'user' | 'admin';
  accountPaid: boolean;
  planId: AccountPlanId;
  trialClaimed: boolean;
  creditsBalance: number;
  totalCreditsPurchased: number;
  totalCreditsSpent: number;
  processedSessionIds: string[];
  preferredTier: PreferredAiTier;
  updatedAt: number;
}

const TOKEN_CACHE_TTL_MS = 3 * 60 * 1000;
const MAX_TOKEN_CACHE = 1000;

const globalBillingStore = globalThis as typeof globalThis & {
  __cadenceIdTokenCache?: Map<string, { user: VerifiedFirebaseUser; expiresAt: number }>;
  __cadenceWalletFallbackKey?: Buffer;
  __cadenceTrialClaimedUids?: Set<string>;
  __cadenceTrialClaimedEmails?: Set<string>;
};

const idTokenCache = (globalBillingStore.__cadenceIdTokenCache ??= new Map());
const claimedTrialUids = (globalBillingStore.__cadenceTrialClaimedUids ??= new Set());
const claimedTrialEmails = (globalBillingStore.__cadenceTrialClaimedEmails ??= new Set());

function getWalletSealKey(): Buffer {
  const source =
    process.env['SESSION_SECRET'] ||
    process.env['STRIPE_SECRET_KEY'] ||
    process.env['GEMINI_API_KEY'];

  if (source && source.trim().length > 0) {
    return crypto.createHash('sha256').update(`cadence-wallet:${source}`).digest();
  }

  if (!globalBillingStore.__cadenceWalletFallbackKey) {
    globalBillingStore.__cadenceWalletFallbackKey = crypto.randomBytes(32);
  }
  return globalBillingStore.__cadenceWalletFallbackKey;
}

function tokenCacheKey(idToken: string): string {
  return crypto.createHash('sha256').update(idToken).digest('hex');
}

export function isStripeConfigured(): boolean {
  return Boolean(process.env['STRIPE_SECRET_KEY']?.trim());
}

export function isOpenSourceAiConfigured(): boolean {
  return Boolean(
    process.env['OPEN_SOURCE_AI_BASE_URL']?.trim() &&
      process.env['OPEN_SOURCE_AI_MODEL']?.trim()
  );
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseUser> {
  const trimmed = idToken.trim();
  if (!trimmed || trimmed.length > 8192) {
    throw new Error('Jeton d’authentification Firebase manquant ou invalide.');
  }

  const cacheKey = tokenCacheKey(trimmed);
  const cached = idTokenCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.user;
  }

  const apiKey = (firebaseConfig as { apiKey?: string }).apiKey;
  if (!apiKey) {
    throw new Error('Configuration Firebase manquante côté serveur.');
  }

  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: trimmed }),
    }
  );

  const data = (await resp.json()) as {
    users?: Array<{
      localId?: string;
      email?: string;
      displayName?: string;
      emailVerified?: boolean;
    }>;
    error?: { message?: string };
  };

  if (!resp.ok || !data.users || data.users.length === 0) {
    throw new Error('Session Google/Firebase invalide ou expirée. Veuillez vous reconnecter.');
  }

  const fbUser = data.users[0];
  if (!fbUser.localId || !fbUser.email || !fbUser.emailVerified) {
    throw new Error('Adresse e-mail non vérifiée. Veuillez vous connecter avec un compte Google vérifié.');
  }

  const verified: VerifiedFirebaseUser = {
    uid: fbUser.localId,
    email: fbUser.email,
    displayName: fbUser.displayName || '',
    emailVerified: true,
    isOwnerAdmin: fbUser.email.toLowerCase() === OWNER_ADMIN_EMAIL,
  };

  while (idTokenCache.size >= MAX_TOKEN_CACHE) {
    const firstKey = idTokenCache.keys().next().value;
    if (!firstKey) break;
    idTokenCache.delete(firstKey);
  }
  idTokenCache.set(cacheKey, {
    user: verified,
    expiresAt: Date.now() + TOKEN_CACHE_TTL_MS,
  });

  return verified;
}

function sealLedgerPayload(payload: WalletLedgerPayload): string {
  const key = getWalletSealKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function createEmptyLedger(user: VerifiedFirebaseUser): WalletLedgerPayload {
  const emailKey = user.email.trim().toLowerCase();
  const alreadyClaimed = claimedTrialUids.has(user.uid) || claimedTrialEmails.has(emailKey);
  return {
    uid: user.uid,
    email: user.email,
    role: user.isOwnerAdmin ? 'admin' : 'user',
    accountPaid: false,
    planId: 'none',
    trialClaimed: alreadyClaimed,
    creditsBalance: 0,
    totalCreditsPurchased: 0,
    totalCreditsSpent: 0,
    processedSessionIds: [],
    preferredTier: 'auto',
    updatedAt: Date.now(),
  };
}

export function unsealAndVerifyWallet(
  walletToken: string | undefined,
  user: VerifiedFirebaseUser,
  knownTrialClaimed = false
): WalletLedgerPayload {
  const emailKey = user.email.trim().toLowerCase();
  if (knownTrialClaimed) {
    claimedTrialUids.add(user.uid);
    claimedTrialEmails.add(emailKey);
  }

  if (!walletToken || typeof walletToken !== 'string') {
    return createEmptyLedger(user);
  }

  const parts = walletToken.trim().split('.');
  if (parts.length !== 3) {
    return createEmptyLedger(user);
  }

  try {
    const [ivB64, tagB64, dataB64] = parts;
    const iv = Buffer.from(ivB64, 'base64url');
    const tag = Buffer.from(tagB64, 'base64url');
    const encrypted = Buffer.from(dataB64, 'base64url');
    if (iv.length !== 12 || tag.length !== 16) {
      return createEmptyLedger(user);
    }

    const decipher = crypto.createDecipheriv('aes-256-gcm', getWalletSealKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8')) as WalletLedgerPayload;

    if (!parsed || parsed.uid !== user.uid) {
      return createEmptyLedger(user);
    }

    const resolvedTrialClaimed = Boolean(
      parsed.trialClaimed ||
        knownTrialClaimed ||
        parsed.planId === 'trial' ||
        claimedTrialUids.has(user.uid) ||
        claimedTrialEmails.has(emailKey)
    );
    if (resolvedTrialClaimed) {
      claimedTrialUids.add(user.uid);
      claimedTrialEmails.add(emailKey);
    }

    return {
      uid: user.uid,
      email: user.email,
      role: user.isOwnerAdmin ? 'admin' : 'user',
      accountPaid: Boolean(parsed.accountPaid),
      planId: parsed.planId || 'none',
      trialClaimed: resolvedTrialClaimed,
      creditsBalance: Math.max(0, Number(parsed.creditsBalance) || 0),
      totalCreditsPurchased: Math.max(0, Number(parsed.totalCreditsPurchased) || 0),
      totalCreditsSpent: Math.max(0, Number(parsed.totalCreditsSpent) || 0),
      processedSessionIds: Array.isArray(parsed.processedSessionIds)
        ? parsed.processedSessionIds.slice(-40).map(String)
        : [],
      preferredTier:
        parsed.preferredTier === 'open_source' || parsed.preferredTier === 'pro'
          ? parsed.preferredTier
          : 'auto',
      updatedAt: Number(parsed.updatedAt) || Date.now(),
    };
  } catch {
    return createEmptyLedger(user);
  }
}

export function sealWalletSummary(ledger: WalletLedgerPayload): WalletSummary {
  const normalized: WalletLedgerPayload = {
    ...ledger,
    updatedAt: Date.now(),
  };
  return {
    uid: normalized.uid,
    email: normalized.email,
    role: normalized.role,
    accountPaid: normalized.accountPaid,
    planId: normalized.planId,
    trialClaimed: normalized.trialClaimed,
    isTrial: normalized.planId === 'trial',
    creditsBalance: normalized.creditsBalance,
    totalCreditsPurchased: normalized.totalCreditsPurchased,
    totalCreditsSpent: normalized.totalCreditsSpent,
    walletToken: sealLedgerPayload(normalized),
    preferredTier: normalized.preferredTier,
  };
}

export function updatePreferredTier(
  user: VerifiedFirebaseUser,
  currentToken: string | undefined,
  preferredTier: PreferredAiTier
): WalletSummary {
  const ledger = unsealAndVerifyWallet(currentToken, user);
  ledger.preferredTier = preferredTier;
  return sealWalletSummary(ledger);
}

export function activateFreeTrialWallet(
  user: VerifiedFirebaseUser,
  currentToken?: string,
  knownTrialClaimed = false
): WalletSummary {
  const emailKey = user.email.trim().toLowerCase();
  const ledger = unsealAndVerifyWallet(currentToken, user, knownTrialClaimed);

  if (
    ledger.trialClaimed ||
    ledger.accountPaid ||
    ledger.totalCreditsPurchased > 0 ||
    ledger.totalCreditsSpent > 0 ||
    claimedTrialUids.has(user.uid) ||
    claimedTrialEmails.has(emailKey)
  ) {
    throw new Error(
      `Votre essai gratuit de ${TRIAL_INITIAL_CREDITS} crédits a déjà été activé sur ce compte. Choisissez un pack pour recharger.`
    );
  }

  claimedTrialUids.add(user.uid);
  claimedTrialEmails.add(emailKey);

  ledger.accountPaid = true;
  ledger.planId = 'trial';
  ledger.trialClaimed = true;
  ledger.creditsBalance = TRIAL_INITIAL_CREDITS;
  return sealWalletSummary(ledger);
}

export function activateOwnerWallet(
  user: VerifiedFirebaseUser,
  currentToken?: string
): WalletSummary {
  if (!user.isOwnerAdmin) {
    throw new Error('Accès réservé au propriétaire de la plateforme.');
  }
  const ledger = unsealAndVerifyWallet(currentToken, user);
  const granted = ledger.creditsBalance < 2000 ? 2000 - ledger.creditsBalance : 0;
  ledger.accountPaid = true;
  ledger.planId = 'owner';
  ledger.role = 'admin';
  ledger.creditsBalance += granted;
  ledger.totalCreditsPurchased += granted;
  return sealWalletSummary(ledger);
}

export function deductMissionCredits(
  ledger: WalletLedgerPayload,
  credits: number
): WalletSummary {
  const amount = Math.max(0, Math.min(credits, ledger.creditsBalance));
  const updated: WalletLedgerPayload = {
    ...ledger,
    creditsBalance: ledger.creditsBalance - amount,
    totalCreditsSpent: ledger.totalCreditsSpent + amount,
    updatedAt: Date.now(),
  };
  return sealWalletSummary(updated);
}

function getSafeReturnBaseUrl(candidateOrigin?: string): string {
  const appUrl = getAppUrl();
  if (!candidateOrigin) return appUrl;
  try {
    const parsed = new URL(candidateOrigin);
    if (getAllowedOrigins().has(parsed.origin)) {
      return parsed.origin;
    }
  } catch {
    // Fallback to configured appUrl
  }
  return appUrl;
}

export async function createStripeCheckoutSession(
  user: VerifiedFirebaseUser,
  packId: BillingPack['id'],
  requestOrigin?: string
): Promise<{ url: string; sessionId: string }> {
  const stripeKey = process.env['STRIPE_SECRET_KEY']?.trim();
  if (!stripeKey) {
    throw new Error(
      'STRIPE_SECRET_KEY non configuré. Ajoutez votre clé secrète Stripe dans Settings > Secrets ou vos variables Vercel pour activer les paiements.'
    );
  }

  const pack = PACK_MAP.get(packId);
  if (!pack) {
    throw new Error('Pack de crédits invalide.');
  }

  const returnBase = getSafeReturnBaseUrl(requestOrigin);
  const successUrl = `${returnBase}/?checkout_session_id={CHECKOUT_SESSION_ID}`;
  const cancelUrl = `${returnBase}/?checkout_cancelled=1`;

  const form = new URLSearchParams({
    mode: 'payment',
    success_url: successUrl,
    cancel_url: cancelUrl,
    client_reference_id: user.uid,
    customer_email: user.email,
    'line_items[0][quantity]': '1',
    'line_items[0][price_data][currency]': 'eur',
    'line_items[0][price_data][unit_amount]': String(pack.amountEur * 100),
    'line_items[0][price_data][product_data][name]': `Cadence AI · ${pack.name} (${pack.credits} crédits)`,
    'line_items[0][price_data][product_data][description]':
      'Activation de compte Cadence AI Agent et pack de crédits de mission.',
    'metadata[uid]': user.uid,
    'metadata[packId]': pack.id,
    'metadata[credits]': String(pack.credits),
  });

  const resp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${stripeKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  const data = (await resp.json()) as {
    id?: string;
    url?: string;
    error?: { message?: string };
  };

  if (!resp.ok || !data.id || !data.url) {
    throw new Error(data.error?.message || 'Impossible de créer la session de paiement Stripe.');
  }

  return { id: data.id, sessionId: data.id, url: data.url } as {
    url: string;
    sessionId: string;
  };
}

const STRIPE_SESSION_ID_REGEX = /^cs_(test|live)_[a-zA-Z0-9]+$/;

export async function verifyStripeCheckoutSession(
  user: VerifiedFirebaseUser,
  sessionId: string,
  currentToken?: string
): Promise<{
  wallet: WalletSummary;
  payment: PaymentRecord | null;
  alreadyProcessed: boolean;
}> {
  const stripeKey = process.env['STRIPE_SECRET_KEY']?.trim();
  if (!stripeKey) {
    throw new Error('STRIPE_SECRET_KEY non configuré côté serveur.');
  }

  const trimmedSessionId = sessionId.trim();
  if (!STRIPE_SESSION_ID_REGEX.test(trimmedSessionId)) {
    throw new Error('Identifiant de session Stripe invalide.');
  }

  const ledger = unsealAndVerifyWallet(currentToken, user);
  if (ledger.processedSessionIds.includes(trimmedSessionId)) {
    return {
      wallet: sealWalletSummary(ledger),
      payment: null,
      alreadyProcessed: true,
    };
  }

  const resp = await fetch(
    `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(trimmedSessionId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
      },
    }
  );

  const session = (await resp.json()) as {
    id?: string;
    payment_status?: string;
    amount_total?: number;
    client_reference_id?: string;
    metadata?: {
      uid?: string;
      packId?: string;
      credits?: string;
    };
    error?: { message?: string };
  };

  if (!resp.ok || !session.id) {
    throw new Error(session.error?.message || 'Session Stripe introuvable.');
  }

  if (session.payment_status !== 'paid') {
    throw new Error('Le paiement Stripe n’est pas encore confirmé.');
  }

  const metaUid = session.metadata?.uid || session.client_reference_id;
  if (metaUid !== user.uid) {
    throw new Error('Cette session de paiement appartient à un autre compte utilisateur.');
  }

  const packId = session.metadata?.packId as BillingPack['id'] | undefined;
  const pack = packId ? PACK_MAP.get(packId) : undefined;
  if (!pack) {
    throw new Error('Pack de crédits associé au paiement introuvable.');
  }

  ledger.accountPaid = true;
  ledger.planId = pack.id;
  ledger.creditsBalance += pack.credits;
  ledger.totalCreditsPurchased += pack.credits;
  ledger.processedSessionIds.push(trimmedSessionId);

  const payment: PaymentRecord = {
    id: `pay_${trimmedSessionId.slice(-24)}`,
    ownerId: user.uid,
    stripeSessionId: trimmedSessionId,
    packId: pack.id,
    amountEur: typeof session.amount_total === 'number' ? session.amount_total / 100 : pack.amountEur,
    creditsGranted: pack.credits,
    status: 'paid',
    createdAt: new Date().toISOString(),
  };

  return {
    wallet: sealWalletSummary(ledger),
    payment,
    alreadyProcessed: false,
  };
}
