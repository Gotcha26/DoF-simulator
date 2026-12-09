/* =====================================================================
   Maths d'exposition — EV, temps de pose, ISO, balance des blancs
   automatique. Calculs purs, sans DOM.
   Port de src/lighting.ts de jherr/depth-of-field (MIT, © Jack Herrington),
   maths seules. Les noms de jherr sont conservés pour la traçabilité.
   ===================================================================== */

import { SHUTTERS } from './vitesse';

const ISOS = [100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600];

/** Indice de lumination (EV) des réglages de l'appareil, ramené à 100 ISO. */
export function cameraEV(aperture: number, shutter: number, iso: number) {
  return Math.log2((aperture * aperture) / shutter) - Math.log2(iso / 100);
}

/** Temps de pose qui donne une exposition correcte. */
export function correctShutter(sceneEV: number, aperture: number, iso: number) {
  return (aperture * aperture) / Math.pow(2, sceneEV + Math.log2(iso / 100));
}

/** Température retenue par la balance des blancs automatique : elle corrige l'essentiel de la dominante, pas tout. */
export function autoWhiteBalance(sceneK: number) {
  return 5200 + (sceneK - 5200) * 0.75;
}

function kelvinToRgb(k: number): [number, number, number] {
  const t = k / 100;
  const c = (v: number) => Math.min(255, Math.max(0, v));
  const r = t <= 66 ? 255 : c(329.698727446 * Math.pow(t - 60, -0.1332047592));
  const g =
    t <= 66
      ? c(99.4708025861 * Math.log(t) - 161.1195681661)
      : c(288.1221695283 * Math.pow(t - 60, -0.0755148492));
  const b = t >= 66 ? 255 : t <= 19 ? 0 : c(138.5177312231 * Math.log(t - 10) - 305.0447927307);
  return [r, g, b];
}

/** Multiplicateurs par canal d'une lumière de sceneK photographiée avec la balance wbK (luminance 1). */
export function colorCast(sceneK: number, wbK: number): [number, number, number] {
  const a = kelvinToRgb(sceneK);
  const b = kelvinToRgb(wbK);
  const m = [0, 1, 2].map((i) => (a[i] + 1) / (b[i] + 1));
  const lum = 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2];
  return [m[0] / lum, m[1] / lum, m[2] / lum];
}

export const AUTO_ISO_MIN = 100;
export const AUTO_ISO_MAX = 25600;

export function nearestIso(target: number) {
  return ISOS.reduce((best, v) =>
    Math.abs(Math.log2(v / target)) < Math.abs(Math.log2(best / target)) ? v : best
  );
}

/** Cran de vitesse (tiers de stop, de 1/4000 s à 1 s) le plus proche ; null hors de cette plage. */
export function nearestShutter(t: number): number | null {
  const first = SHUTTERS[0].t;
  const last = SHUTTERS[SHUTTERS.length - 1].t;
  if (!(t >= first / 2 ** (1 / 6) && t <= last * 2 ** (1 / 6))) return null;
  return SHUTTERS.reduce((best, c) => (Math.abs(Math.log2(c.t / t)) < Math.abs(Math.log2(best.t / t)) ? c : best)).t;
}
