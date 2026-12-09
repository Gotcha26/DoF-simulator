import { useLayoutEffect, useState } from 'react';

// Largeur du contenu de #root (padding retiré) à l'instant, ou null si elle n'est pas mesurable (jsdom : 0).
// Fractions conservées (comme contentRect de ResizeObserver) : un arrondi ferait basculer 751,6 px en « bureau » puis en « étroite ».
function largeurNow(racine: HTMLElement): number | null {
  const largeur = racine.getBoundingClientRect().width;
  if (largeur <= 0) return null;
  const style = getComputedStyle(racine);
  return largeur - (parseFloat(style.paddingLeft) || 0) - (parseFloat(style.paddingRight) || 0);
}

/**
 * Largeur du contenu de #root en px CSS, suivie par ResizeObserver ; null sans #root ou sans ResizeObserver.
 * C'est cette largeur, et non celle de la fenêtre, qui décide de la disposition : elle change quand le mode
 * « vidéoprojecteur » plafonne #root. Mesurée avant la première peinture (pas d'image dans la mauvaise disposition).
 */
export function useRootWidth(): number | null {
  // Mesure dès le premier rendu (comme l'ancien matchMedia) : sinon le premier rendu monterait la disposition « bureau »,
  // puis la remplacerait avant la peinture en démontant et remontant les scènes 3D
  const [width, setWidth] = useState<number | null>(() => {
    const racine = typeof document === 'undefined' ? null : document.getElementById('root');
    return racine ? largeurNow(racine) : null;
  });
  useLayoutEffect(() => {
    const racine = document.getElementById('root');
    if (!racine || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const derniere = entries[entries.length - 1];
      if (derniere) setWidth(derniere.contentRect.width);
    });
    ro.observe(racine);
    return () => ro.disconnect();
  }, []);
  return width;
}
