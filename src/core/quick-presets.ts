/* =====================================================================
   Préréglages rapides : s'appliquent à la colonne A (boîtier et objectif
   sont vidés). `fEq` est la focale en équivalent plein format, recopiée
   telle quelle dans l'état (aucun aller-retour focale réelle ↔ fEq) ;
   `dist` en m, ou 'hyper' pour régler la mise au point sur l'hyperfocale.
   ===================================================================== */
import { cropFactor } from './optics';
import { SENSORS } from './sensors';

export interface QuickPreset {
  id: string;
  sensorId: string;
  fEq: number;
  N: number;
  dist: number | 'hyper';
}

// Le « 35 mm APS-C » est une focale réelle : son équivalent se calcule une fois ici
const APSC_35_EQ = 35 * cropFactor(SENSORS.apsc);

export const QUICK_PRESETS: QuickPreset[] = [
  { id: 'phone', sensorId: 'phone', fEq: 24, N: 1.8, dist: 1.5 },
  { id: 'apsc35', sensorId: 'apsc', fEq: APSC_35_EQ, N: 1.8, dist: 2 },
  { id: 'ff50', sensorId: 'ff', fEq: 50, N: 1.8, dist: 2 },
  { id: 'portrait', sensorId: 'ff', fEq: 85, N: 1.8, dist: 2.5 },
  { id: 'paysage', sensorId: 'ff', fEq: 24, N: 8, dist: 'hyper' },
  { id: 'tele', sensorId: 'ff', fEq: 200, N: 2.8, dist: 10 },
];
