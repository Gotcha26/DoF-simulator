/* =====================================================================
   Boîtier + objectif d'une colonne : limites de focale et d'ouverture.
   Pures, sans DOM ni React. La base vient de data/gear.ts (jherr).
   Focale : `fEq` est l'équivalent plein format, la focale réelle vaut
   fEq / facteur de recadrage.
   ===================================================================== */
import { cropFactor } from './optics';
import { GEAR_SENSOR, SENSORS, customSensor, type SensorDef } from './sensors';
import { CAMERAS, lensesForCamera, maxApertureAt, type Lens } from '../data/gear';

export interface ColState {
  cameraId: string | null;
  lensId: string | null;
  sensorId: string;
  custom: { w: number; h: number };
  fEq: number;
  N: number;
}

export interface ColumnSel {
  sensor: SensorDef;
  fEq: number;
  N: number;
  // Limites de l'objectif choisi (absentes sans objectif) : servent à signaler, en mode asservi,
  // un réglage imposé que l'objectif ne sait pas faire (aucun bridage)
  focalRange?: { min: number; max: number } | null;
  minApertureAt?: (f: number) => number;
  // Ouverture imposée d'un objectif à diaphragme fixe (drones, caméras d'action) : toute autre est hors de portée
  fixedAperture?: number;
}

// Capteur de la colonne ; un id inconnu (état corrompu, base modifiée) retombe sur le plein format
export function sensorOf(col: ColState): SensorDef {
  if (col.sensorId === 'custom') return customSensor(col.custom.w, col.custom.h);
  return SENSORS[col.sensorId] ?? SENSORS.ff;
}

// Objectif sélectionné parmi ceux du boîtier ; undefined si absent ou inconnu
function lensOf(col: ColState): Lens | undefined {
  const cam = CAMERAS.find(c => c.id === col.cameraId);
  return lensesForCamera(cam).find(l => l.id === col.lensId);
}

// Plage de focale réelle (mm) de l'objectif ; null = libre
export function focalRange(col: ColState): { min: number; max: number } | null {
  const lens = lensOf(col);
  return lens ? { min: lens.minFocal, max: lens.maxFocal } : null;
}

// Ouverture minimale (la plus grande ouverture permise) à la focale réelle f ; 1 sans objectif
export function minAperture(col: ColState, f: number): number {
  const lens = lensOf(col);
  return lens ? maxApertureAt(lens, f) : 1;
}

// Ramène l'état d'une colonne dans les limites du boîtier et de l'objectif choisis
export function clampToGear(col: ColState): ColState {
  const cam = CAMERAS.find(c => c.id === col.cameraId);
  if (!cam) return col;

  const lens = lensOf(col);
  const sensorId = GEAR_SENSOR[lens?.sensor ?? cam.sensor] ?? col.sensorId;
  const next: ColState = { ...col, lensId: lens ? lens.id : null, sensorId };
  if (!lens) return next;

  const crop = cropFactor(sensorOf(next));
  const f0 = col.fEq / crop;
  const f = Math.min(lens.maxFocal, Math.max(lens.minFocal, f0));
  // On ne réécrit fEq que si la focale réelle sort de la plage (évite la dérive de (e / c) * c)
  if (f !== f0) next.fEq = f * crop;
  next.N = lens.fixedAperture ? lens.apertureWide : Math.max(col.N, maxApertureAt(lens, f));
  return next;
}

export function resolveSel(col: ColState): ColumnSel {
  const sel: ColumnSel = { sensor: sensorOf(col), fEq: col.fEq, N: col.N };
  const lens = lensOf(col);
  if (lens) {
    sel.focalRange = { min: lens.minFocal, max: lens.maxFocal };
    sel.minApertureAt = (f: number) => maxApertureAt(lens, f);
    if (lens.fixedAperture) sel.fixedAperture = lens.apertureWide;
  }
  return sel;
}
