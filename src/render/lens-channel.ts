/* =====================================================================
   Canal de la loupe : objet partagé entre l'interface (Loupe) et le rendu
   monté dans la scène 3D. Mutable et hors de React : le pointeur change
   à chaque mouvement de souris, sans rendu React.
   ===================================================================== */

import { DEFAULT_LENS_ZOOM, type LensZoom } from './lens';
import type { ZoneLimits } from './zone';

export interface LensChannel {
  /** Réglages choisis en bas de page, lus à chaque rendu de la loupe. */
  zoom: LensZoom;
  /** Faux : la zone nette n'est pas marquée dans la loupe, même si elle l'est dans la scène. */
  showZone: boolean;
  /** Zone nette de la scène (toujours connue, marquée ou non) : la loupe y accentue la netteté. */
  limits: ZoneLimits | null;
  /** Pointeur dans le canevas, px CSS ; null = loupe cachée (aucun rendu de loupe). */
  pointer: { x: number; y: number } | null;
  /** Canevas 2D du médaillon, posé par Loupe. */
  target: HTMLCanvasElement | null;
  /** Posé par le rendu monté : redessine la loupe seule (jamais l'image principale) ; null = aucun rendu disponible. */
  invalidate: (() => void) | null;
  /** Posé par Loupe : cache le médaillon. Appelé par le rendu quand il disparaît (scène masquée par un chargement, ou démontée). */
  hide: (() => void) | null;
}

export function createLensChannel(): LensChannel {
  return { zoom: DEFAULT_LENS_ZOOM, showZone: true, limits: null, pointer: null, target: null, invalidate: null, hide: null };
}
