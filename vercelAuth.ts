import crypto from 'node:crypto';
import type { CookieOptions, Request, Response } from 'express';

export const VERCEL_SESSION_COOKIE_NAME = 'cadence_vercel_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface VercelSessionPayload {
  accessToken: string;
  username: string;
  email?: string;
  expiresAt: number;
}

const globalStore = globalThis as typeof globalThis & {
  __cadenceVercelFallbackKey?: Buffer;
};

function getSealKey(): Buffer {
  const secretSource =
    process.env['SESSION_SECRET'] ||
    process.env['WALLET_SEAL_SECRET'] ||
    process.env['GITHUB_CLIENT_SECRET'] ||
    process.env['GEMINI_API_KEY'];

  if (secretSource && secretSource.trim().length > 0) {
    return crypto.createHash('sha256').update(`cadence-vercel:${secretSource}`).digest();
  }

  if (!globalStore.__cadenceVercelFallbackKey) {
    globalStore.__cadenceVercelFallbackKey = crypto.randomBytes(32);
  }
  return globalStore.__cadenceVercelFallbackKey;
}

function sealPayload(payload: VercelSessionPayload): string {
  const key = getSealKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

function unsealPayload(token: string | undefined): VercelSessionPayload | null {
  if (!token) return null;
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
    const parsed = JSON.parse(decrypted.toString('utf8')) as VercelSessionPayload;
    if (!parsed?.accessToken || typeof parsed.expiresAt !== 'number' || parsed.expiresAt <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const COOKIE_OPTIONS: CookieOptions = {
  httpOnly: true,
  secure: true,
  sameSite: 'none',
  path: '/',
};

export function getVercelTokenFromRequest(req: Request): {
  token?: string;
  source?: 'env' | 'cookie';
  username?: string;
  email?: string;
} {
  const cookiePayload = unsealPayload(req.cookies?.[VERCEL_SESSION_COOKIE_NAME] as string | undefined);
  if (cookiePayload?.accessToken) {
    return {
      token: cookiePayload.accessToken,
      source: 'cookie',
      username: cookiePayload.username,
      email: cookiePayload.email,
    };
  }

  const envToken = process.env['VERCEL_TOKEN']?.trim();
  if (envToken) {
    return {
      token: envToken,
      source: 'env',
    };
  }

  return {};
}

export async function handleGetVercelStatus(req: Request, res: Response): Promise<void> {
  const info = getVercelTokenFromRequest(req);
  if (!info.token) {
    res.json({ connected: false });
    return;
  }

  res.json({
    connected: true,
    source: info.source,
    username: info.username,
    email: info.email,
  });
}

export async function handleConnectVercelToken(req: Request, res: Response): Promise<void> {
  const body = req.body as { token?: unknown };
  const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';
  if (!rawToken || rawToken.length < 12) {
    res.status(400).json({ error: 'Jeton Vercel invalide ou trop court.' });
    return;
  }

  try {
    const verifyRes = await fetch('https://api.vercel.com/v2/user', {
      headers: {
        Authorization: `Bearer ${rawToken}`,
        Accept: 'application/json',
      },
    });

    if (!verifyRes.ok) {
      res.status(401).json({
        error: `Jeton Vercel refusé (${verifyRes.status}). Vérifiez votre token sur vercel.com/account/tokens.`,
      });
      return;
    }

    const data = (await verifyRes.json()) as {
      user?: { username?: string; email?: string; name?: string };
    };
    const username = data.user?.username || data.user?.name || 'vercel-user';
    const email = data.user?.email;

    const sealed = sealPayload({
      accessToken: rawToken,
      username,
      email,
      expiresAt: Date.now() + SESSION_TTL_MS,
    });

    res.cookie(VERCEL_SESSION_COOKIE_NAME, sealed, {
      ...COOKIE_OPTIONS,
      maxAge: SESSION_TTL_MS,
    });

    res.json({
      connected: true,
      source: 'cookie',
      username,
      email,
    });
  } catch (err) {
    res.status(500).json({
      error: err instanceof Error ? err.message : 'Impossible de vérifier le jeton Vercel.',
    });
  }
}

export function handleLogoutVercel(_req: Request, res: Response): void {
  res.clearCookie(VERCEL_SESSION_COOKIE_NAME, COOKIE_OPTIONS);
  res.json({ ok: true });
}
