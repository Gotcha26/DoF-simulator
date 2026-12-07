// Étiquettes de cas d'usage : des réglages plein format, via derive(), tombent dans la bonne case de la table.
import { describe, expect, test } from 'vitest';
import { SENSORS } from './sensors';
import { derive, type Column } from './nettete';
import { useCaseOf } from './use-case';

const col = (fEq: number, N: number, dist: number): Column => {
  const s = { sensor: SENSORS.ff, fEq, N };
  return derive({ a: s, b: s, dist, mode: 'libre' }).a;
};

describe('useCaseOf', () => {
  test('85 mm f/1,8 à 2,5 m : portrait', () => {
    expect(useCaseOf(col(85, 1.8, 2.5))).toBe('portrait');
  });

  test("24 mm f/8 à l'hyperfocale : paysage", () => {
    const h = col(24, 8, 3).hyper;
    expect(useCaseOf(col(24, 8, h))).toBe('paysage');
  });

  test('24 mm f/8 à l\'infini : paysage', () => {
    expect(useCaseOf(col(24, 8, Infinity))).toBe('paysage');
  });

  test('200 mm f/2,8 à 10 m : sport', () => {
    expect(useCaseOf(col(200, 2.8, 10))).toBe('sport');
  });

  test('35 mm f/5,6 à 3 m : rue', () => {
    expect(useCaseOf(col(35, 5.6, 3))).toBe('rue');
  });

  test('50 mm f/1,8 à 2 m : aucune étiquette franche', () => {
    expect(useCaseOf(col(50, 1.8, 2))).toBeNull();
  });

  test('100 mm f/8 à 0,3 m : macro', () => {
    expect(useCaseOf(col(100, 8, 0.3))).toBe('macro');
  });
});
