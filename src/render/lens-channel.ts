/* =====================================================================
   Canal de la loupe : objet partagé entre l'interface (Loupe) et le rendu
   monté dans la scène 3D. Mutable et hors de React : le pointeur change
   à chaque mouvement de souris, sans rendu React.
   ===================================================================== */

export interface LensChannel {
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
  return { pointer: null, target: null, invalidate: null, hide: null };
}
