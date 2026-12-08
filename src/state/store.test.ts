import { describe, expect, test } from 'vitest';
import { sensorOf } from '../core/gear';
import { derive } from '../core/nettete';
import { cropFactor } from '../core/optics';
import { SENSORS } from '../core/sensors';
import { CAMERAS, lensesForCamera } from '../data/gear';
import { QUICK_PRESETS } from '../core/quick-presets';
import { DEFAULT_SETTINGS, type ExposureSettings } from '../core/exposure-model';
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

describe('store : exposition et viseur', () => {
  test('état initial : expo = réglages par défaut, viseur éteint', () => {
    expect(initialState.expo).toEqual(DEFAULT_SETTINGS);
    expect(initialState.viewfinder).toBe(false);
    expect(initialState.zone).toBe(false);
  });

  test('expo conserve la vitesse manuelle, l\'ISO reste auto', () => {
    const s = reducer(initialState, { type: 'expo', patch: { shutter: 1 / 500 } });
    expect(s.expo.shutter).toBe(1 / 500);
    expect(s.expo.iso).toBe('auto');
  });

  test('exposeCorrectly remet vitesse et ISO en auto', () => {
    const manuel = reducer(initialState, { type: 'expo', patch: { shutter: 1 / 500, iso: 800 } });
    const s = reducer(manuel, { type: 'exposeCorrectly' });
    expect(s.expo.shutter).toBe('auto');
    expect(s.expo.iso).toBe('auto');
  });

  test('B en priorité à l’ouverture par défaut : vitesse « auto », ISO « comme A »', () => {
    expect(initialState.expo.shutterB).toBe('auto');
    expect(initialState.expo.isoB).toBe('asA');
  });

  test('vitesse et ISO de B bornés ; une valeur non finie revient au réglage par défaut', () => {
    const expo = (patch: Partial<ExposureSettings>) => reducer(initialState, { type: 'expo', patch }).expo;
    expect(expo({ shutterB: 1e-6 }).shutterB).toBe(1 / 8000);
    expect(expo({ shutterB: 100 }).shutterB).toBe(30);
    expect(expo({ shutterB: 1 / 250 }).shutterB).toBe(1 / 250);
    expect(expo({ shutterB: Number.NaN }).shutterB).toBe('auto');
    expect(expo({ isoB: 10 }).isoB).toBe(50);
    expect(expo({ isoB: 1e6 }).isoB).toBe(51200);
    expect(expo({ isoB: 1600 }).isoB).toBe(1600);
    expect(expo({ isoB: Number.NaN }).isoB).toBe('asA');
  });

  test('Exposer correctement et intervertir A et B remettent B en « auto » / « comme A »', () => {
    const manuel = reducer(initialState, { type: 'expo', patch: { shutterB: 1 / 125, isoB: 400 } });
    for (const action of [{ type: 'exposeCorrectly' }, { type: 'swap' }] as const) {
      const s = reducer(manuel, action);
      expect(s.expo.shutterB).toBe('auto');
      expect(s.expo.isoB).toBe('asA');
    }
    expect(reducer(manuel, { type: 'swap' }).a).toBe(manuel.b);
  });

  test('scene avec décor remet sceneEv et kelvin à null', () => {
    const s1 = reducer(initialState, { type: 'expo', patch: { sceneEv: 7, kelvin: 4000 } });
    expect(s1.expo.sceneEv).toBe(7);
    expect(s1.expo.kelvin).toBe(4000);
    const s2 = reducer(s1, { type: 'scene', decor: 'jour' });
    expect(s2.expo.sceneEv).toBeNull();
    expect(s2.expo.kelvin).toBeNull();
  });

  test('scene avec sujet seul ne touche pas à expo', () => {
    const s1 = reducer(initialState, { type: 'expo', patch: { sceneEv: 7, kelvin: 4000 } });
    const s2 = reducer(s1, { type: 'scene', subject: 'tete' });
    expect(s2.expo).toEqual(s1.expo);
  });

  test('expo borne sceneEv, kelvin et wbK', () => {
    expect(reducer(initialState, { type: 'expo', patch: { sceneEv: 40 } }).expo.sceneEv).toBe(16);
    expect(reducer(initialState, { type: 'expo', patch: { sceneEv: -3 } }).expo.sceneEv).toBe(0);
    expect(reducer(initialState, { type: 'expo', patch: { kelvin: 99999 } }).expo.kelvin).toBe(10000);
    expect(reducer(initialState, { type: 'expo', patch: { kelvin: 100 } }).expo.kelvin).toBe(2500);
    expect(reducer(initialState, { type: 'expo', patch: { wbK: 99999 } }).expo.wbK).toBe(10000);
    expect(reducer(initialState, { type: 'expo', patch: { wbK: 100 } }).expo.wbK).toBe(2500);
    expect(reducer(initialState, { type: 'expo', patch: { sceneEv: null, kelvin: null } }).expo.sceneEv).toBeNull();
  });

  test('expo : un nombre non fini est ramené à la borne basse', () => {
    expect(reducer(initialState, { type: 'expo', patch: { wbK: NaN } }).expo.wbK).toBe(2500);
    expect(reducer(initialState, { type: 'expo', patch: { sceneEv: NaN } }).expo.sceneEv).toBe(0);
  });

  test('changer de système ramène fps au premier du nouveau système', () => {
    const s = reducer(initialState, { type: 'expo', patch: { system: 'NTSC' } });
    expect(s.expo.fps).toBe(24);
    const ok = reducer(initialState, { type: 'expo', patch: { system: 'NTSC', fps: 60 } });
    expect(ok.expo.fps).toBe(60);
    expect(reducer(initialState, { type: 'expo', patch: { fps: 33 } }).expo.fps).toBe(25);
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
