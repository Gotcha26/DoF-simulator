/* =====================================================================
   Modèle d'exposition — réglages de l'appareil (auto / manuel), écart
   d'exposition par colonne (Δ en IL, > 0 : surexposé), teinte de balance
   des blancs, filtres, vidéo. Calculs purs, sans DOM.
   S'appuie sur core/exposure.ts (maths portées de jherr) sans les dupliquer.
   L'ISO et la vitesse automatiques sont des valeurs CONTINUES : l'arrondi
   d'affichage relève de l'interface. L'écart de chaque colonne utilise son
   ouverture réelle N (jamais NEq).
   ===================================================================== */

import {
  AUTO_ISO_MAX,
  AUTO_ISO_MIN,
  CPL_LOSS,
  ISOS,
  ND_FILTERS,
  VIDEO_SYSTEMS,
  cameraEV,
  colorCast,
  correctShutter,
  isFlickerSafe,
  pickNd,
  shutter180,
  videoShutters,
  whiteBalanceKelvin,
  type VideoSystem,
  type WbMode,
} from './exposure';

export type ExposureMode = 'photo' | 'video';

export interface ExposureSettings {
  mode: ExposureMode;
  system: VideoSystem;
  fps: number;
  shutter: number | 'auto';
  iso: number | 'auto';
  wb: WbMode;
  wbK: number;
  nd: string; // id de ND_FILTERS
  cpl: boolean;
  uv: boolean;
  sceneEv: number | null; // null : valeur du décor
  kelvin: number | null; // null : valeur du décor
  shutterB: 'auto' | number; // vitesse de B : 'auto' = priorité à l'ouverture, rejoint l'exposition d'A
  isoB: 'asA' | number; // ISO de B : 'asA' = celui d'A
}

export const DEFAULT_SETTINGS: ExposureSettings = {
  mode: 'photo',
  system: 'PAL',
  fps: 25,
  shutter: 'auto',
  iso: 'auto',
  wb: 'auto',
  wbK: 5500,
  nd: 'none',
  cpl: false,
  uv: false,
  sceneEv: null,
  kelvin: null,
  shutterB: 'auto',
  isoB: 'asA',
};

export const DEFAULT_SHUTTER = 1 / 125; // vitesse de départ en auto (photo)
export const SHUTTER_MIN = 1 / 8000;
export const SHUTTER_MAX = 30;
export const EXPOSURE_TOL = 1 / 3; // IL ; au-delà : sous- ou surexposé
export const EV_RANGE: [number, number] = [0, 16];
export const KELVIN_RANGE: [number, number] = [2500, 10000];

export type ExposureVerdict = 'ok' | 'under' | 'over';

export interface ColExposure {
  delta: number; // écart à l'exposition correcte, en IL (> 0 : surexposé)
  verdict: ExposureVerdict; // selon gap
  iso: number; // ISO de la colonne
  shutter: number; // vitesse de la colonne
  rawDelta: number; // écart aux réglages (vitesse, ISO) d'A
  gap: number; // écart affiché : A, à l'exposition correcte ; B, à A (sa référence)
}

export interface ExposureInput {
  settings: ExposureSettings;
  decorEv: number;
  decorKelvin: number;
  NA: number;
  NB: number;
}

