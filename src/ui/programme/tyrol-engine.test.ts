import { beforeAll, expect, test, vi } from 'vitest';
import scene_js from '../../../public/tyrol/js/scene.js?raw';
import light_js from '../../../public/tyrol/js/light.js?raw';
import optics_js from '../../../public/tyrol/js/optics.js?raw';
import engine_js from '../../../public/tyrol/js/engine.js?raw';

/* Moteur d'exposition du simulateur « Un pré au Tyrol » : scripts classiques (IIFE sur window.SIM),
   chargés tels quels dans le window de jsdom. */
type Etat = Record<string, any>;
interface Moteur {
  state: Etat;
  AP_MIN: number;
  AP_MAX: number;
  ISO_MAX: number;
  solveExposure: (st: Etat) => Record<string, any>;
}
interface Lumiere {
  PRESETS: Record<string, { hour: number; cover: number }>;
}

let E: Moteur;
let LG: Lumiere;

beforeAll(() => {
  // engine.js teste c.filter sur un contexte 2D au chargement : jsdom n'en fournit pas.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
  for (const src of [scene_js, light_js, optics_js, engine_js]) {
    (window as unknown as { eval: (s: string) => void }).eval(src);
  }
  const SIM = (window as unknown as { SIM: { engine: Moteur; light: Lumiere } }).SIM;
  E = SIM.engine;
  LG = SIM.light;
});

const MODES = ['A', 'S', 'P'] as const;
const scene = (light: 'midi' | 'crepuscule', extra: Etat = {}): Etat => ({
  ...E.state,
  light,
  hour: LG.PRESETS[light].hour,
  cover: LG.PRESETS[light].cover,
  ...extra,
});

test("l'état par défaut couvre toute la plage absolue", () => {
  expect(E.state).toMatchObject({ isoMin: 0, isoMax: E.ISO_MAX, apMin: E.AP_MIN, apMax: E.AP_MAX });
});

test("ISO auto en lumière faible reste dans [isoMin, isoMax]", () => {
  const ex = E.solveExposure(scene('crepuscule', { mode: 'A', isoAuto: true, isoMin: 4, isoMax: 10 }));
  expect(ex.isoK).toBeGreaterThanOrEqual(4);
  expect(ex.isoK).toBeLessThanOrEqual(10);
});

test('ISO auto en pleine lumière ne descend pas sous isoMin', () => {
  const ex = E.solveExposure(scene('midi', { mode: 'A', isoAuto: true, isoMin: 4, isoMax: 10 }));
  expect(ex.isoK).toBe(4);
});

test("mode A : une ouverture réglée sous apMin est ramenée à apMin", () => {
  const ex = E.solveExposure(scene('midi', { mode: 'A', apK: 3, apMin: 9, apMax: 20 }));
  expect(ex.apK).toBeGreaterThanOrEqual(9);
});

test("mode S sur scène sombre : l'ouverture ne dépasse pas apMin et la cellule le signale", () => {
  const ex = E.solveExposure(scene('crepuscule', { mode: 'S', apMin: 9, apMax: 20 }));
  expect(ex.apK).toBeGreaterThanOrEqual(9);
  expect(ex.outOfRange).toBe(true);
});

test('mode P avec apMin élevé : ouverture dans [apMin, apMax]', () => {
  const ex = E.solveExposure(scene('midi', { mode: 'P', apMin: 25, apMax: 27 }));
  expect(ex.apK).toBeGreaterThanOrEqual(25);
  expect(ex.apK).toBeLessThanOrEqual(27);
});

for (const lumiere of ['midi', 'crepuscule'] as const) {
  for (const mode of MODES) {
    test(`isoMin = isoMax = 6, ISO auto, mode ${mode}, ${lumiere} : ISO figé à 6`, () => {
      const ex = E.solveExposure(scene(lumiere, { mode, isoAuto: true, isoMin: 6, isoMax: 6 }));
      expect(ex.isoK).toBe(6);
    });
    test(`apMin = apMax = 12, mode ${mode}, ${lumiere} : ouverture figée à 12`, () => {
      const ex = E.solveExposure(scene(lumiere, { mode, apMin: 12, apMax: 12 }));
      expect(ex.apK).toBe(12);
    });
  }
}

// Valeurs [apK, shK, isoK] relevées sur le moteur d'avant les bornes (commit df6c957), état par défaut.
const HISTORIQUE: Record<string, [number, number, number]> = {
  'midi/A/manuel': [15, 30, 0], 'midi/A/auto': [15, 30, 0],
  'midi/S/manuel': [21, 24, 0], 'midi/S/auto': [21, 24, 0],
  'midi/P/manuel': [18, 27, 0], 'midi/P/auto': [18, 27, 0],
  'crepuscule/A/manuel': [15, 8, 0], 'crepuscule/A/auto': [15, 18, 10],
  'crepuscule/S/manuel': [3, 24, 0], 'crepuscule/S/auto': [3, 24, 4],
  'crepuscule/P/manuel': [5, 18, 0], 'crepuscule/P/auto': [5, 18, 0],
};
test.each(Object.entries(HISTORIQUE))('bornes par défaut = comportement d\'avant : %s', (cle, attendu) => {
  const [lumiere, mode, iso] = cle.split('/');
  const ex = E.solveExposure(scene(lumiere as 'midi' | 'crepuscule', { mode, isoAuto: iso === 'auto' }));
  expect([ex.apK, ex.shK, ex.isoK]).toEqual(attendu);
});
