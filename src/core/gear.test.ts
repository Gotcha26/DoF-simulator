import { describe, expect, test } from 'vitest';
import { cropFactor } from './optics';
import { EQ_FOCALS, SENSORS } from './sensors';
import { clampToGear, focalRange, minAperture, resolveSel, sensorOf, type ColState } from './gear';
import { CAMERAS, lensesForCamera, maxApertureAt } from '../data/gear';

const base: ColState = {
  cameraId: null, lensId: null, sensorId: 'ff', custom: { w: 36, h: 24 }, fEq: 50, N: 2.8,
};
const free: ColState = { ...base };

describe('matériel : limites d\'objectif', () => {
  test('toute combinaison boîtier/objectif est ramenée dans les limites', () => {
    let n = 0;
    for (const cam of CAMERAS) for (const lens of lensesForCamera(cam)) {
      n++;
      // Focale bien au-delà de toute plage : la focale réelle vaut exactement maxFocal
      const col = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id, fEq: 5000, N: 0.5 });
      const f = col.fEq / cropFactor(sensorOf(col));
      expect(f, lens.id).toBeCloseTo(lens.maxFocal, 9);
      expect(col.N).toBeGreaterThanOrEqual(maxApertureAt(lens, f) - 1e-6);
      // Borne basse : une focale minuscule remonte exactement à minFocal
      const bas = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id, fEq: 0.01, N: 0.5 });
      expect(bas.fEq / cropFactor(sensorOf(bas)), lens.id).toBeCloseTo(lens.minFocal, 9);
    }
    expect(n).toBeGreaterThan(50);
  });

  test('une ouverture déjà permise reste strictement identique', () => {
    for (const cam of CAMERAS) for (const lens of lensesForCamera(cam)) {
      if (lens.fixedAperture) continue;
      const fEq = lens.minFocal * cropFactor(sensorOf(clampToGear({ ...base, cameraId: cam.id, lensId: lens.id })));
      const N = maxApertureAt(lens, lens.minFocal) + 1.3;
      const col = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id, fEq, N });
      expect(col.N, lens.id).toBe(N);
    }
  });

  test('id de capteur inconnu : repli sur le plein format', () => {
    expect(sensorOf({ ...base, sensorId: 'inexistant' })).toBe(SENSORS.ff);
  });

  test('sans boîtier, rien ne bouge', () => {
    expect(clampToGear(free)).toEqual(free);
  });

  test('un objectif à ouverture fixe impose son ouverture', () => {
    const cam = CAMERAS.find(c => c.id === 'dji-pocket3')!;
    const lens = lensesForCamera(cam).find(l => l.fixedAperture)!;
    const col = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id, N: 11 });
    expect(col.N).toBe(lens.apertureWide);
  });

  test('le capteur d\'un objectif (drones multi-caméras) prime sur celui du boîtier', () => {
    const cam = CAMERAS.find(c => c.id === 'dji-mavic4pro')!;
    const lens = lensesForCamera(cam).find(l => l.sensor === '1/1.3-inch')!;
    const col = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id });
    expect(col.sensorId).toBe('s1_3');
    const wide = lensesForCamera(cam).find(l => l.sensor === 'Micro Four Thirds')!;
    expect(clampToGear({ ...base, cameraId: cam.id, lensId: wide.id }).sensorId).toBe('m43');
  });

  test('un objectif inconnu du boîtier choisi est remis à null', () => {
    const cam = CAMERAS.find(c => c.id === 'sony-a7iv')!;
    const col = clampToGear({ ...base, cameraId: cam.id, lensId: 'inexistant' });
    expect(col.lensId).toBeNull();
    expect(col.sensorId).toBe('ff');
  });

  test('focalRange et minAperture', () => {
    expect(focalRange(free)).toBeNull();
    expect(minAperture(free, 50)).toBe(1);
    const cam = CAMERAS.find(c => c.id === 'sony-a7iv')!;
    const lens = lensesForCamera(cam)[0];
    const col = { ...base, cameraId: cam.id, lensId: lens.id };
    expect(focalRange(col)).toEqual({ min: lens.minFocal, max: lens.maxFocal });
    expect(minAperture(col, lens.minFocal)).toBe(maxApertureAt(lens, lens.minFocal));
  });

  test('fEq et N déjà dans les limites restent strictement identiques (capteur recadré)', () => {
    const cam = CAMERAS.find(c => c.id === 'sony-a6700')!;
    const lens = lensesForCamera(cam).find(l => !l.fixedAperture && l.maxFocal > l.minFocal * 2)!;
    const crop = cropFactor(SENSORS.apsc);
    const dansLaPlage = EQ_FOCALS.filter(e => e / crop >= lens.minFocal && e / crop <= lens.maxFocal);
    expect(dansLaPlage.length).toBeGreaterThan(2);
    for (const fEq of dansLaPlage) {
      const col = clampToGear({ ...base, cameraId: cam.id, lensId: lens.id, fEq, N: 22 });
      expect(col.fEq).toBe(fEq);
      expect(col.N).toBe(22);
    }
  });

  test('sensorOf et resolveSel', () => {
    expect(sensorOf(free)).toBe(SENSORS.ff);
    const custom = { ...base, sensorId: 'custom', custom: { w: 20, h: 10 } };
    expect(sensorOf(custom)).toMatchObject({ id: 'custom', w: 20, h: 10 });
    expect(resolveSel(free)).toEqual({ sensor: SENSORS.ff, fEq: 50, N: 2.8 });
  });
});
