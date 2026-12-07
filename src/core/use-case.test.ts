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

  test('deux colonnes équivalentes (plein format 85 mm f/2,8, APS-C équivalent) : même étiquette', () => {
    const apsc = SENSORS.apsc;
    const unit = { sensor: apsc, fEq: 85, N: 1 };
    const crop = derive({ a: unit, b: unit, dist: 2.5, mode: 'libre' }).a.crop;
    const sel = { sensor: apsc, fEq: 85, N: 2.8 / crop };
    const b = derive({ a: sel, b: sel, dist: 2.5, mode: 'libre' }).a;
    expect(crop).toBeGreaterThan(1);
    expect(b.N).toBeLessThan(2.8); // l'ouverture réelle diffère
    expect(b.NEq).toBeCloseTo(2.8, 6);
    expect(useCaseOf(b)).toBe('portrait');
    expect(useCaseOf(col(85, 2.8, 2.5))).toBe(useCaseOf(b));
  });

  test('bornes inclusives : distance 0,5 / 1 / 5 m', () => {
    expect(useCaseOf(col(85, 2.8, 0.5))).not.toBe('macro');
    expect(useCaseOf(col(85, 2.8, 0.49))).toBe('macro');
    expect(useCaseOf(col(85, 2.8, 1))).toBe('portrait');
    expect(useCaseOf(col(85, 2.8, 5))).toBe('portrait');
    expect(useCaseOf(col(85, 2.8, 5.1))).toBeNull();
    expect(useCaseOf(col(85, 2.8, 0.9))).toBeNull();
  });

  test('bornes inclusives : ouverture 2,8 / 8', () => {
    expect(useCaseOf(col(85, 2.8, 2.5))).toBe('portrait');
    expect(useCaseOf(col(85, 2.9, 2.5))).toBeNull();
    expect(useCaseOf(col(24, 8, Infinity))).toBe('paysage');
    expect(useCaseOf(col(24, 7.9, Infinity))).toBeNull();
    expect(useCaseOf(col(35, 8, 3))).toBe('rue'); // N = 8 inclus pour la rue aussi
  });

  test('bornes inclusives : focale équivalente 28 / 50 / 70 / 135 / 200', () => {
    expect(useCaseOf(col(28, 5.6, 3))).toBe('rue');
    expect(useCaseOf(col(27, 5.6, 3))).toBeNull();
    expect(useCaseOf(col(50, 5.6, 3))).toBe('rue');
    expect(useCaseOf(col(51, 5.6, 3))).toBeNull();
    expect(useCaseOf(col(70, 2.8, 2.5))).toBe('portrait');
    expect(useCaseOf(col(69, 2.8, 2.5))).toBeNull();
    expect(useCaseOf(col(135, 2.8, 2.5))).toBe('portrait');
    expect(useCaseOf(col(136, 2.8, 2.5))).toBeNull();
    expect(useCaseOf(col(200, 4, 10))).toBe('sport');
    expect(useCaseOf(col(199, 4, 10))).toBeNull();
  });

  test('hyperfocale supérieure à 5 m (35 mm f/8) : paysage seulement à partir de 5 m', () => {
    expect(col(35, 8, 5).hyper).toBeGreaterThan(5);
    expect(useCaseOf(col(35, 8, 4.9))).not.toBe('paysage');
    expect(useCaseOf(col(35, 8, 5))).toBe('paysage');
  });
});
