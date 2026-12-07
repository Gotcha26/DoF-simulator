import { describe, expect, test } from 'vitest';
import { SUBJECT_Z, cameraZ } from './rig';

describe('sujet fixe, appareil qui se déplace', () => {
  test('le sujet est posé en z = −1 m', () => {
    expect(SUBJECT_Z).toBe(-1);
  });

  test('à 1 m, l’appareil reste à l’origine (image par défaut inchangée)', () => {
    expect(cameraZ(1)).toBe(0);
  });

  test('l’appareil recule ou avance le long de l’allée, le sujet reste en place', () => {
    expect(cameraZ(4.6)).toBeCloseTo(3.6, 10);
    expect(cameraZ(0.4)).toBeCloseTo(-0.6, 10);
    expect(cameraZ(40)).toBe(39);
  });
});
