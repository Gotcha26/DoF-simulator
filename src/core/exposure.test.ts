import { describe, expect, test } from 'vitest';
import { autoWhiteBalance, cameraEV, colorCast, correctShutter, nearestIso, nearestShutter } from './exposure';

describe('exposure', () => {
  test('cameraEV : f/2,8 1/125 s 100 ISO ≈ 9,94', () => expect(cameraEV(2.8, 1 / 125, 100)).toBeCloseTo(9.94, 2));
  test("correctShutter rend cameraEV égal à l'EV de scène", () => {
    const t = correctShutter(11, 2.8, 100);
    expect(cameraEV(2.8, t, 100)).toBeCloseTo(11, 9);
  });
  test('colorCast : même K → [1,1,1] ; scène chaude sous balance jour → rouge > 1, bleu < 1', () => {
    expect(colorCast(5500, 5500).map((x) => Math.round(x * 1000) / 1000)).toEqual([1, 1, 1]);
    const [r, , b] = colorCast(3000, 5500);
    expect(r).toBeGreaterThan(1);
    expect(b).toBeLessThan(1);
  });
  test("autoWhiteBalance : corrige 75 % de l'écart à 5 200 K", () =>
    expect(autoWhiteBalance(3000)).toBeCloseTo(5200 + (3000 - 5200) * 0.75, 9));
  test('nearestIso(700) = 800', () => expect(nearestIso(700)).toBe(800));
  test('nearestIso borne à 100 – 25 600', () => {
    expect(nearestIso(50)).toBe(100);
    expect(nearestIso(40000)).toBe(25600);
  });
  test('nearestShutter : cran du tiers de stop le plus proche, null hors plage', () => {
    expect(nearestShutter(1 / 261)).toBeCloseTo(Math.pow(2, -8), 9);
    expect(nearestShutter(1 / 8000)).toBeNull();
    expect(nearestShutter(30)).toBeNull();
  });
});
