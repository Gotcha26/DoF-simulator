import { describe, expect, test } from 'vitest';
import { cameraZ } from '../rig';
import { FACADE_HALF_WIDTH, GALERIE, GROUND, PARC, SKY_RADIUS } from './layout';
import { CAMERAS, lensesForCamera } from '../../data/gear';
import { GEAR_SENSOR, SENSORS } from '../../core/sensors';

describe.each([['galerie', GALERIE], ['parc', PARC]])('repères : %s', (_id, marks) => {
  test('rien devant ni à côté du sujet', () => {
    for (const m of marks) expect(m.z).toBeLessThanOrEqual(-3);
  });

  test('axe dégagé sur 1,2 m de chaque côté', () => {
    for (const m of marks) expect(Math.abs(m.x) - m.radius).toBeGreaterThanOrEqual(1.2);
  });

  test('par paires, de −3 à environ −75', () => {
    const zs = [...new Set(marks.map((m) => m.z))].sort((a, b) => b - a);
    for (const z of zs) {
      expect(marks.filter((m) => m.z === z).map((m) => Math.sign(m.x)).sort((a, b) => a - b)).toEqual([-1, 1]);
    }
    expect(zs[0]).toBe(-3);
    expect(zs.at(-1)).toBeGreaterThanOrEqual(-80);
    expect(zs.at(-1)).toBeLessThanOrEqual(-70);
  });
});

// Demi-champ horizontal le plus large du catalogue (caméras 360 comprises)
const widest = Math.max(
  ...CAMERAS.flatMap((cam) =>
    lensesForCamera(cam).map((l) => SENSORS[GEAR_SENSOR[l.sensor ?? cam.sensor]].w / 2 / l.minFocal),
  ),
);

test('étendue du décor : objectif le plus large du catalogue à 40 m du sujet', () => {
  const camZ = cameraZ(40), tan = widest;
  expect(tan).toBeGreaterThan(18 / 10);
  expect(GROUND.zNear).toBeGreaterThan(camZ);
  expect(FACADE_HALF_WIDTH).toBeGreaterThan((camZ + 3) * tan);
  expect(GROUND.halfWidth).toBeGreaterThan(FACADE_HALF_WIDTH);
  // le ciel, centré sur l'appareil, contient tout le sol
  expect(SKY_RADIUS).toBeGreaterThan(Math.hypot(GROUND.halfWidth, camZ - GROUND.zFar));
});
