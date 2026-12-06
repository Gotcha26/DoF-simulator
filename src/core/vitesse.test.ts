// Port des tests numériques de simulateur-nettete/test/vitesse-calc.test.js.
// Les tests de textes (phrase de lecture, étiquettes) sont dans src/i18n/fr/sentences.test.ts.
import { describe, expect, test } from 'vitest';
import { FOCALS, ROADS, SENSOR, SHUTTERS, derive, verdict } from './vitesse';

const near = (a: number, b: number, tol: number): void => {
  expect(Math.abs(a - b), `attendu ${b}, obtenu ${a}`).toBeLessThanOrEqual(tol);
};

describe('volet Vitesse : calculs', () => {
  test('échelles : focales 24-400, temps de pose 1/4000 → 1 s par tiers', () => {
    expect(FOCALS[0]).toBe(24);
    expect(FOCALS[FOCALS.length - 1]).toBe(400);
    near(SHUTTERS[0].t, 1 / 4000, 1e-4);
    expect(SHUTTERS[0].label).toBe('1/4000'); // 2^-12 = 1/4096, étiquette nominale
    near(SHUTTERS[SHUTTERS.length - 1].t, 1, 1e-9);
    expect(SHUTTERS[SHUTTERS.length - 1].label).toBe('1"');
    expect(SHUTTERS.some((s) => s.label === '1/125')).toBe(true);
    expect(SHUTTERS.some((s) => s.label === '1/500')).toBe(true);
  });

  test('défaut 50 mm, 1/500 s, 50 km/h : flous en 1/d', () => {
    const d = derive({ f: 50, t: 1 / 500, vKmh: 50 });
    expect(d.motos.map((m) => m.d)).toEqual([5, 15, 50]);
    near(d.motos[0].blurMm, 0.2778, 1e-3);
    near(d.motos[2].blurMm, 0.02778, 1e-4);
    near(d.motos[0].blurMm / d.motos[2].blurMm, 10, 1e-9);
    near(d.motos[0].blurPct, 0.2778 / 36, 1e-4);
    expect(d.motos[0].verdict).toBe('slight'); // « légèrement filée »
    expect(d.motos[2].verdict).toBe('sharp'); // « nette »
  });

  test('verdict : seuils c et 10·c', () => {
    expect(verdict(0.029)).toBe('sharp');
    expect(verdict(0.03)).toBe('slight');
    expect(verdict(0.299)).toBe('slight');
    expect(verdict(0.3)).toBe('streak');
  });

  test('distance parcourue identique, angle en 1/d', () => {
    const d = derive({ f: 50, t: 1 / 500, vKmh: 50 });
    for (const m of d.motos) near(m.travelM, 50 / 3.6 / 500, 1e-9);
    near(d.motos[0].angleDeg, Math.atan(d.motos[0].travelM / 5) * 180 / Math.PI, 1e-9);
    expect(d.motos[0].angleDeg > 2.9 * d.motos[1].angleDeg).toBe(true);
  });

  test('temps de traversée du cadre : 2·d·tan(fov/2) / v', () => {
    const d = derive({ f: 50, t: 1 / 500, vKmh: 50 });
    const fovH = 2 * Math.atan(18 / 50);
    near(d.motos[0].crossSec, 2 * 5 * Math.tan(fovH / 2) / (50 / 3.6), 1e-9);
  });

  test("mise au point à l'hyperfocale f/8", () => {
    const d = derive({ f: 50, t: 1 / 500, vKmh: 50 });
    near(d.focus, 50 * 50 / (8 * 0.03) / 1000 + 0.05, 1e-9);
  });

  test('freezeShutter : premier tiers de stop qui ramène la moto proche sous c', () => {
    const d = derive({ f: 24, t: 1 / 125, vKmh: 30 }); // flou proche = 24·8,33·0,008/5 = 0,32 mm
    expect(d.freeze.exact).toBe(true);
    const blurAt = (t: number): number => 24 * (30 / 3.6) * t / 5;
    expect(d.freeze.t).not.toBeNull();
    expect(blurAt(d.freeze.t!) < 0.03).toBe(true);
    const idx = SHUTTERS.findIndex((s) => s.t === d.freeze.t);
    expect(idx > 0 && blurAt(SHUTTERS[idx + 1].t) >= 0.03, "c'est bien le premier (le plus long) qui passe").toBe(true);
  });

  test('freezeShutter hors plage : aucun temps de pose ne suffit', () => {
    const d = derive({ f: 400, t: 1 / 500, vKmh: 130 }); // 400·36·(1/4000)/5 = 0,72 mm > c même à 1/4000
    expect(d.freeze.exact).toBe(false);
    expect(d.freeze.t).toBeNull();
  });

  test('flou au-delà de 100 % de la largeur', () => {
    expect(derive({ f: 400, t: 1, vKmh: 130 }).motos[0].blurPct > 1).toBe(true);
  });

  test('traînée plus large que le capteur', () => {
    expect(derive({ f: 400, t: 1, vKmh: 130 }).motos[0].blurMm > SENSOR.w).toBe(true);
  });

  test('« dix fois plus loin » : rapport des routes extrêmes fixé à 10', () => {
    expect(ROADS[2] / ROADS[0]).toBe(10);
  });

  test("décalages à l'alignement : fraction du demi-champ de chaque route, motos dans le cadre à toute focale", () => {
    for (const f of FOCALS) {
      const d = derive({ f, t: 1 / 500, vKmh: 50 });
      const half = d.motos.map((m) => m.d * Math.tan(d.fov.h / 2 * Math.PI / 180));
      expect(d.offsets.length).toBe(3);
      near(d.offsets[0], -0.5 * half[0], 1e-9);
      expect(d.offsets[1]).toBe(0);
      near(d.offsets[2], 0.5 * half[2], 1e-9);
      d.offsets.forEach((o, i) => expect(Math.abs(o) < half[i], `f = ${f}, route ${i}`).toBe(true));
    }
  });
});
