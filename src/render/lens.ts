/* =====================================================================
   Loupe optique : géométrie et flou du médaillon ×3.
   Nombres purs, aucun DOM ni three.js. La loupe rend une vraie image
   virtuelle trois fois plus grande que le canevas, dont seule la fenêtre
   sous le pointeur est calculée (camera.setViewOffset), entourée d'une
   marge qui absorbe le rayon de flou maximal.
   ===================================================================== */

import { MAX_BLUR } from './params';
import type { DofParams } from './DofEffect';

// Taille du médaillon (px CSS) et grossissement
export const LENS_SIZE = 150;
export const LENS_ZOOM = 3;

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
): LensGeometry {
  const lensPx = Math.round(LENS_SIZE * dpr);
  const fullW = css.w * LENS_ZOOM * dpr;
  const fullH = css.h * LENS_ZOOM * dpr;
  const margin = Math.ceil(MAX_BLUR * fullH);
  const targetPx = lensPx + 2 * margin;
  const cx = pointer.x * LENS_ZOOM * dpr;
  const cy = pointer.y * LENS_ZOOM * dpr;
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
