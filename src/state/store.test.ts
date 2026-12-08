import { describe, expect, test } from 'vitest';
import { sensorOf } from '../core/gear';
import { derive } from '../core/nettete';
import { cropFactor } from '../core/optics';
import { SENSORS } from '../core/sensors';
import { CAMERAS, lensesForCamera } from '../data/gear';
import { QUICK_PRESETS } from '../core/quick-presets';
import { initialState, reducer, selectInput, type AppState } from './store';

describe('store', () => {
  test('état initial : 1 m, mode cadrage, A plein format 50 mm f/2,8, B Micro 4/3', () => {
    expect(initialState.dist).toBe(1);
    expect(initialState.mode).toBe('cadrage');
    expect(initialState.a.sensorId).toBe('ff');
    expect(initialState.a.fEq).toBe(50);
    expect(initialState.a.N).toBe(2.8);
    expect(initialState.b.sensorId).toBe('m43');
    expect(derive(selectInput(initialState)).distFactor).toBeCloseTo(2, 1);
  });

  test('focusAt fige le sujet à l\'ancienne distance', () => {
    const s = reducer(initialState, { type: 'focusAt', value: 8 });
    expect(s.dist).toBe(8);
    expect(s.subjectDist).toBe(initialState.dist);
  });

  test('focusAt conserve un sujet déjà figé', () => {
    const s1 = reducer(initialState, { type: 'focusAt', value: 8 });
    const s2 = reducer(s1, { type: 'focusAt', value: 12 });
    expect(s2.dist).toBe(12);
    expect(s2.subjectDist).toBe(initialState.dist);
  });

  test('dist rattache le sujet', () => {
    const s1 = reducer(initialState, { type: 'focusAt', value: 8 });
    const s2 = reducer(s1, { type: 'dist', value: 5 });
    expect(s2.dist).toBe(5);
    expect(s2.subjectDist).toBeNull();
  });

  test('selectInput transmet le sujet (null : il suit la mise au point)', () => {
    expect(selectInput(initialState).subjectDist).toBe(initialState.dist);
    const s = reducer(initialState, { type: 'focusAt', value: 8 });
    expect(selectInput(s).subjectDist).toBe(1);
  });

  test('après focusAt à 8 m depuis 1 m en cadrage Micro 4/3, B est à 9 m', () => {
    const s = reducer(initialState, { type: 'focusAt', value: 8 });
    const d = derive(selectInput(s));
    expect(d.b.dist).toBeCloseTo(9, 1);
    expect(d.recoil).toBeCloseTo(1, 1);
  });

  test('swap échange A et B', () => {
    const s = reducer(initialState, { type: 'swap' });
    expect(s.a).toEqual(initialState.b);
    expect(s.b).toEqual(initialState.a);
  });

  test('col applique clampToGear', () => {
    const cam = CAMERAS.find(c => lensesForCamera(c).some(l => l.minFocal !== l.maxFocal));
    expect(cam).toBeDefined();
    const lens = lensesForCamera(cam!).find(l => l.minFocal !== l.maxFocal)!;
    const s1 = reducer(initialState, { type: 'col', col: 'a', patch: { cameraId: cam!.id, lensId: lens.id } });
    const s2 = reducer(s1, { type: 'col', col: 'a', patch: { fEq: 100000 } });
    // Focale ramenée à la plus longue de l'objectif, en équivalent plein format
    expect(s2.a.fEq).toBeCloseTo(lens.maxFocal * cropFactor(sensorOf(s2.a)), 9);
    expect(s2.b).toBe(initialState.b);
  });

  test('hyperfocal règle dist sur l\'hyperfocale de la colonne', () => {
    const s = reducer(initialState, { type: 'hyperfocal', col: 'a' });
    expect(s.dist).toBeCloseTo(derive(selectInput(initialState)).a.hyper, 9);
    expect(s.subjectDist).toBeNull();
  });

  test('hyperfocal de B en mode cadrage divise par distFactor', () => {
    const base: AppState = { ...initialState, mode: 'cadrage' };
    const d = derive(selectInput(base));
    expect(d.distFactor).not.toBe(1);
    const s = reducer(base, { type: 'hyperfocal', col: 'b' });
    expect(s.dist).toBeCloseTo(d.b.hyper / d.distFactor, 9);
  });

  test('chaque préréglage donne un état dérivable sans NaN', () => {
    expect(QUICK_PRESETS.map(p => p.id)).toEqual(['phone', 'apsc35', 'ff50', 'portrait', 'paysage', 'tele']);
    for (const p of QUICK_PRESETS) {
      const s = reducer(initialState, { type: 'preset', id: p.id });
      expect(s.a.cameraId).toBeNull();
      expect(s.a.lensId).toBeNull();
      expect(s.subjectDist).toBeNull();
      const d = derive(selectInput(s));
      for (const v of [s.dist, d.a.hyper, d.a.near, d.b.hyper, d.a.bgBlurMm, d.a.f]) expect(Number.isNaN(v)).toBe(false);
      expect(s.dist).toBeGreaterThanOrEqual(0.3);
    }
    expect(reducer(initialState, { type: 'preset', id: 'phone' }).a.fEq).toBe(24);
    const paysage = reducer(initialState, { type: 'preset', id: 'paysage' });
    expect(paysage.dist).toBeCloseTo(derive(selectInput(paysage)).a.hyper, 9);
  });

  test('préréglages exprimés en équivalent plein format, recopiés tels quels', () => {
    expect(QUICK_PRESETS.map(p => p.fEq)).toEqual([24, 35 * cropFactor(SENSORS.apsc), 50, 85, 24, 200]);
    for (const p of QUICK_PRESETS) {
      expect(reducer(initialState, { type: 'preset', id: p.id }).a.fEq, p.id).toBe(p.fEq);
    }
  });

  test('un préréglage inconnu laisse l\'état inchangé', () => {
    expect(reducer(initialState, { type: 'preset', id: 'nimporte' })).toBe(initialState);
  });

  test('focusAt et dist bornent la valeur à [0,3 m ; ∞]', () => {
    expect(reducer(initialState, { type: 'dist', value: 0.1 }).dist).toBe(0.3);
    expect(reducer(initialState, { type: 'dist', value: -5 }).dist).toBe(0.3);
    expect(reducer(initialState, { type: 'dist', value: NaN }).dist).toBe(0.3);
    expect(reducer(initialState, { type: 'dist', value: Infinity }).dist).toBe(Infinity);
    expect(reducer(initialState, { type: 'focusAt', value: 0.1 }).dist).toBe(0.3);
    expect(reducer(initialState, { type: 'focusAt', value: 0.4 }).dist).toBe(0.4);
    expect(reducer(initialState, { type: 'focusAt', value: Infinity }).dist).toBe(Infinity);
  });

  test('mode et scene', () => {
    expect(reducer(initialState, { type: 'mode', value: 'libre' }).mode).toBe('libre');
    const s = reducer(initialState, { type: 'scene', decor: 'jour' });
    expect(s.decor).toBe('jour');
    expect(s.subject).toBe('buste');
  });
});

describe('store : viseur, zone nette, interversion', () => {
  test('état initial sans réglages d’exposition, viseur et zone éteints', () => {
    expect('expo' in initialState).toBe(false);
    expect(initialState.viewfinder).toBe(false);
    expect(initialState.zone).toBe(false);
  });

  test('swap échange seulement A et B', () => {
    const s = reducer(initialState, { type: 'swap' });
    expect(s.a).toBe(initialState.b);
    expect(s.b).toBe(initialState.a);
    expect({ ...s, a: initialState.a, b: initialState.b }).toEqual(initialState);
  });

  test('zone bascule', () => {
    const on = reducer(initialState, { type: 'zone', value: true });
    expect(on.zone).toBe(true);
    expect(reducer(on, { type: 'zone', value: false }).zone).toBe(false);
  });

  test('viewfinder bascule', () => {
    const on = reducer(initialState, { type: 'viewfinder', value: true });
    expect(on.viewfinder).toBe(true);
    expect(reducer(on, { type: 'viewfinder', value: false }).viewfinder).toBe(false);
  });
});
