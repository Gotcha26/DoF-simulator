/* =====================================================================
   Volet Vitesse — vue de dessus : redessinée à chaque image du viseur
   (rappel renvoyé par le hook), et au même instant à chaque changement
   de réglage, d'unités (étiquettes) ou de thème (couleurs de la coque).
   ===================================================================== */
import { useCallback, useLayoutEffect, useRef, type RefObject } from 'react';
import type { VitesseDerived } from '../../core/vitesse';
import { drawTop, type LoopParams, type TopColors, type TopLabels } from './draw';

// Couleurs de la vue de dessus : variables de la coque, replis sur les couleurs de l'original
function topColors(): TopColors {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, repli: string): string => css.getPropertyValue(name).trim() || repli;
  return {
    ink: v('--fg', '#1f2937'),
    accent: v('--accent-a', '#2563eb'),
    muted: v('--muted', '#6b7280'),
    blur: v('--vitesse-flou', '#dc2626'),
    mark: v('--accent-b', '#c2410c'),
  };
}

export function useTopView(enabled: boolean, topRef: RefObject<HTMLCanvasElement | null>, der: VitesseDerived, lp: LoopParams, labels: TopLabels): (tSec: number) => void {
  // Données du dernier rendu et instant affiché ; les couleurs ne sont relues qu'au changement, pas à chaque image
  const live = useRef({ enabled, der, lp, labels, tSec: 0, colors: null as TopColors | null });

  const paint = useCallback(() => {
    const L = live.current;
    const tc = L.enabled ? topRef.current?.getContext('2d') : null;
    if (tc) drawTop(tc, L.der, L.lp, L.tSec, L.colors ?? topColors(), L.labels);
  }, [topRef]);

  // Effet de mise en page : données prêtes avant le premier dessin de la boucle (effet ordinaire)
  useLayoutEffect(() => {
    Object.assign(live.current, { enabled, der, lp, labels });
    if (!enabled) return;
    const redraw = () => {
      live.current.colors = topColors();
      paint();
    };
    redraw();
    const mo = new MutationObserver(redraw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [enabled, der, lp, labels, paint]);

  return useCallback((tSec: number) => {
    live.current.tSec = tSec;
    paint();
  }, [paint]);
}
