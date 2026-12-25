import { describe, expect, test } from 'vitest';
import { cameraZ } from '../rig';
import { FACADE_HALF_WIDTH, GALERIE, GROUND, PARC } from './layout';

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

test('étendue du décor : 14 mm plein format à 40 m du sujet', () => {
  const camZ = cameraZ(40), tan = 18 / 14;
  expect(GROUND.zNear).toBeGreaterThan(camZ);
  expect(FACADE_HALF_WIDTH).toBeGreaterThan((camZ + 3) * tan);
  expect(GROUND.halfWidth).toBeGreaterThan(FACADE_HALF_WIDTH);
});
