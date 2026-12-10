/* =====================================================================
   Volet Vitesse — vue de dessus : redessinée à chaque changement de
   réglage, d'unités (étiquettes) ou de thème (couleurs de la coque).
   ===================================================================== */
import { useEffect, type RefObject } from 'react';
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

export function useTopView(enabled: boolean, topRef: RefObject<HTMLCanvasElement | null>, der: VitesseDerived, lp: LoopParams, labels: TopLabels): void {
  useEffect(() => {
    if (!enabled) return;
    const tc = topRef.current?.getContext('2d');
    if (!tc) return;
    const draw = () => drawTop(tc, der, lp, 0, topColors(), labels);
    draw();
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [enabled, topRef, der, lp, labels]);
}
