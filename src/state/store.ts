/* =====================================================================
   État de l'application : réducteur pur, sans DOM ni React.
   ===================================================================== */
import { clampToGear, resolveSel, type ColState } from '../core/gear';
import { derive, type Mode, type NetteteInput } from '../core/nettete';
import { cropFactor } from '../core/optics';
import { QUICK_PRESETS } from '../core/quick-presets';
import { SENSORS } from '../core/sensors';

export type SubjectId = 'buste' | 'tete' | 'echiquier';
export type DecorId = 'place' | 'jour';

export interface AppState {
  dist: number;
  subjectDist: number | null;   // null : le sujet suit la mise au point
  mode: Mode;
  a: ColState;
  b: ColState;
  subject: SubjectId;
  decor: DecorId;
}

export type Action =
  | { type: 'dist'; value: number }            // curseur ou schéma : mise au point, le sujet suit (subjectDist = null)
  | { type: 'focusAt'; value: number }         // clic dans l'image : mise au point seule, le sujet reste où il est
  | { type: 'mode'; value: Mode } | { type: 'swap' }
  | { type: 'col'; col: 'a' | 'b'; patch: Partial<ColState> }
  | { type: 'hyperfocal'; col: 'a' | 'b' } | { type: 'preset'; id: string }
  | { type: 'scene'; subject?: SubjectId; decor?: DecorId };

const DIST_FLOOR = 0.3;

const colA: ColState = { cameraId: null, lensId: null, sensorId: 'ff', custom: { w: 36, h: 24 }, fEq: 50, N: 2.8 };

export const initialState: AppState = {
  dist: 3,
  subjectDist: null,
  mode: 'equiv',
  a: colA,
  b: { ...colA, custom: { ...colA.custom }, sensorId: 'apsc' },
  subject: 'buste',
  decor: 'place',
};

// Distance bornée dans [0,3 ; ∞] ; NaN → 0,3
const clampDist = (v: number): number => (Number.isNaN(v) ? DIST_FLOOR : Math.max(DIST_FLOOR, v));

export function selectInput(state: AppState): NetteteInput {
  return { dist: state.dist, mode: state.mode, a: resolveSel(state.a), b: resolveSel(state.b) };
}

export function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'dist':
      return { ...state, dist: clampDist(action.value), subjectDist: null };
    case 'focusAt':
      return { ...state, dist: clampDist(action.value), subjectDist: state.subjectDist ?? state.dist };
    case 'mode':
      return { ...state, mode: action.value };
    case 'swap':
      return { ...state, a: state.b, b: state.a };
    case 'col':
      return { ...state, [action.col]: clampToGear({ ...state[action.col], ...action.patch }) };
    case 'hyperfocal': {
      const d = derive(selectInput(state));
      const dist = action.col === 'a' ? d.a.hyper : d.b.hyper / d.distFactor;
      return { ...state, dist: clampDist(dist), subjectDist: null };
    }
    case 'preset': {
      const p = QUICK_PRESETS.find(q => q.id === action.id);
      if (!p) return state;
      const crop = cropFactor(SENSORS[p.sensorId]);
      // Arrondi à 1e-9 : f = 24 / crop redonne exactement 24 (évite la dérive de (e / c) * c)
      const fEq = Math.round(p.f * crop * 1e9) / 1e9;
      const a: ColState = { ...state.a, cameraId: null, lensId: null, sensorId: p.sensorId, fEq, N: p.N };
      const next: AppState = { ...state, a, subjectDist: null };
      const dist = p.dist === 'hyper' ? derive(selectInput(next)).a.hyper : p.dist;
      return { ...next, dist: clampDist(dist) };
    }
    case 'scene':
      return {
        ...state,
        subject: action.subject ?? state.subject,
        decor: action.decor ?? state.decor,
      };
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
