/* =====================================================================
   Volet Vitesse — calculs purs : trois motos à 5, 15 et 50 m, même vitesse,
   flou de filé = f · v · t / d. Appareil plein format fixe, MAP à l'hyperfocale f/8.
   Port typé de simulateur-nettete/js/vitesse-calc.js ; les textes (phrase de
   lecture, verdicts, étiquettes de temps de pose) sont dans i18n (Sentences).
   ===================================================================== */
import { fieldOfView, hyperfocal, motionBlurMm, type Sensor } from './optics';

/** « nette », « légèrement filée », « filée » */
export type Verdict = 'sharp' | 'slight' | 'streak';

const DEG = 180 / Math.PI;

export const SENSOR: Sensor = { w: 36, h: 24 };
export const COC = 0.03;
export const FOCUS_N = 8;
export const FOCALS: number[] = [24, 28, 35, 50, 70, 85, 100, 135, 200, 300, 400];
export const ROADS: number[] = [5, 15, 50];
export const MOTO_LEN = 2.2;
// Décalage à l'alignement, en fraction du demi-champ horizontal
export const ALIGN_FRAC: number[] = [-0.5, 0, 0.5];

// Temps de pose : t = 2^(-k/3), de 1/4000 s (k = 36) à 1 s (k = 0), étiquettes du simulateur Tyrol
// (données : la virgule et le guillemet des secondes font partie de l'étiquette nominale)
const SH_LABELS = ['1/4000', '1/3200', '1/2500', '1/2000', '1/1600', '1/1250', '1/1000', '1/800', '1/640', '1/500', '1/400', '1/320', '1/250', '1/200', '1/160', '1/125', '1/100', '1/80', '1/60', '1/50', '1/40', '1/30', '1/25', '1/20', '1/15', '1/13', '1/10', '1/8', '1/6', '1/5', '1/4', '0,3"', '0,4"', '0,5"', '0,6"', '0,8"', '1"'];
export const SHUTTERS: { t: number; label: string }[] = SH_LABELS.map((label, i) => ({ t: Math.pow(2, -(36 - i) / 3), label }));

export interface VitesseMoto {
  d: number;
  travelM: number;
  angleDeg: number;
  blurMm: number;
  blurPct: number;
  crossSec: number;
  verdict: Verdict;
}

export interface VitesseDerived {
  f: number;
  t: number;
  vKmh: number;
  focus: number;
  fov: { h: number; v: number; d: number };
  motos: VitesseMoto[];
  freeze: { t: number | null; exact: boolean };
  offsets: number[];
}

export function verdict(blurMm: number): Verdict {
  return blurMm < COC ? 'sharp' : blurMm < 10 * COC ? 'slight' : 'streak';
}

export function derive(st: { f: number; t: number; vKmh: number }): VitesseDerived {
  const { f, t, vKmh } = st, v = vKmh / 3.6;
  const fov = fieldOfView(f, SENSOR), fovH = fov.h / DEG;
  const motos = ROADS.map((d): VitesseMoto => {
    const travelM = v * t, blurMm = motionBlurMm(f, vKmh, t, d);
    return { d, travelM, angleDeg: Math.atan(travelM / d) * DEG, blurMm, blurPct: blurMm / SENSOR.w, crossSec: 2 * d * Math.tan(fovH / 2) / v, verdict: verdict(blurMm) };
  });
  // Temps de pose « pour figer » la moto la plus proche : le plus long qui passe sous c
  // (exact: false ↔ aucun cran ne suffit, « moins de 1/4000 s »)
  let freeze: VitesseDerived['freeze'] = { t: null, exact: false };
  for (let i = SHUTTERS.length - 1; i >= 0; i--) {
    if (motionBlurMm(f, vKmh, SHUTTERS[i].t, ROADS[0]) < COC) { freeze = { t: SHUTTERS[i].t, exact: true }; break; }
  }
  // Décalage latéral (m) de chaque moto à l'alignement : fraction du demi-champ de sa route, donc dans le cadre à toute focale
  const offsets = ROADS.map((d, i) => ALIGN_FRAC[i] * d * Math.tan(fovH / 2));
  return { f, t, vKmh, focus: hyperfocal(f, FOCUS_N, COC), fov, motos, freeze, offsets };
}
