import type { GitHubAuthStatus } from '../types';

export function isTrustedOAuthOrigin(origin: string): boolean {
  return origin === window.location.origin;
}

export async function fetchGitHubStatus(): Promise<GitHubAuthStatus> {
  try {
    const res = await fetch('/api/auth/status', {
      credentials: 'include',
    });
    if (!res.ok) {
      return { connected: false, configured: false };
    }
    return (await res.json()) as GitHubAuthStatus;
  } catch {
    return { connected: false, configured: false };
  }
}

export async function fetchGitHubAuthUrl(): Promise<string> {
  const res = await fetch('/api/auth/url', {
    credentials: 'include',
  });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) {
    throw new Error(
      data.error || "Impossible d'obtenir l'URL d'autorisation GitHub."
    );
  }
  return data.url;
}

export async function logoutGitHub(): Promise<void> {
  const res = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) {
    throw new Error('Échec lors de la déconnexion GitHub.');
  }
}
