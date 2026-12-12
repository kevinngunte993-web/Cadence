export async function downloadProjectZip(): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    const res = await fetch('/__download-cadence-v0.zip', {
      credentials: 'same-origin',
    });
    if (!res.ok) {
      return {
        ok: false,
        message:
          "Le téléchargement depuis l'aperçu a été refusé (" +
          res.status +
          "). Utilisez le bouton Télécharger (flèche vers le bas) ou GitHub tout en haut de la barre Google AI Studio.",
      };
    }

    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 4 || bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
      return {
        ok: false,
        message:
          "L'aperçu Google bloque ce téléchargement. Utilisez le bouton Télécharger (flèche vers le bas) ou GitHub tout en haut de la barre Google AI Studio.",
      };
    }

    const blob = new Blob([buf], { type: 'application/zip' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'cadence-v0.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
    return { ok: true };
  } catch {
    return {
      ok: false,
      message:
        "Impossible de télécharger depuis cet aperçu. Utilisez le bouton Télécharger (flèche vers le bas) ou GitHub tout en haut de la barre Google AI Studio.",
    };
  }
}
