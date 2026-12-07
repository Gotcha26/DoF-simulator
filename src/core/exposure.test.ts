import { describe, expect, test } from 'vitest';
import {
  autoIso,
  cameraEV,
  colorCast,
  correctShutter,
  isFlickerSafe,
  nearestIso,
  nearestShutter,
  pickNd,
  shutter180,
  videoShutters,
  whiteBalanceKelvin,
} from './exposure';

describe('exposure', () => {
  test('cameraEV : f/2,8 1/125 s 100 ISO ≈ 9,94', () => expect(cameraEV(2.8, 1 / 125, 100)).toBeCloseTo(9.94, 2));
  test("correctShutter rend cameraEV égal à l'EV de scène", () => {
    const t = correctShutter(11, 2.8, 100);
    expect(cameraEV(2.8, t, 100)).toBeCloseTo(11, 9);
  });
  test('nearestShutter(1/100) = 1/125', () => expect(nearestShutter(1 / 100)).toBe(1 / 125));
  test('colorCast : même K → [1,1,1] ; scène chaude sous balance jour → rouge > 1, bleu < 1', () => {
    expect(colorCast(5500, 5500).map((x) => Math.round(x * 1000) / 1000)).toEqual([1, 1, 1]);
    const [r, , b] = colorCast(3000, 5500);
    expect(r).toBeGreaterThan(1);
    expect(b).toBeLessThan(1);
  });
  test("whiteBalanceKelvin : auto corrige 75 % de l'écart", () =>
    expect(whiteBalanceKelvin('auto', 3000, 5500)).toBeCloseTo(5200 + (3000 - 5200) * 0.75, 9));
  test('whiteBalanceKelvin : modes fixes et manuel', () => {
    expect(whiteBalanceKelvin('daylight', 3000, 4321)).toBe(5500);
    expect(whiteBalanceKelvin('cloudy', 3000, 4321)).toBe(6500);
    expect(whiteBalanceKelvin('tungsten', 3000, 4321)).toBe(3200);
    expect(whiteBalanceKelvin('kelvin', 3000, 4321)).toBe(4321);
  });
  test('vidéo : shutter180(PAL, 25) = 1/50 ; videoShutters(NTSC, 60) ne contient rien de plus lent que 1/60', () => {
    expect(shutter180('PAL', 25)).toBe(1 / 50);
    expect(Math.max(...videoShutters('NTSC', 60))).toBeLessThanOrEqual(1 / 60 + 1e-9);
    expect(videoShutters('NTSC', 60)[0]).toBe(1 / 60);
  });
  test('isFlickerSafe : 1/50 sous 50 Hz vrai, 1/60 sous 50 Hz faux', () => {
    expect(isFlickerSafe(1 / 50, 50)).toBe(true);
    expect(isFlickerSafe(1 / 60, 50)).toBe(false);
  });
  test('autoIso : nuit EV 4 à f/16 1/125 s sature à 25 600 (atLimit) ; à f/2,8 ≈ 6 100 sans borne', () => {
    expect(autoIso(4, 16, 1 / 125)).toMatchObject({ iso: 25600, atLimit: true });
    expect(autoIso(4, 2.8, 1 / 125).iso).toBeCloseTo(100 * Math.pow(2, cameraEV(2.8, 1 / 125, 100) - 4), 6);
    expect(autoIso(4, 2.8, 1 / 125).atLimit).toBe(false);
  });
  test('pickNd(3) = ND8 ; pickNd(0.1) = none ; pickNd(20) = ND64000', () => {
    expect(pickNd(3).id).toBe('ND8');
    expect(pickNd(0.1).id).toBe('none');
    expect(pickNd(20).id).toBe('ND64000');
  });
  test('nearestIso(700) = 800', () => expect(nearestIso(700)).toBe(800));
});
