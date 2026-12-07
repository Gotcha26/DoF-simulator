/* =====================================================================
   Module optique — formules pures, aucune dépendance au DOM ni à React.
   Copie typée de cours/simulateur/js/optics.js : comportement identique.
   Unités : distances d'appel en mètres, focale et cercle de confusion
   en millimètres, flous renvoyés en millimètres sur le capteur.
   Formules : fiche 09 (profondeur de champ et diffraction), fiche 14.
   ===================================================================== */

export interface Sensor {
  w: number;
  h: number;
}

const DEG = 180 / Math.PI;

export const FF: Sensor = { w: 36, h: 24 };

export const diagonal = (sensor: Sensor): number => Math.hypot(sensor.w, sensor.h);
export const cropFactor = (sensor: Sensor): number => diagonal(FF) / diagonal(sensor);
// Convention Zeiss : tirage 20 × 30 cm regardé à 25 cm ⇒ c = diagonale / 1500
export const cocFor = (sensor: Sensor): number => diagonal(sensor) / 1500;

// Hyperfocale, en m : H = f²/(N·c) + f
export function hyperfocal(f: number, N: number, c: number): number {
  return (f * f / (N * c) + f) / 1000;
}

// Limites de netteté pour une mise au point à s (m). far = Infinity si s ≥ H.
export function dof(
  sM: number,
  f: number,
  N: number,
  c: number,
): { near: number; far: number; hyper: number } {
  const Hf = f * f / (N * c) + f; // mm
  if (!Number.isFinite(sM)) return { near: Hf / 1000, far: Infinity, hyper: Hf / 1000 };
  const s = sM * 1000;
  const near = s * (Hf - f) / (Hf + s - 2 * f);
  const far = s < Hf ? s * (Hf - f) / (Hf - s) : Infinity;
  return { near: near / 1000, far: far / 1000, hyper: Hf / 1000 };
}

// Diamètre du cercle de flou d'un plan à d quand la MAP est à s : f²·|d−s| / (N·d·(s−f))
export function blurMm(dM: number, sM: number, f: number, N: number): number {
  // MAP à l'infini : limite exacte f²/(N·d)
  if (!Number.isFinite(sM)) return Number.isFinite(dM) ? f * f / (N * dM * 1000) : 0;
  const s = Math.max(sM * 1000, f + 1);
  if (!Number.isFinite(dM)) return f * f / (N * (s - f));
  const d = dM * 1000;
  return f * f * Math.abs(d - s) / (N * d * (s - f));
}

// Flou du fond à l'infini : b∞ = f²/(N·(s−f)), soit ≈ f²/(N·s) quand s ≫ f — identique à blurMm(∞, s, f, N)
export function backgroundBlurMm(sM: number, f: number, N: number): number {
  return blurMm(Infinity, sM, f, N);
}

// Angles de champ en degrés : 2·atan(dim / 2f)
export function fieldOfView(f: number, sensor: Sensor): { h: number; v: number; d: number } {
  const a = (dim: number): number => 2 * Math.atan(dim / (2 * f)) * DEG;
  return { h: a(sensor.w), v: a(sensor.h), d: a(diagonal(sensor)) };
}

// Équivalent plein format : focale ET ouverture (pour la profondeur de champ, pas pour l'exposition)
export function equivalent(
  f: number,
  N: number,
  sensor: Sensor,
): { f: number; N: number; crop: number } {
  const crop = cropFactor(sensor);
  return { f: f * crop, N: N * crop, crop };
}

// Diffraction : disque d'Airy 2,44·λ·N (λ = 0,55 µm par défaut)
export function airyDiameter(N: number, lambda?: number): number {
  return 2.44 * (lambda || 0.00055) * N;
}

// Ouverture au-delà de laquelle le disque d'Airy couvre ~2 photosites (capteur de `pixels` photosites)
export function diffractionLimitN(sensor: Sensor, pixels?: number): number {
  const p = Math.sqrt(sensor.w * sensor.h / (pixels || 24e6)); // pas d'un photosite, mm
  return 2 * p / (2.44 * 0.00055);
}

// Flou de filé d'un sujet perpendiculaire à l'axe : f · v · t / d (v en km/h, t en s, d en m)
export function motionBlurMm(f: number, vKmh: number, tSec: number, dM: number): number {
  return f * (vKmh / 3.6) * tSec / dM;
}
