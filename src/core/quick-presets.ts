/* =====================================================================
   Préréglages rapides : s'appliquent à la colonne A (boîtier et objectif
   sont vidés). `f` est la focale réelle en mm ; `dist` en m, ou 'hyper'
   pour régler la mise au point sur l'hyperfocale.
   ===================================================================== */
import { cropFactor } from './optics';
import { SENSORS } from './sensors';

export interface QuickPreset {
  id: string;
  sensorId: string;
  f: number;
  N: number;
  dist: number | 'hyper';
}

export const QUICK_PRESETS: QuickPreset[] = [
  { id: 'phone', sensorId: 'phone', f: 24 / cropFactor(SENSORS.phone), N: 1.8, dist: 1.5 },
  { id: 'apsc35', sensorId: 'apsc', f: 35, N: 1.8, dist: 2 },
  { id: 'ff50', sensorId: 'ff', f: 50, N: 1.8, dist: 2 },
  { id: 'portrait', sensorId: 'ff', f: 85, N: 1.8, dist: 2.5 },
  { id: 'paysage', sensorId: 'ff', f: 24, N: 8, dist: 'hyper' },
  { id: 'tele', sensorId: 'ff', f: 200, N: 2.8, dist: 10 },
];
