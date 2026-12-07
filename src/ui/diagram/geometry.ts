/* Géométrie pure du schéma de profil : échelle logarithmique 0,3 m → 100 m sur [0, 90 % de la
   largeur] ; la zone ∞ occupe les 6 % de droite (son bord gauche est à 94 %). L'écart entre
   100 m et ce bord garantit xOf(∞) > xOf(100). */
import type { Column } from '../../core/nettete';

export const D_MIN = 0.3;
export const D_MAX = 100;
// Fin de l'échelle graduée (100 m) et début de la zone ∞, en part de la largeur
const SCALE_SHARE = 0.9;
const INF_SHARE = 0.94;

const LOG_RANGE = Math.log(D_MAX / D_MIN);

/** Abscisse du bord gauche de la zone ∞. */
export const infX = (width: number): number => width * INF_SHARE;

/** Distance (m) → abscisse. Infinity ou > 100 m → bord de la zone ∞ ; ≤ 0,3 m → bord gauche. */
export function xOf(distM: number, width: number): number {
  if (Number.isNaN(distM)) return 0;
  if (distM > D_MAX) return infX(width);
  if (distM <= D_MIN) return 0;
  return (Math.log(distM / D_MIN) / LOG_RANGE) * width * SCALE_SHARE;
}

/** Abscisse → distance (m). x ≥ bord ∞ → Infinity ; à gauche de l'échelle → 0,3 m ; entre 100 m et le bord ∞ → 100 m. */
export function distAt(x: number, width: number): number {
  if (x >= infX(width)) return Infinity;
  const u = Math.min(1, Math.max(0, x) / (width * SCALE_SHARE));
  return D_MIN * Math.exp(u * LOG_RANGE);
}

/** Décalage (px) de la rangée B pour un facteur de recul k : constant sur l'échelle log ; 0 si k ≤ 0, NaN ou 1. */
export function shiftFor(k: number, width: number): number {
  if (!(k > 0) || !Number.isFinite(k)) return 0;
  return (Math.log(k) / LOG_RANGE) * width * SCALE_SHARE;
}

/** Recul réel de B (m) : (k − 1) × d ; 0 si d non fini, k non fini ou k ≤ 0. */
export function recoilFor(k: number, subjectDist: number): number {
  if (!(k > 0) || !Number.isFinite(k) || !Number.isFinite(subjectDist)) return 0;
  return (k - 1) * subjectDist;
}

/** Abscisse, sur l'axe d'A, d'une distance v mesurée depuis l'appareil B : xOf(v − recul).
    v = ∞ → bord ∞ ; v − recul ≤ 0,3 → bord gauche ; NaN → bord gauche. */
export function xFromB(v: number, recoil: number, width: number): number {
  if (Number.isNaN(v)) return 0;
  if (!Number.isFinite(v)) return infX(width);
  return xOf(v - recoil, width);
}

/** Étendue de la zone nette d'une colonne de B, lue sur l'axe d'A (recul déduit). */
export function zoneSpanFromB(col: Column, recoil: number, width: number): { x1: number; x2: number; open: boolean } {
  const near = Number.isNaN(col.near) ? D_MIN : col.near;
  const far = Number.isNaN(col.far) ? Infinity : col.far;
  return { x1: xFromB(near, recoil, width), x2: xFromB(far, recoil, width), open: !Number.isFinite(far) };
}

/** Étendue de la zone nette d'une colonne. */
export function zoneSpan(col: Column, width: number): { x1: number; x2: number; open: boolean } {
  // Garde-fou : un near NaN est traité comme 0,3 m, un far NaN comme l'infini (aucun NaN en sortie)
  const near = Number.isNaN(col.near) ? D_MIN : col.near;
  const far = Number.isNaN(col.far) ? Infinity : col.far;
  return { x1: xOf(near, width), x2: xOf(far, width), open: !Number.isFinite(far) };
}
