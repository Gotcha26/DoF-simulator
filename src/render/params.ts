/* =====================================================================
   Paramètres du flou : lien entre les formules optiques et le rendu.
   Nombres purs, aucun DOM ni three.js. Le rayon de flou rendu (fraction
   de la hauteur d'image) reproduit blurMm : diamètre en mm / h capteur / 2.
   ===================================================================== */

import { fieldOfView, type Sensor } from '../core/optics';

// Rayon de flou maximal rendu, en fraction de la hauteur d'image
export const MAX_BLUR = 0.08;

// Distance de rendu la plus proche considérée pour le rayon de recherche (m)
const NEAR_M = 0.3;

// Premier repère du décor (m), appareil à 1 m du sujet : doit suivre FIRST_Z dans decors/layout.ts.
// Défini ici pour garder ce module autonome (nombres purs).
const NEAR_MARK_M = 3;

// Exposition fixe de l'étape 1 : par convention, l'exposition correcte
export const BASE_EXPOSURE = 1.2;
// Écart d'exposition maximal rendu, en IL (au-delà, l'image ne change plus)
export const DELTA_CLAMP = 5;

export interface LookParams {
  exposure: number; // multiplicateur linéaire appliqué avant la tonalité
  tint: [number, number, number]; // gain par canal rouge, vert, bleu
}

export const DEFAULT_LOOK: LookParams = { exposure: BASE_EXPOSURE, tint: [1, 1, 1] };

/** Apparence du rendu pour un écart d'exposition (IL, borné à ± DELTA_CLAMP) et une teinte. */
export function lookParams(deltaEv: number, tint: [number, number, number]): LookParams {
  const d = Math.min(DELTA_CLAMP, Math.max(-DELTA_CLAMP, deltaEv));
  return { exposure: BASE_EXPOSURE * 2 ** d, tint };
}

export interface SceneParams {
  fovDeg: number;
  invFocus: number; // 1/m ; 0 = mise au point à l'infini
  blurK: number; // rayon (fraction de hauteur) = blurK × |invFocus − 1/d|, d en m
  searchRadius: number;
  capped: boolean;
}

export function sceneParams(sensor: Sensor, f: number, N: number, focusM: number): SceneParams {
  const fovDeg = fieldOfView(f, sensor).v;
  const toFrac = (mm: number): number => mm / 1000 / sensor.h / 2;
  let invFocus: number;
  let blurK: number;
  if (!Number.isFinite(focusM)) {
    // MAP à l'infini : limite exacte f²/(N·d)
    invFocus = 0;
    blurK = toFrac((f * f) / N);
  } else {
    // Même garde que blurMm : s ≥ f + 1 mm
    const s = Math.max(focusM * 1000, f + 1);
    invFocus = 1000 / s;
    blurK = toFrac((f * f * s) / (N * (s - f)));
  }
  const reach = blurK * Math.max(invFocus, Math.abs(invFocus - 1 / NEAR_M));
  return {
    fovDeg,
    invFocus,
    blurK,
    searchRadius: Math.min(MAX_BLUR, reach),
    // Plafond atteint par le fond (∞) ou par le repère le plus proche
    capped: blurK * invFocus > MAX_BLUR || blurK * Math.abs(invFocus - 1 / NEAR_MARK_M) > MAX_BLUR,
  };
}

/**
 * Rayon de flou (fraction de la hauteur d'image) d'un point à dM mètres ; dM = Infinity admis.
 * Résultat NON plafonné : il croît sans borne quand dM → 0 (Infinity pour dM = 0). C'est au
 * consommateur (le shader, via searchRadius) de le plafonner à MAX_BLUR.
 */
export function radiusFrac(p: SceneParams, dM: number): number {
  const inv = Number.isFinite(dM) ? 1 / dM : 0;
  return p.blurK * Math.abs(p.invFocus - inv);
}
