/* =====================================================================
   Modèle d'exposition de l'onglet Netteté, réduit à l'essentiel :
   A est exposé en automatique d'après la lumière du décor ; B garde la
   vitesse et l'ISO d'A, et son écart dit la lumière qu'il reçoit en plus
   (> 0) ou en moins (< 0) qu'A. Calculs purs, sans DOM.
   L'ISO et la vitesse automatiques sont des valeurs CONTINUES : l'arrondi
   d'affichage relève de l'interface. L'écart utilise l'ouverture réelle N
   (jamais NEq).
   ===================================================================== */

import { AUTO_ISO_MAX, AUTO_ISO_MIN, autoWhiteBalance, cameraEV, colorCast, correctShutter } from './exposure';

export const DEFAULT_SHUTTER = 1 / 125; // vitesse de départ de l'automatisme
export const SHUTTER_MIN = 1 / 8000;
export const SHUTTER_MAX = 30;

export interface ColExposure {
  shutter: number;
  iso: number;
  gap: number; // A : écart à l'exposition correcte (≈ 0) ; B : lumière reçue en plus ou en moins qu'A, en IL
}

export interface ExposureDerived {
  tint: [number, number, number];
  a: ColExposure;
  b: ColExposure;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function deriveExposure(input: { decorEv: number; decorKelvin: number; NA: number; NB: number }): ExposureDerived {
  const { decorEv: ev, NA, NB } = input;
  // ISO automatique à 1/125 s ; s'il bute, la vitesse prend le relais
  let shutter = DEFAULT_SHUTTER;
  const exact = 100 * Math.pow(2, cameraEV(NA, shutter, 100) - ev);
  const iso = clamp(exact, AUTO_ISO_MIN, AUTO_ISO_MAX);
  if (iso !== exact) shutter = clamp(correctShutter(ev, NA, iso), SHUTTER_MIN, SHUTTER_MAX);

  const ecart = (N: number) => ev - cameraEV(N, shutter, iso);
  const aGap = ecart(NA);
  return {
    tint: colorCast(input.decorKelvin, autoWhiteBalance(input.decorKelvin)),
    a: { shutter, iso, gap: aGap },
    b: { shutter, iso, gap: ecart(NB) - aGap },
  };
}
