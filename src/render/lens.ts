/* =====================================================================
   Loupe optique : géométrie et flou du médaillon (× 3, × 5 ou × 10).
   Nombres purs, aucun DOM ni three.js. La loupe rend une vraie image
   virtuelle « grossissement » fois plus grande que le canevas, dont seule la fenêtre
   sous le pointeur est calculée (camera.setViewOffset), entourée d'une
   marge qui absorbe le rayon de flou maximal.
   ===================================================================== */

import { MAX_BLUR } from './params';
import type { DofParams } from './DofEffect';

// Taille du médaillon (px CSS) et grossissements proposés
export const LENS_SIZE = 150;
export const LENS_ZOOMS = [3, 5, 10] as const;
export type LensZoom = (typeof LENS_ZOOMS)[number];
export const DEFAULT_LENS_ZOOM: LensZoom = 3;

// Côté maximal de la cible carrée (px) : la marge de flou grandit avec le grossissement ; au-delà,
// la densité de rendu de la loupe baisse (mémoire GPU : couleur demi-flottante en MSAA × 4)
export const LENS_MAX_TARGET = 2048;

// Échantillons du flou. Le rayon de flou grandit avec le grossissement : il en faut davantage pour
// que le bokeh ne devienne pas granuleux. 320 à × 3 est la plus basse valeur qui ne dépasse pas le
// grain de l'image principale (f/1,4, buste à 1 m, guirlandes au fond). Le flou n'étant calculé que
// sur le médaillon (pas sur la marge), 1 280 à × 10 reste abordable.
const SAMPLES: Record<LensZoom, number> = { 3: 320, 5: 640, 10: 1280 };
export const lensSamples = (zoom: LensZoom): number => SAMPLES[zoom];

/** Tout en pixels de rendu de la loupe. */
export interface LensGeometry {
  fullW: number; // image virtuelle entière
  fullH: number;
  lensPx: number; // côté du médaillon
  margin: number; // marge de flou de chaque côté
  targetPx: number; // côté de la cible carrée = lensPx + 2 × margin
  offsetX: number; // coin haut-gauche de la cible dans l'image virtuelle
  offsetY: number;
}

/**
 * css : taille affichée du canevas ; pointer : position dans le canevas (px CSS).
 * offsetX/offsetY sont les arguments directs de camera.setViewOffset.
 */
export function lensGeometry(
  css: { w: number; h: number },
  pointer: { x: number; y: number },
  dpr: number,
  zoom: LensZoom = DEFAULT_LENS_ZOOM,
): LensGeometry {
  // 2 px de réserve : les arrondis du médaillon et de la marge
  const d = Math.min(dpr, (LENS_MAX_TARGET - 3) / (LENS_SIZE + 2 * MAX_BLUR * css.h * zoom));
  const lensPx = Math.round(LENS_SIZE * d);
  const fullW = css.w * zoom * d;
  const fullH = css.h * zoom * d;
  const margin = Math.ceil(MAX_BLUR * fullH);
  const targetPx = lensPx + 2 * margin;
  const cx = pointer.x * zoom * d;
  const cy = pointer.y * zoom * d;
  return { fullW, fullH, lensPx, margin, targetPx, offsetX: cx - targetPx / 2, offsetY: cy - targetPx / 2 };
}

/**
 * Paramètres de flou ramenés à la cible : les rayons (fractions de hauteur)
 * restent les mêmes en pixels que dans l'image virtuelle entière.
 */
export function lensDofParams(p: DofParams, g: LensGeometry): DofParams {
  const k = g.fullH / g.targetPx;
  return { ...p, blurK: p.blurK * k, searchRadius: p.searchRadius * k };
}

/**
 * Partie du médaillon (repère 0…lensPx, origine en haut à gauche) qui tombe
 * dans l'image virtuelle ; null si rien n'est visible.
 */
export function visibleRect(g: LensGeometry): { x: number; y: number; w: number; h: number } | null {
  // Coin haut-gauche du médaillon dans l'image virtuelle
  const ox = g.offsetX + g.margin;
  const oy = g.offsetY + g.margin;
  const x0 = Math.max(0, -ox);
  const y0 = Math.max(0, -oy);
  const x1 = Math.min(g.lensPx, g.fullW - ox);
  const y1 = Math.min(g.lensPx, g.fullH - oy);
  if (x1 <= x0 || y1 <= y0) return null;
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}
