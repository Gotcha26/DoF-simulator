/* =====================================================================
   Capteurs du simulateur : dimensions réelles en mm, sans DOM ni React.
   Le cercle de confusion est CALCULÉ par optics.cocFor (diagonale/1500)
   et AFFICHÉ arrondi (cocDisplay) comme dans la fiche 09.
   Les libellés (`label`) et désignations avec article (`phrase`) vivent
   dans i18n/fr/strings.ts : clés `sensor.<id>.label` / `sensor.<id>.phrase`.
   ===================================================================== */
import { diagonal, type Sensor } from './optics';

export interface SensorDef extends Sensor {
  id: string;
  cocDisplay: number;
}

const sensor = (id: string, w: number, h: number, cocDisplay: number): SensorDef => ({ id, w, h, cocDisplay });

export const SENSORS: Record<string, SensorDef> = {
  phone: sensor('phone', 7.6, 5.7, 0.006),
  oneInch: sensor('oneInch', 13.2, 8.8, 0.011),
  m43: sensor('m43', 17.3, 13, 0.015),
  apscCanon: sensor('apscCanon', 22.3, 14.9, 0.018),
  apsc: sensor('apsc', 23.5, 15.6, 0.020),
  ff: sensor('ff', 36, 24, 0.030),
  mf: sensor('mf', 43.8, 32.9, 0.037),
  s1_1: sensor('s1_1', 13.6, 10.2, 0.011),
  s1_3: sensor('s1_3', 9.6, 7.2, 0.008),
  s1_5: sensor('s1_5', 8.53, 6.4, 0.007),
  s1_2: sensor('s1_2', 6.4, 4.8, 0.005),
};

// Du plus petit au plus grand (par diagonale)
export const SENSOR_ORDER: string[] = [
  's1_2', 'phone', 's1_5', 's1_3', 'oneInch', 's1_1', 'm43', 'apscCanon', 'apsc', 'ff', 'mf',
];

// Paliers de focale du curseur, en équivalent plein format (la focale réelle s'en déduit : f = éq. / facteur de recadrage)
export const EQ_FOCALS: number[] = [14, 16, 18, 20, 24, 28, 35, 40, 50, 60, 70, 85, 105, 135, 150, 200, 300, 400, 600];

export const ratio = (s: Sensor): '3:2' | '4:3' => (s.w / s.h >= 1.45 ? '3:2' : '4:3');

// Dimension bornée dans [1, 100] mm ; +∞ → 100 (au-delà du maximum), −∞, NaN ou non-nombre → 1
const clampDim = (v: number): number => {
  if (v === Infinity) return 100;
  if (typeof v !== 'number' || !Number.isFinite(v)) return 1;
  return Math.min(100, Math.max(1, v));
};

// Capteur saisi à la main : dimensions bornées, cercle de confusion = diagonale / 1500 arrondi à 3 décimales
export function customSensor(w: number, h: number): SensorDef {
  const cw = clampDim(w);
  const ch = clampDim(h);
  return { id: 'custom', w: cw, h: ch, cocDisplay: Math.round(diagonal({ w: cw, h: ch }) / 1500 * 1000) / 1000 };
}

// Clé de capteur de la base de jherr → id de SENSORS
export const GEAR_SENSOR: Record<string, string> = {
  '35mm (full frame)': 'ff',
  'APS-C': 'apsc',
  'APS-C (Canon)': 'apscCanon',
  'Micro Four Thirds': 'm43',
  '1-inch': 'oneInch',
  '1/1.1-inch': 's1_1',
  '1/1.3-inch': 's1_3',
  '1/1.5-inch': 's1_5',
  '1/2-inch': 's1_2',
};
