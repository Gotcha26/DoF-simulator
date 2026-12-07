import { describe, expect, test } from 'vitest';
import { FF, blurMm, fieldOfView } from '../core/optics';
import { BASE_EXPOSURE, DEFAULT_LOOK, DELTA_CLAMP, MAX_BLUR, lookParams, radiusFrac, sceneParams } from './params';

describe('apparence du rendu', () => {
  const blanc: [number, number, number] = [1, 1, 1];

  test('écart nul : exposition de base, teinte neutre', () => {
    expect(lookParams(0, blanc).exposure).toBe(BASE_EXPOSURE);
    expect(DEFAULT_LOOK).toEqual({ exposure: BASE_EXPOSURE, tint: [1, 1, 1] });
  });

  test('+1 IL double l\'exposition', () => {
    expect(lookParams(1, blanc).exposure).toBeCloseTo(2 * BASE_EXPOSURE, 9);
  });

  test('écart borné à ± DELTA_CLAMP', () => {
    expect(DELTA_CLAMP).toBe(5);
    expect(lookParams(9, blanc).exposure).toBe(lookParams(5, blanc).exposure);
    expect(lookParams(-9, blanc).exposure).toBe(lookParams(-5, blanc).exposure);
  });

  test('teinte recopiée', () => {
    expect(lookParams(0, [1.2, 1, 0.8]).tint).toEqual([1.2, 1, 0.8]);
  });
});

describe('paramètres du flou', () => {
  test.each([
    [1.2, 35, 1.4],
    [5, 50, 5.6],
    [20, 85, 1.8],
    [Infinity, 24, 8],
    // mise au point plus proche que f + 1 mm : la garde s ≥ f + 1 mm doit suivre celle de blurMm
    [0.01, 50, 2],
  ])('accord avec optics.blurMm (s=%s)', (s, f, N) => {
    const p = sceneParams(FF, f, N, s);
    for (const d of [0.5, 2, 20, Infinity]) {
      expect(radiusFrac(p, d)).toBeCloseTo(blurMm(d, s, f, N) / FF.h / 2, 9);
    }
  });

  test("aucun NaN à l'infini", () => {
    const p = sceneParams(FF, 50, 2, Infinity);
    for (const v of Object.values(p)) {
      if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
    }
    expect(p.invFocus).toBe(0);
    expect(Number.isFinite(radiusFrac(p, Infinity))).toBe(true);
  });

  test('fovDeg = angle vertical de fieldOfView', () => {
    expect(sceneParams(FF, 50, 2, 3).fovDeg).toBe(fieldOfView(50, FF).v);
  });

  test('capped quand le flou du fond dépasse MAX_BLUR', () => {
    expect(MAX_BLUR).toBe(0.08);
    expect(sceneParams(FF, 200, 2.8, 2).capped).toBe(true);
    expect(sceneParams(FF, 24, 8, 2).capped).toBe(false);
  });

  test('capped tient compte du lampadaire le plus proche (3 m), pas seulement du fond', () => {
    // MAP à l'infini : fond net, mais le premier lampadaire est très flou au 200 mm f/2,8
    expect(sceneParams(FF, 200, 2.8, Infinity).capped).toBe(true);
    expect(sceneParams(FF, 24, 8, 2).capped).toBe(false);
  });
});
