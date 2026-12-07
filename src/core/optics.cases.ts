// Cas de référence figés, portés tels quels de simulateur-nettete/test/optics-cases.js.
// Valeurs et tolérances inchangées : ils vérifient que optics.ts reste identique à l'original.
import type { Sensor } from './optics';

type Optics = typeof import('./optics');

export interface OpticsCase {
  name: string;
  run: (O: Optics) => number;
  expect: number;
  tol: number; // tolérance absolue
}

const FF: Sensor = { w: 36, h: 24 };
const APSC: Sensor = { w: 23.5, h: 15.6 };
const M43: Sensor = { w: 17.3, h: 13 };
const ONE_INCH: Sensor = { w: 13.2, h: 8.8 };
const PHONE: Sensor = { w: 7.6, h: 5.7 };
const CANON: Sensor = { w: 22.3, h: 14.9 };
const MF: Sensor = { w: 43.8, h: 32.9 };
const PX = 960 / 36; // conversion de l'ancien blurPx du simulateur Tyrol

export const OPTICS_CASES: OpticsCase[] = [
  // --- identité avec l'ancien engine.js (COC 0,03) ---
  { name: 'Tyrol dof 5 m, 50 mm, f/5,6 : near', run: O => O.dof(5, 50, 5.6, 0.03).near, expect: 3.7519510145275543, tol: 1e-12 },
  { name: 'Tyrol dof 5 m, 50 mm, f/5,6 : far', run: O => O.dof(5, 50, 5.6, 0.03).far, expect: 7.492208103572285, tol: 1e-12 },
  { name: 'Tyrol dof 5 m, 50 mm, f/5,6 : hyper', run: O => O.dof(5, 50, 5.6, 0.03).hyper, expect: 14.930952380952382, tol: 1e-12 },
  { name: 'Tyrol dof 2 m, 50 mm, f/8 : near', run: O => O.dof(2, 50, 8, 0.03).near, expect: 1.684636118598383, tol: 1e-12 },
  { name: 'Tyrol dof 2 m, 50 mm, f/8 : far', run: O => O.dof(2, 50, 8, 0.03).far, expect: 2.4606299212598426, tol: 1e-12 },
  { name: 'Tyrol dof 85 m, 200 mm, f/4 : far', run: O => O.dof(85, 200, 4, 0.03).far, expect: 114.00214592274678, tol: 1e-12 },
  { name: 'Tyrol dof 1,2 m, 35 mm, f/1,4 : near', run: O => O.dof(1.2, 35, 1.4, 0.03).near, expect: 1.1539095554700807, tol: 1e-12 },
  { name: 'Tyrol dof 3000 m, 24 mm, f/8 : far = ∞', run: O => O.dof(3000, 24, 8, 0.03).far, expect: Infinity, tol: 0 },
  { name: 'Tyrol dof 20 m, 85 mm, f/1,8 : hyper', run: O => O.dof(20, 85, 1.8, 0.03).hyper, expect: 133.88129629629628, tol: 1e-12 },
  { name: 'Tyrol blurPx ∞, s 5 m, 50 mm, f/5,6', run: O => O.blurMm(1e6, 5, 50, 5.6) * PX, expect: 2.4049903799903802, tol: 1e-12 },
  { name: 'Tyrol blurPx 2 m, s 5 m, 50 mm, f/5,6', run: O => O.blurMm(2, 5, 50, 5.6) * PX, expect: 3.6075036075036073, tol: 1e-12 },
  { name: 'Tyrol blurPx 85 m, s 5 m, 200 mm, f/4', run: O => O.blurMm(85, 5, 200, 4) * PX, expect: 52.287581699346404, tol: 1e-12 },
  { name: 'Tyrol blurPx 0,5 m, s 1,2 m, 35 mm, f/1,4', run: O => O.blurMm(0.5, 1.2, 35, 1.4) * PX, expect: 28.040057224606578, tol: 1e-12 },
  { name: 'Tyrol blurPx 20 m, s 5 m, 85 mm, f/1,8', run: O => O.blurMm(20, 5, 85, 1.8) * PX, expect: 16.333220300666895, tol: 1e-12 },
  { name: 'blurMm garde s ≥ f+1 mm (s = 0)', run: O => O.blurMm(2, 0, 50, 5.6), expect: 50 * 50 * Math.abs(2000 - 51) / (5.6 * 2000 * 1), tol: 1e-9 },
  { name: 'blurMm MAP à l\'infini : limite f²/(N·d)', run: O => O.blurMm(2, Infinity, 50, 5.6), expect: 2500 / (5.6 * 2000), tol: 1e-12 },
  { name: 'blurMm MAP et plan tous deux à l\'infini : 0', run: O => O.blurMm(Infinity, Infinity, 50, 5.6), expect: 0, tol: 1e-12 },
  { name: 'blurMm à d = ∞ vaut backgroundBlurMm', run: O => O.blurMm(Infinity, 5, 50, 5.6) - O.backgroundBlurMm(5, 50, 5.6), expect: 0, tol: 1e-9 },

  // --- fiche 09 ---
  { name: 'fiche 09 : 24 mm f/8 plein format, H ≈ 2,42 m', run: O => O.hyperfocal(24, 8, 0.03), expect: 2.424, tol: 1e-9 },
  { name: 'fiche 09 : 24 mm f/8 MAP à H, net depuis 1,21 m', run: O => O.dof(2.424, 24, 8, 0.03).near, expect: 1.212, tol: 1e-9 },
  { name: 'fiche 09 : 24 mm f/8 APS-C (c 0,020), H ≈ 3,62 m', run: O => O.hyperfocal(24, 8, 0.02), expect: 3.624, tol: 1e-9 },
  { name: 'fiche 09 : c plein format = diag/1500 ≈ 0,0288', run: O => O.cocFor(FF), expect: 0.028844410203711916, tol: 1e-12 },
  { name: 'fiche 09 : c APS-C ≈ 0,0188', run: O => O.cocFor(APSC), expect: 0.018804373013861547, tol: 1e-12 },
  { name: 'fiche 09 : c µ4/3 ≈ 0,0144', run: O => O.cocFor(M43), expect: 0.0144266728280948, tol: 1e-12 },
  { name: 'fiche 09 : c téléphone 1/1,7″ ≈ 0,0063', run: O => O.cocFor(PHONE), expect: 0.006333333333333333, tol: 1e-12 },

  // --- facteurs de recadrage ---
  { name: 'crop plein format = 1', run: O => O.cropFactor(FF), expect: 1, tol: 1e-12 },
  { name: 'crop APS-C Sony ≈ 1,53', run: O => O.cropFactor(APSC), expect: 1.5339, tol: 1e-3 },
  { name: 'crop APS-C Canon ≈ 1,61', run: O => O.cropFactor(CANON), expect: 1.6132, tol: 1e-3 },
  { name: 'crop µ4/3 ≈ 2,00', run: O => O.cropFactor(M43), expect: 1.9994, tol: 1e-3 },
  { name: 'crop 1″ ≈ 2,73', run: O => O.cropFactor(ONE_INCH), expect: 2.7273, tol: 1e-3 },
  { name: 'crop 1/1,7″ ≈ 4,55', run: O => O.cropFactor(PHONE), expect: 4.5544, tol: 1e-3 },
  { name: 'crop 44×33 ≈ 0,79', run: O => O.cropFactor(MF), expect: 0.7898, tol: 1e-3 },

  // --- équivalence : même cadrage + même ouverture équivalente ⇒ même PdC ---
  ...[1.5339197950783838, 2, 2.7272727, 4.5543789].flatMap(k =>
    (['near', 'far', 'hyper'] as const).map(key => ({
      name: `équivalence k=${k.toFixed(2)} (${key})`,
      run: (O: Optics) => O.dof(3, 50 / k, 1.8 / k, 0.03 / k)[key] - O.dof(3, 50, 1.8, 0.03)[key],
      expect: 0,
      tol: 0.06, // équivalence approchée : le terme +f de l'hyperfocale n'est pas invariant
    })),
  ),
  { name: 'equivalent(25, 1.8, µ4/3).f ≈ 50', run: O => O.equivalent(25, 1.8, M43).f, expect: 49.98, tol: 0.05 },
  { name: 'equivalent(25, 1.8, µ4/3).N ≈ 3,6', run: O => O.equivalent(25, 1.8, M43).N, expect: 3.599, tol: 0.01 },
  { name: 'equivalent(63, 2.8, 44×33).f ≈ 49,8', run: O => O.equivalent(63, 2.8, MF).f, expect: 49.76, tol: 0.05 },

  // --- smartphone : pourquoi tout est net ---
  { name: 'téléphone 6 mm f/1,8 : H ≈ 3,16 m', run: O => O.hyperfocal(6, 1.8, 7.6 / 1200), expect: 3.163894736842105, tol: 1e-9 },
  { name: 'téléphone 6 mm f/1,8 MAP 2 m : net de 1,23 m', run: O => O.dof(2, 6, 1.8, 7.6 / 1200).near, expect: 1.225915861308052, tol: 1e-9 },
  { name: 'téléphone 6 mm f/1,8 MAP 2 m : à 5,43 m', run: O => O.dof(2, 6, 1.8, 7.6 / 1200).far, expect: 5.426426698019355, tol: 1e-9 },
  { name: 'téléphone portrait à 1 m : b∞ = 0,02 mm soit 0,353 % de 5,7 mm', run: O => O.backgroundBlurMm(1, 6, 1.8) / 5.7, expect: 0.00353, tol: 1e-5 },
  { name: 'compact 1″ 25,7 mm f/2,8 à 2 m : net de 1,84 m', run: O => O.dof(2, 25.7, 2.8, O.cocFor(ONE_INCH)).near, expect: 1.8373583088540393, tol: 1e-9 },

  // --- angle de champ ---
  { name: 'FoV 50 mm plein format, horizontal ≈ 39,6°', run: O => O.fieldOfView(50, FF).h, expect: 39.5978, tol: 1e-3 },
  { name: 'FoV 50 mm plein format, vertical ≈ 27,0°', run: O => O.fieldOfView(50, FF).v, expect: 26.9915, tol: 1e-3 },
  { name: 'FoV 50 mm plein format, diagonal ≈ 46,8°', run: O => O.fieldOfView(50, FF).d, expect: 46.7930, tol: 1e-3 },

  // --- diffraction ---
  { name: 'Airy f/8 ≈ 0,0107 mm', run: O => O.airyDiameter(8), expect: 2.44 * 0.00055 * 8, tol: 1e-12 },
  { name: 'limite diffraction plein format 24 Mpx ≈ f/8,9', run: O => O.diffractionLimitN(FF), expect: 8.94, tol: 0.05 },
  { name: 'limite diffraction µ4/3 24 Mpx ≈ f/4,6', run: O => O.diffractionLimitN(M43), expect: 4.56, tol: 0.05 },

  // --- flou de filé ---
  { name: 'filé 50 mm, 50 km/h, 1/500 s, 5 m ≈ 0,278 mm', run: O => O.motionBlurMm(50, 50, 1 / 500, 5), expect: 0.2777777777777778, tol: 1e-12 },
  { name: 'filé en 1/d : 50 m ⇒ 0,0278 mm', run: O => O.motionBlurMm(50, 50, 1 / 500, 50), expect: 0.027777777777777776, tol: 1e-12 },

  // --- bornes ---
  { name: 'dof à l\'infini : near = hyper', run: O => { const r = O.dof(Infinity, 50, 5.6, 0.03); return r.near - r.hyper; }, expect: 0, tol: 1e-9 },
  { name: 'dof à l\'infini : far = ∞', run: O => O.dof(Infinity, 50, 5.6, 0.03).far, expect: Infinity, tol: 0 },
  { name: 'dof exactement à H : far = ∞', run: O => O.dof(O.hyperfocal(50, 5.6, 0.03), 50, 5.6, 0.03).far, expect: Infinity, tol: 0 },
];