export interface ExposureDerived {
  sceneEv: number;
  sceneK: number;
  wbK: number;
  tint: [number, number, number];
  shutter: number;
  iso: number;
  shutterAuto: boolean;
  isoAuto: boolean;
  filterStops: number;
  a: ColExposure;
  b: ColExposure;
  flickerSafe: boolean | null; // null hors vidéo
  ndSuggestion: string | null; // id ND conseillé en vidéo surexposée à l'ISO minimal
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Perte de lumière des filtres, en IL : ND (le VND compte 0) + 1,5 si polarisant ; UV = 0. */
export function filterStops(s: ExposureSettings): number {
  const nd = ND_FILTERS.find((f) => f.id === s.nd)?.stops ?? 0;
  return nd + (s.cpl ? CPL_LOSS : 0);
}

/** Vitesse effective : en vidéo, une vitesse manuelle est ramenée au cran permis le plus proche. */
export function effectiveShutter(s: ExposureSettings): number | 'auto' {
  if (s.shutter === 'auto' || s.mode !== 'video') return s.shutter;
  const target = Math.max(s.shutter, 1e-9);
  const permis = videoShutters(s.system, s.fps);
  if (permis.length === 0) return s.shutter;
  return permis.reduce((best, t) =>
    Math.abs(Math.log2(t / target)) < Math.abs(Math.log2(best / target)) ? t : best
  );
}

export function judge(delta: number): ExposureVerdict {
  if (delta > EXPOSURE_TOL) return 'over';
  if (delta < -EXPOSURE_TOL) return 'under';
  return 'ok';
}

export function deriveExposure(input: ExposureInput): ExposureDerived {
  const { settings: s, NA, NB } = input;
  const sceneEv = s.sceneEv ?? input.decorEv;
  const sceneK = s.kelvin ?? input.decorKelvin;
  const stops = filterStops(s);
  const effEv = sceneEv - stops;
  const video = s.mode === 'video';

  const eff = effectiveShutter(s);
  const shutterAuto = eff === 'auto';
  let shutter: number;
  if (!shutterAuto) shutter = clamp(eff, SHUTTER_MIN, SHUTTER_MAX);
  else shutter = video ? shutter180(s.system, s.fps) : DEFAULT_SHUTTER;

  const isoAuto = s.iso === 'auto';
  let iso: number;
  if (!isoAuto) {
    iso = s.iso as number;
    // photo : ISO manuel et vitesse auto, la vitesse compense pour exposer juste
    if (!video && shutterAuto) {
      shutter = clamp(correctShutter(effEv, NA, iso), SHUTTER_MIN, SHUTTER_MAX);
    }
  } else {
    const exact = 100 * Math.pow(2, cameraEV(NA, shutter, 100) - effEv);
    iso = clamp(exact, AUTO_ISO_MIN, AUTO_ISO_MAX);
    // photo : ISO saturé et vitesse libre, la vitesse prend le relais
    if (!video && shutterAuto && iso !== exact) {
      shutter = clamp(correctShutter(effEv, NA, iso), SHUTTER_MIN, SHUTTER_MAX);
    }
  }

  const ecart = (N: number, t: number, i: number) => effEv - cameraEV(N, t, i);
  const aDelta = ecart(NA, shutter, iso);
  const a: ColExposure = { delta: aDelta, verdict: judge(aDelta), iso, shutter, rawDelta: aDelta, gap: aDelta };

  // B en priorité à l'ouverture, référence = A : il vise le même écart qu'A. En photo, ISO « comme A »
  // (ou fixé) et vitesse automatique (ou fixée) ; en vidéo, vitesse d'A (règle des 180°) et, « comme A »,
  // ISO adapté. Bornes atteintes ou réglages fixés : l'écart restant avec A est affiché (gap).
  const bRaw = ecart(NB, shutter, iso);
  let isoB: number;
  let shutterB: number;
  if (video) {
    shutterB = shutter;
    isoB = s.isoB === 'asA' ? clamp(iso * Math.pow(2, aDelta - bRaw), ISOS[0], ISOS[ISOS.length - 1]) : s.isoB;
  } else {
    isoB = s.isoB === 'asA' ? iso : s.isoB;
    shutterB = s.shutterB === 'auto' ? clamp(correctShutter(effEv - aDelta, NB, isoB), SHUTTER_MIN, SHUTTER_MAX) : s.shutterB;
  }
  const bDelta = ecart(NB, shutterB, isoB);
  const gapB = bDelta - aDelta;
  const b: ColExposure = { delta: bDelta, verdict: judge(gapB), iso: isoB, shutter: shutterB, rawDelta: bRaw, gap: gapB };

  const wbK = whiteBalanceKelvin(s.wb, sceneK, s.wbK);
  const tint = colorCast(sceneK, wbK);

  const flickerSafe = video ? isFlickerSafe(shutter, VIDEO_SYSTEMS[s.system].mainsHz) : null;
  const ndSuggestion =
    video && isoAuto && iso === AUTO_ISO_MIN && a.delta > EXPOSURE_TOL ? pickNd(a.delta).id : null;

  return {
    sceneEv, sceneK, wbK, tint, shutter, iso, shutterAuto, isoAuto,
    filterStops: stops, a, b, flickerSafe, ndSuggestion,
  };
}
