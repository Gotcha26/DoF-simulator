import { describe, expect, it } from 'vitest';
import type { Column } from '../../core/nettete';
import { distAt, infX, shiftFor, xOf, xOfIn, zoneSpan, zoneSpanIn } from './geometry';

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

  it('xOfIn : ramène la distance dans le repère d’A avant écrêtage', () => {
    const k = 1.53;
    for (const d of [3, 30]) expect(xOfIn(k * d, 1000, k)).toBeCloseTo(xOf(d, 1000) + shiftFor(k, 1000), 6);
    expect(xOfIn(Infinity, 1000, k)).toBeCloseTo(infX(1000) + shiftFor(k, 1000), 6);
    // k·d > 100 m (137,7 m) : pas d'écrêtage prématuré dans le repère de B
    expect(xOfIn(90 * k, 1000, k)).toBeCloseTo(xOf(90, 1000) + shiftFor(k, 1000), 6);
    expect(xOfIn(5, 1000, NaN)).toBeCloseTo(xOf(5, 1000), 6);
  });

  it('zoneSpanIn : zone ouverte de B jusqu’au bord ∞ décalé', () => {
    const k = 1.53;
    const z = zoneSpanIn(col(2, Infinity), 1000, k);
    expect(z.open).toBe(true);
    expect(z.x2).toBeCloseTo(infX(1000) + shiftFor(k, 1000), 6);
    expect(z.x1).toBeCloseTo(xOf(2 / k, 1000) + shiftFor(k, 1000), 6);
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
