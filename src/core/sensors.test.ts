import { describe, expect, test } from 'vitest';
import { cocFor } from './optics';
import { EQ_FOCALS, GEAR_SENSOR, SENSOR_ORDER, SENSORS, customSensor, ratio } from './sensors';
import { CAMERAS, LENSES_BY_MOUNT } from '../data/gear';
import { strings } from '../i18n/fr/strings';

// Accès typé, sans transtypage du dictionnaire : une clé absente renvoie undefined
const str = (k: string): string | undefined =>
  k in strings ? strings[k as keyof typeof strings] : undefined;

describe('capteurs', () => {
  test('onze capteurs, du plus petit au plus grand', () => {
    expect(SENSOR_ORDER).toEqual([
      's1_2', 'phone', 's1_5', 's1_3', 'oneInch', 's1_1', 'm43', 'apscCanon', 'apsc', 'ff', 'mf',
    ]);
    expect(Object.keys(SENSORS).sort()).toEqual([...SENSOR_ORDER].sort());
    const diag = SENSOR_ORDER.map(id => Math.hypot(SENSORS[id].w, SENSORS[id].h));
    for (let i = 1; i < diag.length; i++) expect(diag[i]).toBeGreaterThanOrEqual(diag[i - 1]);
  });

  test('dimensions réelles des capteurs', () => {
    expect([SENSORS.phone.w, SENSORS.phone.h]).toEqual([7.6, 5.7]);
    expect([SENSORS.oneInch.w, SENSORS.oneInch.h]).toEqual([13.2, 8.8]);
    expect([SENSORS.m43.w, SENSORS.m43.h]).toEqual([17.3, 13]);
    expect([SENSORS.apscCanon.w, SENSORS.apscCanon.h]).toEqual([22.3, 14.9]);
    expect([SENSORS.apsc.w, SENSORS.apsc.h]).toEqual([23.5, 15.6]);
    expect([SENSORS.ff.w, SENSORS.ff.h]).toEqual([36, 24]);
    expect([SENSORS.mf.w, SENSORS.mf.h]).toEqual([43.8, 32.9]);
    expect([SENSORS.s1_1.w, SENSORS.s1_1.h]).toEqual([13.6, 10.2]);
    expect([SENSORS.s1_3.w, SENSORS.s1_3.h]).toEqual([9.6, 7.2]);
    expect([SENSORS.s1_5.w, SENSORS.s1_5.h]).toEqual([8.53, 6.4]);
    expect([SENSORS.s1_2.w, SENSORS.s1_2.h]).toEqual([6.4, 4.8]);
  });

  test('cercle de confusion affiché = valeur de la fiche 09, à moins de 7 % du calcul', () => {
    expect(SENSORS.ff.cocDisplay).toBe(0.030);
    expect(SENSORS.apsc.cocDisplay).toBe(0.020);
    expect(SENSORS.m43.cocDisplay).toBe(0.015);
    expect(SENSORS.phone.cocDisplay).toBe(0.006);
    for (const s of Object.values(SENSORS)) {
      const exact = cocFor(s);
      expect(Math.abs(s.cocDisplay - exact) / exact, `${s.id} : ${s.cocDisplay} vs ${exact}`).toBeLessThan(0.07);
    }
  });

  test('chaque capteur a une désignation pour les phrases (`phrase`), avec article', () => {
    for (const id of [...SENSOR_ORDER, 'custom']) {
      const phrase = str(`sensor.${id}.phrase`);
      expect(typeof phrase, id).toBe('string');
      expect(phrase!.length, id).toBeGreaterThan(0);
      expect(phrase, id).toMatch(/^(le |l')/);
    }
    expect(str('sensor.apsc.phrase')).toBe('l\'APS-C Sony / Nikon / Fuji');
    expect(str('sensor.m43.phrase')).toBe('le Micro 4/3');
    expect(str('sensor.custom.label')).toBe('Capteur personnalisé');
    expect(str('sensor.custom.phrase')).toBe('le capteur personnalisé');
  });

  test('chaque capteur (et le personnalisé) a ses clés `label` et `phrase` dans les chaînes', () => {
    // Garde de sentences.ts, qui compose `sensor.<id>.phrase` dynamiquement
    for (const id of [...Object.keys(SENSORS), 'custom']) {
      for (const suffix of ['label', 'phrase']) {
        const key = `sensor.${id}.${suffix}`;
        expect(key in strings, key).toBe(true);
        expect(str(key), key).not.toBe('');
      }
    }
  });

  test('ratio 3:2 ou 4:3', () => {
    expect(ratio(SENSORS.ff)).toBe('3:2');
    expect(ratio(SENSORS.apsc)).toBe('3:2');
    expect(ratio(SENSORS.oneInch)).toBe('3:2');
    expect(ratio(SENSORS.m43)).toBe('4:3');
    expect(ratio(SENSORS.phone)).toBe('4:3');
    expect(ratio(SENSORS.mf)).toBe('4:3');
  });

  test('paliers de focale : équivalents plein format croissants, 50 mm présent', () => {
    expect(EQ_FOCALS).toContain(50);
    for (let i = 1; i < EQ_FOCALS.length; i++) expect(EQ_FOCALS[i]).toBeGreaterThan(EQ_FOCALS[i - 1]);
  });

  test('libellés de capteur sans marque', () => {
    const marques = /canon|sony|nikon|fuji|lumix|olympus|om system|hasselblad|iphone|pixel|samsung/i;
    for (const id of SENSOR_ORDER) {
      const label = (str(`sensor.${id}.label`) ?? '').replace(/APS-C Canon|Sony \/ Nikon \/ Fuji/, '');
      expect(marques.test(label), label).toBe(false);
    }
  });

  test('capteur personnalisé : dimensions bornées dans [1, 100] mm', () => {
    const a = customSensor(0, -3);
    expect([a.w, a.h]).toEqual([1, 1]);
    const b = customSensor(NaN, 5);
    expect([b.w, b.h]).toEqual([1, 5]);
    // +∞ est « au-delà du maximum » : borné à 100 ; −∞ et NaN ne disent rien : 1
    const c = customSensor(500, Infinity);
    expect(c.w).toBe(100);
    expect(c.h).toBe(100);
    const d = customSensor(-Infinity, 24);
    expect([d.w, d.h]).toEqual([1, 24]);
    expect(customSensor(36, 24).id).toBe('custom');
    expect(customSensor(36, 24).cocDisplay).toBe(0.029);
  });

  test('chaque capteur de GEAR_SENSOR existe dans SENSORS', () => {
    for (const id of Object.values(GEAR_SENSOR)) expect(SENSORS[id], id).toBeDefined();
  });

  test('chaque capteur de CAMERAS et des objectifs fixes est connu de GEAR_SENSOR', () => {
    for (const cam of CAMERAS) expect(GEAR_SENSOR[cam.sensor], cam.id).toBeDefined();
    for (const lenses of Object.values(LENSES_BY_MOUNT)) {
      for (const lens of lenses) if (lens.sensor) expect(GEAR_SENSOR[lens.sensor], lens.id).toBeDefined();
    }
  });
});
