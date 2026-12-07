/* =====================================================================
   Maths d'exposition — EV, temps de pose, ISO auto, balance des blancs,
   vidéo (180°, scintillement), filtres ND/CPL. Calculs purs, sans DOM.
   Port de src/lighting.ts de jherr/depth-of-field (MIT, © Jack Herrington),
   maths seules : ScenePalette, LightScene, SCENES et formatShutter sont omis.
   Les noms de jherr sont conservés pour la traçabilité.
   ===================================================================== */

export const SHUTTER_SPEEDS = [
  1 / 8000, 1 / 4000, 1 / 2000, 1 / 1000, 1 / 500, 1 / 250, 1 / 125, 1 / 60,
  1 / 30, 1 / 15, 1 / 8, 1 / 4, 1 / 2, 1, 2, 4, 8, 15, 30,
];

export const ISOS = [50, 100, 200, 400, 800, 1600, 3200, 6400, 12800, 25600, 51200];

export const WB_MODES = ['auto', 'daylight', 'cloudy', 'tungsten', 'kelvin'] as const;
export type WbMode = (typeof WB_MODES)[number];

/** Indice de lumination (EV) des réglages de l'appareil, ramené à 100 ISO. */
export function cameraEV(aperture: number, shutter: number, iso: number) {
  return Math.log2((aperture * aperture) / shutter) - Math.log2(iso / 100);
}

/** Temps de pose qui donne une exposition correcte. */
export function correctShutter(sceneEV: number, aperture: number, iso: number) {
  return (aperture * aperture) / Math.pow(2, sceneEV + Math.log2(iso / 100));
}

export function nearestShutter(t: number) {
  let best = SHUTTER_SPEEDS[0];
  for (const s of SHUTTER_SPEEDS)
    if (Math.abs(Math.log2(s / t)) < Math.abs(Math.log2(best / t))) best = s;
  return best;
}

export function whiteBalanceKelvin(mode: WbMode, sceneK: number, manualK: number) {
  switch (mode) {
    case 'daylight':
      return 5500;
    case 'cloudy':
      return 6500;
    case 'tungsten':
      return 3200;
    case 'kelvin':
      return manualK;
    default:
      // la balance auto corrige l'essentiel de la dominante, pas tout
      return 5200 + (sceneK - 5200) * 0.75;
  }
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

// ── Vidéo
export const VIDEO_SYSTEMS = {
  PAL: { mainsHz: 50, fps: [25, 50, 100], shutters: [1 / 25, 1 / 50, 1 / 100, 1 / 200, 1 / 400, 1 / 800, 1 / 1600, 1 / 3200, 1 / 6400] },
  NTSC: { mainsHz: 60, fps: [24, 30, 60, 120], shutters: [1 / 24, 1 / 30, 1 / 48, 1 / 60, 1 / 120, 1 / 250, 1 / 500, 1 / 1000, 1 / 2000, 1 / 4000, 1 / 8000] },
} as const;
export type VideoSystem = keyof typeof VIDEO_SYSTEMS;

export function videoShutters(sys: VideoSystem, fps: number) {
  return VIDEO_SYSTEMS[sys].shutters.filter((t) => t <= 1 / fps + 1e-9);
}

/** Temps de pose le plus proche de la règle des 180° (1 / (2 × fps)) pour ce système. */
export function shutter180(sys: VideoSystem, fps: number) {
  const target = 1 / (2 * fps);
  const list = videoShutters(sys, fps);
  return list.reduce((best, t) =>
    Math.abs(Math.log2(t / target)) < Math.abs(Math.log2(best / target)) ? t : best
  );
}

/** Vrai quand le temps de pose est un multiple de la période de scintillement de l'éclairage. */
export function isFlickerSafe(shutter: number, mainsHz: number) {
  const n = shutter * 2 * mainsHz;
  return n >= 0.98 && Math.abs(n - Math.round(n)) < 0.03;
}

export const AUTO_ISO_MIN = 100;
export const AUTO_ISO_MAX = 25600;

export function autoIso(sceneEV: number, aperture: number, shutter: number, minIso = AUTO_ISO_MIN) {
  const exact = 100 * Math.pow(2, cameraEV(aperture, shutter, 100) - sceneEV);
  const iso = Math.min(AUTO_ISO_MAX, Math.max(minIso, exact));
  // arrondi au tiers de valeur le plus proche pour l'affichage
  const stops = Math.round(Math.log2(iso / 100) * 3) / 3;
  return { iso, display: Math.round((100 * Math.pow(2, stops)) / 10) * 10, atLimit: iso !== exact };
}

// ── Filtres
export const ND_FILTERS: { id: string; label: string; stops: number }[] = [
  { id: 'none', label: '', stops: 0 },
  { id: 'ND2', label: 'ND2', stops: 1 },
  { id: 'ND4', label: 'ND4', stops: 2 },
  { id: 'ND8', label: 'ND8', stops: 3 },
  { id: 'ND16', label: 'ND16', stops: 4 },
  { id: 'ND32', label: 'ND32', stops: 5 },
  { id: 'ND64', label: 'ND64', stops: 6 },
  { id: 'ND128', label: 'ND128', stops: 7 },
  { id: 'ND256', label: 'ND256', stops: 8 },
  { id: 'ND400', label: 'ND400', stops: 8.6 },
  { id: 'ND500', label: 'ND500', stops: 9 },
  { id: 'ND1000', label: 'ND1000', stops: 10 },
  { id: 'ND2000', label: 'ND2000', stops: 11 },
  { id: 'ND4000', label: 'ND4000', stops: 12 },
  { id: 'ND32000', label: 'ND32000', stops: 15 },
  { id: 'ND64000', label: 'ND64000', stops: 16 },
  { id: 'vnd', label: 'VND', stops: 0 },
];
export const CPL_LOSS = 1.5; // valeurs de lumination (stops)

/** Plus petit ND fixe qui retire au moins `stops` de lumière (ou le plus fort). */
export function pickNd(stops: number) {
  const fixed = ND_FILTERS.filter((n) => n.id !== 'vnd' && n.id !== 'none');
  if (stops <= 0.15) return ND_FILTERS[0];
  return fixed.find((n) => n.stops >= stops - 0.15) ?? fixed[fixed.length - 1];
}

export function nearestIso(target: number, minIso = 100) {
  const list = [...new Set([minIso, ...ISOS.filter((v) => v >= minIso)])];
  return list.reduce((best, v) =>
    Math.abs(Math.log2(v / target)) < Math.abs(Math.log2(best / target)) ? v : best
  );
}
