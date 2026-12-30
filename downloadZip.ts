import { getFirebaseIdToken } from './googleAuth';

export async function downloadProjectZip(): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const idToken = await getFirebaseIdToken().catch(() => null);
    const headers: Record<string, string> = {};
    if (idToken) {
      headers['x-firebase-id-token'] = idToken;
    }

    let res = await fetch('/api/project-zip', {
      credentials: 'same-origin',
      headers,
    });

    if (res.status === 404 && import.meta.env.DEV) {
      res = await fetch('/__download-cadence-v0.zip', {
        credentials: 'same-origin',
      });
    }

    if (!res.ok) {
      let serverError = '';
      try {
        const data = (await res.json()) as { error?: string };
        if (typeof data?.error === 'string' && data.error.trim()) {
          serverError = data.error.trim();
        }
      } catch {
        // Ignore JSON parse errors on non-JSON responses
      }

      return {
        ok: false,
        message:
          serverError ||
          `Le téléchargement a été refusé (${res.status}). Connectez-vous avec Google ou utilisez le menu Exporter de Google AI Studio.`,
      };
    }

    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return {
        ok: false,
        message:
          "L'aperçu bloque ce téléchargement ou la réponse n'est pas une archive ZIP valide. Utilisez le bouton Télécharger d'AI Studio ou GitHub.",
      };
    }

    const blob = new Blob([buf], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cadence-workspace.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        'Impossible de télécharger l’archive depuis cet aperçu. Utilisez le bouton Télécharger d’AI Studio ou GitHub.',
    };
  }
}
