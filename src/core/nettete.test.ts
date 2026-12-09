// Port des tests de simulateur-nettete/test/nettete-calc.test.js : ceux qui vérifient des nombres,
// des curseurs et des modes. Les assertions sur les textes sont dans i18n/fr/sentences.test.ts.
import { describe, expect, test } from 'vitest';
import { EQ_FOCALS, SENSORS } from './sensors';
import type { ColumnSel } from './gear';
import {
  AP_STOPS, DIST_STEPS, derive, distToSlider, inSharpZone, nearestFocalIndex, nearestStopIndex, sliderToDist,
  type NetteteInput,
} from './nettete';

const sel = (id: string, fEq: number, N: number): ColumnSel => ({ sensor: SENSORS[id], fEq, N });

const base = (): NetteteInput => ({
  a: sel('ff', 50, 1.8),
  b: sel('m43', 50, 1.8),
  dist: 3,
  mode: 'equiv',
});

const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

describe('netteté', () => {
  test("mode cadrage : mêmes réglages qu'A, B recule de k et a une profondeur de champ k fois plus longue", () => {
    const r = derive({ ...base(), mode: 'cadrage' });
    const k = 2; // plein format → Micro 4/3
    near(r.b.f, r.a.f, 1e-9); near(r.b.N, r.a.N, 1e-9);
    near(r.distFactor, k, 0.01); near(r.b.dist, 3 * k, 0.03); near(r.a.dist, 3, 1e-9);
    near(r.b.extent / r.a.extent, k, 0.05);
  });

  test('mode cadrage : même boîtier des deux côtés = mêmes distances', () => {
    const r = derive({ ...base(), b: sel('ff', 50, 1.8), mode: 'cadrage' });
    expect(r.distFactor).toBe(1);
    expect(r.b.dist).toBe(r.a.dist);
  });

  describe('recul réel de B (mode cadrage)', () => {
    const cadrage = (extra: Partial<NetteteInput> = {}): NetteteInput =>
      ({ ...base(), a: sel('ff', 50, 2.8), dist: 1, mode: 'cadrage', ...extra });

    test('sujet qui suit la mise au point : recul = (k − 1) × dist, comme avant', () => {
      const r = derive(cadrage());
      near(r.recoil, 1, 0.02); near(r.b.dist, 2, 0.03);
      near(r.b.dist, r.a.dist * r.distFactor, 1e-9);
    });

    test('mise au point à 8 m, sujet à 1 m : B à 8 + 1 = 9 m, pas 16 m', () => {
      const r = derive(cadrage({ dist: 8, subjectDist: 1 }));
      near(r.recoil, 1, 0.02); near(r.b.dist, 9, 0.03);
    });

    test('mise au point à l’infini : B à l’infini, sans NaN', () => {
      const r = derive(cadrage({ dist: Infinity, subjectDist: 1 }));
      expect(r.b.dist).toBe(Infinity);
      expect(Number.isNaN(r.b.near)).toBe(false);
      expect(Number.isNaN(r.recoil)).toBe(false);
    });

    test('sujet à l’infini : pas de recul', () => {
      const r = derive(cadrage({ dist: 8, subjectDist: Infinity }));
      expect(r.recoil).toBe(0);
      expect(r.b.dist).toBe(8);
    });

    test('k < 1, sujet loin et mise au point proche : B plafonné à 0,3 m, zone finie et positive', () => {
      const r = derive({ ...base(), a: sel('m43', 50, 2.8), b: sel('ff', 50, 2.8), mode: 'cadrage', dist: 3, subjectDist: 10 });
      expect(r.recoil).toBeLessThan(0);
      expect(r.b.dist).toBeGreaterThanOrEqual(0.3);
      for (const v of [r.b.near, r.b.far, r.b.hyper]) { expect(Number.isNaN(v)).toBe(false); expect(v).toBeGreaterThan(0); }
      expect(Number.isFinite(r.b.near)).toBe(true);
    });

    test('modes équivalent et libre : aucun recul, B à la distance d’A', () => {
      for (const mode of ['equiv', 'libre'] as const) {
        const r = derive({ ...base(), mode, dist: 8, subjectDist: 1 });
        expect(r.recoil).toBe(0);
        expect(r.b.dist).toBe(8);
      }
    });
  });

  test('distToSlider / sliderToDist : log de 0,4 à 30 m puis ∞', () => {
    near(sliderToDist(0), 0.4, 1e-9);
    near(sliderToDist(DIST_STEPS - 1), 30, 1e-9);
    expect(sliderToDist(DIST_STEPS)).toBe(Infinity);
    expect(distToSlider(Infinity)).toBe(DIST_STEPS);
    near(sliderToDist(distToSlider(3)), 3, 1e-9);
  });

  test('curseur de distance : crans ronds, pas croissant (10 cm, 20 cm, 50 cm, 1 m, 2 m, 5 m)', () => {
    const d = Array.from({ length: DIST_STEPS }, (_, i) => sliderToDist(i));
    for (const m of [0.4, 0.5, 0.9, 1, 1.2, 2, 2.5, 5, 6, 10, 12, 20, 25, 30]) expect(d, `cran ${m} m`).toContain(m);
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThan(d[i - 1]);
    near(sliderToDist(distToSlider(1.5)), 1.4, 0.21); // une distance hors cran (hyperfocale) est ramenée au cran voisin
  });

  test('AP_STOPS par tiers de stop, de f/1 à f/64', () => {
    near(AP_STOPS[0], 1, 1e-9);
    near(AP_STOPS[AP_STOPS.length - 1], 64, 1e-9);
    near(AP_STOPS[nearestStopIndex(5.6)], 5.657, 1e-3);
  });

  test('nearestFocalIndex : palier le plus proche en équivalent plein format', () => {
    expect(EQ_FOCALS[nearestFocalIndex(50)]).toBe(50);
    expect(EQ_FOCALS[nearestFocalIndex(52)]).toBe(50);
    expect(EQ_FOCALS[nearestFocalIndex(1000)]).toBe(600);
  });

  test('défaut : B (µ4/3) reproduit A (plein format 50 f/1,8) : 25 mm f/0,9', () => {
    const r = derive(base());
    near(r.a.hyper, 48.201, 1e-2); // c = diag/1500 = 0,0288, pas 0,030
    near(r.a.near, 2.827, 1e-2); near(r.a.far, 3.196, 1e-2);
    near(r.b.f, 25.0, 0.05); near(r.b.fEq, 50, 0.1);
    near(r.b.N, 0.9, 0.01); near(r.b.NEq, 1.8, 0.01);
    near(r.target.f, 25.0, 0.05); near(r.target.N, 0.9, 0.01);
    expect(r.a.ratio).toBe('3:2');
    expect(r.b.ratio).toBe('4:3');
    expect(r.a.sensor.cocDisplay).toBe(0.030);
    expect(r.b.sensor.cocDisplay).toBe(0.015);
  });

  test('mode équivalent : mêmes limites de netteté à 1 % près', () => {
    const s = base(); s.a.N = 5.6;
    const r = derive(s);
    near(r.b.N, 2.8, 0.01);
    near(r.b.near, r.a.near, r.a.near * 0.01);
    near(r.b.far, r.a.far, r.a.far * 0.01);
  });

  test('ouverture sous f/1 : signalée (belowF1), non bornée', () => {
    const r = derive(base()); // B cible f/0,9
    expect(r.b.belowF1).toBe(true);
    expect(r.a.belowF1).toBe(false);
  });

  test("pas d'avertissement quand l'ouverture est réalisable", () => {
    const s = base(); s.a.N = 5.6;
    const r = derive(s);
    expect(r.b.belowF1).toBe(false);
    expect(r.a.belowF1).toBe(false);
  });

  test('même boîtier des deux côtés : mêmes réglages, mêmes résultats', () => {
    const s = base(); s.b = sel('ff', 50, 1.8);
    const r = derive(s);
    near(r.b.f, r.a.f, 1e-9); near(r.b.N, r.a.N, 1e-9);
    near(r.b.near, r.a.near, 1e-9); near(r.b.far, r.a.far, 1e-9);
  });

  test('mode libre : B suit ses propres curseurs (focale équivalente + ouverture)', () => {
    const s = base(); s.mode = 'libre'; s.b.fEq = 100; s.b.N = 4;
    const r = derive(s);
    near(r.b.fEq, 100, 1e-6); near(r.b.N, 4, 1e-9);
    near(r.target.f, 25, 0.05); // la cible d'équivalence ne dépend pas du mode
  });

  test('même focale réelle : PdC plus courte sur le petit capteur, plus longue sur le moyen format', () => {
    const s = base(); s.mode = 'focal';
    s.b = sel('apsc', 50, 5.6); s.a.N = 5.6;
    const r = derive(s);
    near(r.b.f, 50, 1e-9);
    expect(r.b.far - r.b.near).toBeLessThan(r.a.far - r.a.near);

    const m = base(); m.mode = 'focal';
    m.a = sel('ff', 63, 2.8);
    m.b = sel('mf', 63, 2.8);
    const rm = derive(m);
    near(rm.b.f, rm.a.f, 1e-9);
    expect(rm.b.extent, `${rm.b.extent} > ${rm.a.extent}`).toBeGreaterThan(rm.a.extent);
  });

  test("mêmes réglages qu'A : focale réelle et ouverture identiques, rendu différent", () => {
    const s = base(); s.mode = 'focal'; s.a.N = 2.8; s.b.N = 8; // l'ouverture propre à B est ignorée
    const r = derive(s);
    near(r.b.f, 50, 1e-9); near(r.b.N, 2.8, 1e-9);
    near(r.b.fEq, 100, 0.1); near(r.b.NEq, 5.6, 0.01);
    expect(r.b.extent, 'le petit capteur, à mêmes réglages, a une zone nette plus courte').toBeLessThan(r.a.extent);
  });

  test('distToSlider borné aux graduations finies', () => {
    expect(distToSlider(44)).toBe(DIST_STEPS - 1);
    expect(distToSlider(0.1)).toBe(0);
  });

  test('distance ∞ : near = H, far = ∞, pas de NaN', () => {
    const s = base(); s.dist = Infinity;
    const r = derive(s);
    near(r.a.near, r.a.hyper, 1e-9);
    expect(r.a.far).toBe(Infinity);
    expect(r.a.bgBlurPct).toBe(0);
    expect(Number.isNaN(r.a.bgBlurPct) || Number.isNaN(r.b.bgBlurPct)).toBe(false);
  });

  // Objectif fictif 18-55 mm à f/3,5 constant (limites portées par ColumnSel)
  const zoom1855 = { focalRange: { min: 18, max: 55 }, minApertureAt: () => 3.5 };

  test('objectif de B dépassé en mode équivalent : signalé, sans bridage', () => {
    // A plein format 50 mm f/1,8 → B APS-C devrait être à 33 mm f/1,2 : sous f/3,5
    const s: NetteteInput = { ...base(), b: { ...sel('apsc', 50, 1.8), ...zoom1855 } };
    const r = derive(s);
    expect(r.b.outOfLens).toBe(true);
    near(r.b.N, r.target.N, 1e-9); // les chiffres restent ceux de l'équivalence
    expect(r.a.outOfLens).toBe(false);
  });

  test('sans objectif, jamais hors de portée', () => {
    const r = derive({ ...base(), b: sel('apsc', 50, 1.8) });
    expect(r.b.outOfLens).toBe(false);
    expect(r.a.outOfLens).toBe(false);
  });

  test("hors de portée : focale hors plage, et A seulement si son propre objectif est dépassé", () => {
    // B en mode focale : 50 mm réels, dans la plage, mais f/1,8 < f/3,5
    const focal = derive({ ...base(), mode: 'focal', b: { ...sel('apsc', 50, 1.8), ...zoom1855 } });
    expect(focal.b.outOfLens).toBe(true);
    // B libre à 85 mm éq. APS-C = 56,7 mm réels : au-delà de 55 mm
    const libre = derive({ ...base(), mode: 'libre', b: { ...sel('apsc', 85, 5.6), ...zoom1855 } });
    expect(libre.b.outOfLens).toBe(true);
    const ok = derive({ ...base(), mode: 'libre', b: { ...sel('apsc', 50, 5.6), ...zoom1855 } });
    expect(ok.b.outOfLens).toBe(false);
    // A (libre) avec un objectif dont il sort
    const a = derive({ ...base(), a: { ...sel('ff', 50, 1.8), ...zoom1855 } });
    expect(a.a.outOfLens).toBe(true);
  });

  test('objectif à ouverture fixe : toute ouverture différente est hors de portée, même plus fermée', () => {
    // Drone fictif : focale fixe 24 mm éq., ouverture fixe f/2,8
    const fixe = { focalRange: { min: 24, max: 24 }, minApertureAt: () => 2.8, fixedAperture: 2.8 };
    const ok = derive({ ...base(), mode: 'libre', b: { ...sel('ff', 24, 2.8), ...fixe } });
    expect(ok.b.outOfLens).toBe(false);
    const ferme = derive({ ...base(), mode: 'libre', b: { ...sel('ff', 24, 8), ...fixe } });
    expect(ferme.b.outOfLens).toBe(true);
  });

  test('diffraction : pastille au-delà de la limite du capteur', () => {
    const s = base(); s.mode = 'libre'; s.b.N = 16; // µ4/3 limite ≈ f/4,5
    const r = derive(s);
    expect(r.b.diffraction).toBe(true);
    expect(r.a.diffraction).toBe(false); // plein format f/1,8
  });

  test('inSharpZone : vrai dans [near, far], faux hors, ∞ admis quand far = ∞, NaN faux', () => {
    const c = derive({ ...base(), mode: 'libre' }).a;
    expect(Number.isFinite(c.far)).toBe(true);
    expect(inSharpZone(c, c.dist)).toBe(true);
    expect(inSharpZone(c, c.near)).toBe(true);
    expect(inSharpZone(c, c.far)).toBe(true);
    expect(inSharpZone(c, c.near * 0.9)).toBe(false);
    expect(inSharpZone(c, c.far * 1.1)).toBe(false);
    expect(inSharpZone(c, Infinity)).toBe(false);
    const h = derive({ ...base(), mode: 'libre', a: sel('ff', 24, 8), dist: Infinity }).a;
    expect(h.far).toBe(Infinity);
    expect(inSharpZone(h, Infinity)).toBe(true);
    expect(inSharpZone(h, h.hyper)).toBe(true);
    expect(inSharpZone(c, NaN)).toBe(false);
  });
});
