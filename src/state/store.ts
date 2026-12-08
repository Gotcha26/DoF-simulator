/* =====================================================================
   État de l'application : réducteur pur, sans DOM ni React.
   ===================================================================== */
import { clampToGear, resolveSel, type ColState } from '../core/gear';
import { derive, type Mode, type NetteteInput } from '../core/nettete';
import { QUICK_PRESETS } from '../core/quick-presets';
import { DEFAULT_SETTINGS, EV_RANGE, KELVIN_RANGE, SHUTTER_MAX, SHUTTER_MIN, type ExposureSettings } from '../core/exposure-model';
import { ISOS, VIDEO_SYSTEMS } from '../core/exposure';

export type SubjectId = 'buste' | 'tete' | 'echiquier' | 'washington' | 'houdon' | 'portrait' | 'rheteur';
export type DecorId = 'place' | 'jour';

export interface AppState {
  dist: number;
  subjectDist: number | null;   // null : le sujet suit la mise au point
  mode: Mode;
  a: ColState;
  b: ColState;
  subject: SubjectId;
  decor: DecorId;
  expo: ExposureSettings;
  viewfinder: boolean;
  zone: boolean;                // marquage vert fluo de la zone nette sur les scènes 3D
}

export type Action =
  | { type: 'dist'; value: number }            // curseur ou schéma : mise au point, le sujet suit (subjectDist = null)
  | { type: 'focusAt'; value: number }         // clic dans l'image : mise au point seule, le sujet reste où il est
  | { type: 'mode'; value: Mode } | { type: 'swap' }
  | { type: 'col'; col: 'a' | 'b'; patch: Partial<ColState> }
  | { type: 'hyperfocal'; col: 'a' | 'b' } | { type: 'preset'; id: string }
  | { type: 'scene'; subject?: SubjectId; decor?: DecorId }
  | { type: 'expo'; patch: Partial<ExposureSettings> }
  | { type: 'exposeCorrectly' }
  | { type: 'viewfinder'; value: boolean }
  | { type: 'zone'; value: boolean };

const DIST_FLOOR = 0.3;

const colA: ColState = { cameraId: null, lensId: null, sensorId: 'ff', custom: { w: 36, h: 24 }, fEq: 50, N: 2.8 };

export const initialState: AppState = {
  dist: 1,
  subjectDist: null,
  mode: 'cadrage',
  a: colA,
  b: { ...colA, custom: { ...colA.custom }, sensorId: 'm43' },
  subject: 'buste',
  decor: 'place',
  expo: DEFAULT_SETTINGS,
  viewfinder: false,
  zone: false,
};

const clampRange = (v: number, [lo, hi]: [number, number]): number => (Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : lo);

// Borne les réglages d'exposition : EV, kelvins, et fps dans la liste du système
function clampExpo(e: ExposureSettings): ExposureSettings {
  const fpsList: readonly number[] = VIDEO_SYSTEMS[e.system].fps;
  return {
    ...e,
    sceneEv: e.sceneEv === null ? null : clampRange(e.sceneEv, EV_RANGE),
    kelvin: e.kelvin === null ? null : clampRange(e.kelvin, KELVIN_RANGE),
    wbK: clampRange(e.wbK, KELVIN_RANGE),
    fps: fpsList.includes(e.fps) ? e.fps : fpsList[0],
    // réglages propres à B : bornés ; une valeur non finie revient au réglage par défaut
    shutterB: e.shutterB === 'auto' || !Number.isFinite(e.shutterB) ? 'auto' : clampRange(e.shutterB, [SHUTTER_MIN, SHUTTER_MAX]),
    isoB: e.isoB === 'asA' || !Number.isFinite(e.isoB) ? 'asA' : clampRange(e.isoB, [ISOS[0], ISOS[ISOS.length - 1]]),
  };
}

// Distance bornée dans [0,3 ; ∞] ; NaN → 0,3
const clampDist = (v: number): number => (Number.isNaN(v) ? DIST_FLOOR : Math.max(DIST_FLOOR, v));

export function selectInput(state: AppState): NetteteInput {
  return {
    dist: state.dist, mode: state.mode, a: resolveSel(state.a), b: resolveSel(state.b),
    subjectDist: state.subjectDist ?? state.dist,
  };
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
      // les réglages propres à B visaient l'ancien B : B repart en automatique, ISO comme A
      return { ...state, a: state.b, b: state.a, expo: { ...state.expo, shutterB: 'auto', isoB: 'asA' } };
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
      const a: ColState = { ...state.a, cameraId: null, lensId: null, sensorId: p.sensorId, fEq: p.fEq, N: p.N };
      const next: AppState = { ...state, a, subjectDist: null };
      const dist = p.dist === 'hyper' ? derive(selectInput(next)).a.hyper : p.dist;
      return { ...next, dist: clampDist(dist) };
    }
    case 'scene':
      return {
        ...state,
        subject: action.subject ?? state.subject,
        decor: action.decor ?? state.decor,
        expo: action.decor !== undefined ? { ...state.expo, sceneEv: null, kelvin: null } : state.expo,
      };
    case 'expo':
      return { ...state, expo: clampExpo({ ...state.expo, ...action.patch }) };
    case 'exposeCorrectly':
      return { ...state, expo: { ...state.expo, shutter: 'auto', iso: 'auto', shutterB: 'auto', isoB: 'asA' } };
    case 'viewfinder':
      return { ...state, viewfinder: action.value };
    case 'zone':
      return { ...state, zone: action.value };
    default: {
      const _exhaustive: never = action;
      return _exhaustive;
    }
  }
}
