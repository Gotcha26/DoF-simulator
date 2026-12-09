/* =====================================================================
   Volet Netteté — calculs purs : entrée résolue → colonnes dérivées.
   Port de simulateur-nettete/js/nettete-calc.js (lignes 11 à 87). Aucun
   accès au DOM, aucun texte : les phrases vivent dans i18n/.
   ===================================================================== */
import type { ColumnSel } from './gear';
import {
  backgroundBlurMm, cocFor, cropFactor, diffractionLimitN, dof, equivalent, fieldOfView,
} from './optics';
import { EQ_FOCALS, ratio, type SensorDef } from './sensors';

export type Mode = 'equiv' | 'focal' | 'cadrage' | 'libre';

// --- Curseur de distance : crans « ronds » dont le pas grandit avec la distance, dernière position = ∞ ---
// 0,4 → 0,5 m par 10 cm · 0,5 → 1 m par 10 cm · 1 → 2 m par 20 cm · 2 → 5 m par 50 cm · 5 → 10 m par 1 m · 10 → 20 m par 2 m · 20 → 30 m par 5 m
const DISTS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.2, 1.4, 1.6, 1.8, 2, 2.5, 3, 3.5, 4, 4.5, 5, 6, 7, 8, 9, 10, 12, 14, 16, 18, 20, 25, 30];
export const DIST_MIN = DISTS[0];
export const DIST_MAX = DISTS[DISTS.length - 1];
export const DIST_STEPS = DISTS.length;

export const sliderToDist = (i: number): number => (i >= DIST_STEPS ? Infinity : DISTS[Math.max(0, i)]);

export function distToSlider(m: number): number {
  if (!Number.isFinite(m)) return DIST_STEPS;
  let best = 0;
  for (let i = 1; i < DIST_STEPS; i++) if (Math.abs(Math.log(DISTS[i] / m)) < Math.abs(Math.log(DISTS[best] / m))) best = i;
  return best;
}

// --- Ouvertures par tiers de stop : N = 2^(k/6), k = 0..36 (f/1 → f/64) ---
export const AP_STOPS: number[] = Array.from({ length: 37 }, (_, k) => Math.pow(2, k / 6));

export function nearestStopIndex(N: number): number {
  let best = 0;
  for (let i = 1; i < AP_STOPS.length; i++) if (Math.abs(Math.log(AP_STOPS[i] / N)) < Math.abs(Math.log(AP_STOPS[best] / N))) best = i;
  return best;
}

// --- Focales proposées par le curseur : paliers d'équivalent plein format ---
export function nearestFocalIndex(fEq: number): number {
  let best = 0;
  for (let i = 1; i < EQ_FOCALS.length; i++) if (Math.abs(Math.log(EQ_FOCALS[i] / fEq)) < Math.abs(Math.log(EQ_FOCALS[best] / fEq))) best = i;
  return best;
}

// --- Seuils : focales « égales » à 0,5 % près ; au-delà de 5 % d'écart de cadrage, pas de comparaison ---
export const EQ_TOL = 0.005;
export const FRAMING_TOL = 0.05;

export interface Column {
  sensor: SensorDef;
  f: number;
  N: number;
  dist: number;
  fEq: number;
  NEq: number;
  crop: number;
  coc: number;
  hyper: number;
  near: number;
  far: number;
  extent: number;
  bgBlurMm: number;
  bgBlurPct: number;
  fov: { h: number; v: number; d: number };
  diffraction: boolean;
  ratio: '3:2' | '4:3';
  belowF1: boolean;
  // Réglage hors des possibilités de l'objectif choisi (focale hors plage ou ouverture trop grande) ;
  // toujours faux sans objectif. Les chiffres ne sont pas bridés : c'est une information.
  outOfLens: boolean;
}

export const focalGap = (col: Column, other: Column): number => col.f / other.f - 1;
// Le sujet à la distance d est-il dans la zone nette ? far = ∞ et d = ∞ admis ; NaN → faux.
export const inSharpZone = (col: Column, distM: number): boolean => col.near <= distM && distM <= col.far;

