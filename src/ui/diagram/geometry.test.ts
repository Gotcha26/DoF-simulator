import { describe, expect, it } from 'vitest';
import type { Column } from '../../core/nettete';
import { distAt, infX, recoilFor, shiftFor, xFromB, xOf, zoneSpan, zoneSpanFromB } from './geometry';

const col = (near: number, far: number): Column => ({ near, far }) as Column;

describe('geometry', () => {
  it('distAt inverse xOf', () => {
    for (const d of [0.3, 1, 7, 100]) expect(distAt(xOf(d, 1000), 1000)).toBeCloseTo(d, 6);
  });

  it('xOf est strictement croissante', () => {
    const ds = [0.3, 0.5, 1, 2, 5, 10, 50, 100];
    const xs = ds.map((d) => xOf(d, 1000));
    for (let i = 1; i < xs.length; i++) expect(xs[i]).toBeGreaterThan(xs[i - 1]);
  });

  it('l\'infini est fini et au-delà de 100 m', () => {
    expect(Number.isFinite(xOf(Infinity, 1000))).toBe(true);
    expect(xOf(Infinity, 1000)).toBeGreaterThan(xOf(100, 1000));
    expect(xOf(Infinity, 1000)).toBeCloseTo(940, 6);
    expect(xOf(250, 1000)).toBeCloseTo(940, 6);
  });

  it('distAt dans la zone infinie vaut Infinity', () => {
    expect(distAt(1000, 1000)).toBe(Infinity);
    expect(distAt(940, 1000)).toBe(Infinity);
  });

  it('les distances sous 0,3 m se plaquent au bord gauche', () => {
    expect(xOf(0.1, 1000)).toBe(0);
    expect(distAt(-50, 1000)).toBeCloseTo(0.3, 9);
  });

  it('shiftFor : nul pour k = 1, NaN ou ≤ 0 ; négatif pour k < 1 ; même rapport que xOf', () => {
    expect(shiftFor(1, 1000)).toBe(0);
    expect(shiftFor(NaN, 1000)).toBe(0);
    expect(shiftFor(0, 1000)).toBe(0);
    expect(shiftFor(-2, 1000)).toBe(0);
    expect(shiftFor(0.5, 1000)).toBeLessThan(0);
    expect(shiftFor(1.5, 1000)).toBeCloseTo(xOf(3, 1000) - xOf(2, 1000), 6);
  });

  it('recoilFor : (k − 1) × d ; 0 si d non fini, k non fini ou k ≤ 0', () => {
    expect(recoilFor(2, 1)).toBe(1);
    expect(recoilFor(1, 3)).toBe(0);
    expect(recoilFor(2, Infinity)).toBe(0);
    expect(recoilFor(0.5, 2)).toBe(-1);
    expect(recoilFor(NaN, 2)).toBe(0);
    expect(recoilFor(0, 2)).toBe(0);
    expect(recoilFor(Infinity, 2)).toBe(0);
  });

  it('xFromB : une distance de B se lit sur l’axe d’A, recul déduit', () => {
    const w = 1000;
    expect(xFromB(62, 1, w)).toBeCloseTo(xOf(61, w), 9);
    expect(xFromB(1.94, 1, w)).toBeCloseTo(xOf(0.94, w), 9);
    expect(xFromB(Infinity, 1, w)).toBe(infX(w));
    expect(xFromB(1, 1, w)).toBe(0); // 0 m depuis A : sous 0,3 m
    expect(xFromB(NaN, 1, w)).toBe(0);
  });

  it('zoneSpanFromB : limites de B décalées du recul, zone ouverte jusqu’au bord ∞', () => {
    const w = 1000;
    const z = zoneSpanFromB(col(1.94, 2.06), 1, w);
    expect(z.open).toBe(false);
    expect(z.x1).toBeCloseTo(xOf(0.94, w), 9);
    expect(z.x2).toBeCloseTo(xOf(1.06, w), 9);
    const o = zoneSpanFromB(col(2, Infinity), 1, w);
    expect(o.open).toBe(true);
    expect(o.x2).toBe(infX(w));
    expect(zoneSpanFromB(col(NaN, NaN), 1, w).open).toBe(true);
  });

  it('zoneSpan : zone ouverte sans NaN', () => {
    const z = zoneSpan(col(2, Infinity), 1000);
    expect(z.open).toBe(true);
    expect(Number.isNaN(z.x1) || Number.isNaN(z.x2)).toBe(false);
    expect(z.x2).toBeCloseTo(940, 6);
    expect(z.x2).toBeGreaterThan(z.x1);
  });

  it('zoneSpan : zone fermée et entrées NaN gardées', () => {
    const z = zoneSpan(col(2, 5), 1000);
    expect(z.open).toBe(false);
    expect(z.x2).toBeGreaterThan(z.x1);
    const n = zoneSpan(col(NaN, NaN), 1000);
    expect(Number.isNaN(n.x1) || Number.isNaN(n.x2)).toBe(false);
    expect(n.open).toBe(true);
  });
});
