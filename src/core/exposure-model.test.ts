import { describe, expect, test } from 'vitest';
import { DEFAULT_SHUTTER, SHUTTER_MAX, SHUTTER_MIN, deriveExposure } from './exposure-model';
import { AUTO_ISO_MAX, AUTO_ISO_MIN, cameraEV } from './exposure';

const nuit = { decorEv: 4, decorKelvin: 3000, NA: 2.8, NB: 2.8 };

describe('deriveExposure', () => {
  test('nuit IL 4, A et B à f/2,8 : A à 1/125 s, ISO ≈ 6 130, B identique, écarts 0', () => {
    const d = deriveExposure(nuit);
    expect(d.a.shutter).toBe(DEFAULT_SHUTTER);
    expect(d.a.iso).toBeCloseTo(100 * 2 ** (cameraEV(2.8, 1 / 125, 100) - 4), 6);
    expect(d.b.shutter).toBe(d.a.shutter);
    expect(d.b.iso).toBe(d.a.iso);
    expect(Math.abs(d.a.gap)).toBeLessThan(1e-9);
    expect(Math.abs(d.b.gap)).toBeLessThan(1e-9);
  });

  test('B à f/1,4 face à A f/2,8 : mêmes vitesse et ISO, B reçoit +2 IL', () => {
    const d = deriveExposure({ ...nuit, NB: 1.4 });
    expect(d.b.shutter).toBe(d.a.shutter);
    expect(d.b.iso).toBe(d.a.iso);
    expect(d.b.gap).toBeCloseTo(2, 9);
  });

  test('B à f/4,2 face à A f/2,8, jour IL 11 : B reçoit ≈ −1,17 IL', () => {
    const d = deriveExposure({ decorEv: 11, decorKelvin: 5200, NA: 2.8, NB: 4.2 });
    expect(d.b.gap).toBeCloseTo(-2 * Math.log2(4.2 / 2.8), 9);
  });

  test('interversion de A et B : l’écart de B change de signe, A garde toujours un écart nul', () => {
    const direct = deriveExposure({ decorEv: 11, decorKelvin: 5200, NA: 2.8, NB: 4.2 });
    const inverse = deriveExposure({ decorEv: 11, decorKelvin: 5200, NA: 4.2, NB: 2.8 });
    expect(inverse.b.gap).toBeCloseTo(-direct.b.gap, 9);
    expect(Math.abs(inverse.a.gap)).toBeLessThan(1e-9);
  });

  test('nuit IL 4 à f/16 : ISO bute à 25 600, la vitesse prend le relais, écart de A 0', () => {
    const d = deriveExposure({ ...nuit, NA: 16, NB: 16 });
    expect(d.a.iso).toBe(AUTO_ISO_MAX);
    expect(d.a.shutter).toBeGreaterThan(DEFAULT_SHUTTER);
    expect(d.a.gap).toBeCloseTo(0, 9);
  });

  test('jour IL 11 à f/2,8 : 1/125 s exigerait un ISO < 100, la vitesse s’accélère, écart de A 0', () => {
    const d = deriveExposure({ decorEv: 11, decorKelvin: 5200, NA: 2.8, NB: 2.8 });
    expect(d.a.iso).toBe(AUTO_ISO_MIN);
    expect(d.a.shutter).toBeLessThan(DEFAULT_SHUTTER);
    expect(d.a.gap).toBeCloseTo(0, 9);
  });

  test('teinte : décor à 5 200 K → [1, 1, 1] ; décor à 3 000 K → rouge > 1, bleu < 1', () => {
    const neutre = deriveExposure({ ...nuit, decorKelvin: 5200 }).tint;
    for (const c of neutre) expect(c).toBeCloseTo(1, 6);
    const [r, , b] = deriveExposure(nuit).tint;
    expect(r).toBeGreaterThan(1);
    expect(b).toBeLessThan(1);
  });

  test('IL 0 et f/64 : aucune valeur NaN ni infinie', () => {
    const d = deriveExposure({ decorEv: 0, decorKelvin: 5200, NA: 64, NB: 64 });
    const valeurs = [...d.tint, d.a.shutter, d.a.iso, d.a.gap, d.b.shutter, d.b.iso, d.b.gap];
    for (const v of valeurs) expect(Number.isFinite(v)).toBe(true);
    expect(d.a.shutter).toBeLessThanOrEqual(SHUTTER_MAX);
    expect(d.a.shutter).toBeGreaterThanOrEqual(SHUTTER_MIN);
  });
});