export const framingGap = (col: Column, other: Column): number => (col.f * col.crop) / (other.f * other.crop) - 1;

export interface NetteteInput {
  dist: number;
  mode: Mode;
  a: ColumnSel;
  b: ColumnSel;
  // Distance du sujet à l'appareil A (mode cadrage : détermine le recul de B) ; absent : le sujet est à la mise au point
  subjectDist?: number;
}

// --- Une colonne ---
// Focale réelle f et ouverture N hors des limites de l'objectif de la sélection (tolérance 1e-6)
function outOfLens(sel: ColumnSel, f: number, N: number): boolean {
  const r = sel.focalRange;
  const outF = !!r && (f < r.min - 1e-6 || f > r.max + 1e-6);
  const outN = !!sel.minApertureAt && N < sel.minApertureAt(f) - 1e-6;
  // Diaphragme fixe : fermer davantage est tout aussi impossible qu'ouvrir
  const outFixed = sel.fixedAperture !== undefined && Math.abs(N - sel.fixedAperture) > 1e-6;
  return outF || outN || outFixed;
}

function column(sensor: SensorDef, f: number, N: number, dist: number, lensOut = false): Column {
  const coc = cocFor(sensor), eq = equivalent(f, N, sensor), d = dof(dist, f, N, coc);
  const blurMm = backgroundBlurMm(dist, f, N);
  return {
    sensor, f, N, dist, fEq: eq.f, NEq: eq.N, crop: eq.crop, coc,
    hyper: d.hyper, near: d.near, far: d.far, extent: d.far - d.near,
    bgBlurMm: blurMm, bgBlurPct: Number.isFinite(dist) ? blurMm / sensor.h : 0,
    fov: fieldOfView(f, sensor), diffraction: N > diffractionLimitN(sensor),
    ratio: ratio(sensor), belowF1: N < 0.995, outOfLens: lensOut,
  };
}

const B_DIST_FLOOR = 0.3;

export function derive(input: NetteteInput): { a: Column; b: Column; target: { f: number; N: number }; distFactor: number; recoil: number } {
  const dist = input.dist;
  const sensorA = input.a.sensor, sensorB = input.b.sensor;
  const cropA = cropFactor(sensorA), cropB = cropFactor(sensorB);

  // A : la référence, réglée librement en focale équivalente + ouverture
  const fA = input.a.fEq / cropA, NA = input.a.N;
  const a = column(sensorA, fA, NA, dist, outOfLens(input.a, fA, NA));

  // Réglage de B qui reproduit A (même cadrage, même ouverture équivalente) — affiché en toutes circonstances
  const target = { f: fA * cropA / cropB, N: NA * cropA / cropB };

  // B : selon le mode, asservi à A ou libre
  let fB: number, NB: number;
  if (input.mode === 'equiv') { fB = target.f; NB = target.N; }
  else if (input.mode === 'focal' || input.mode === 'cadrage') { fB = fA; NB = NA; }   // mêmes réglages qu'A : le rendu diffère, c'est le but
  else { fB = input.b.fEq / cropB; NB = input.b.N; }
  // Mode « cadrage » : B recule (ou avance) de (k − 1) × distance du sujet pour garder le cadrage d'A ;
  // sa mise au point est celle d'A décalée de ce recul (et non multipliée par k : le sujet n'est pas forcément au point)
  const distFactor = input.mode === 'cadrage' ? cropB / cropA : 1;
  const subject = input.subjectDist ?? dist;
  const recoil = input.mode === 'cadrage' && Number.isFinite(subject) ? (distFactor - 1) * subject : 0;
  // Recul négatif (k < 1) et mise au point proche : plancher de 0,3 m, comme la distance de l'état
  const distB = Number.isFinite(dist) ? Math.max(dist + recoil, B_DIST_FLOOR) : dist;
  const b = column(sensorB, fB, NB, distB, outOfLens(input.b, fB, NB));

  return { a, b, target, distFactor, recoil };
}
