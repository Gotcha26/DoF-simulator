import { useEffect } from 'react';

// Contrat iframe APG : la page parente redimensionne l'iframe d'après ce message,
// envoyé à chaque changement de taille du document
export function useApgHeight(): void {
  useEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => {
      window.parent.postMessage(
        { apg: 'height', value: document.documentElement.scrollHeight },
        '*',
      );
    });
    ro.observe(document.documentElement);
    return () => ro.disconnect();
  }, []);
}
