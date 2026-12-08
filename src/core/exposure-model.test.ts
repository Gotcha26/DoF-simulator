import { describe, expect, test } from 'vitest';
import {
  DEFAULT_SETTINGS,
  DEFAULT_SHUTTER,
  EXPOSURE_TOL,
  deriveExposure,
  effectiveShutter,
  filterStops,
  judge,
  type ExposureDerived,
  type ExposureInput,
  type ExposureSettings,
} from './exposure-model';
import { cameraEV } from './exposure';

const base: ExposureInput = { settings: DEFAULT_SETTINGS, decorEv: 11, decorKelvin: 5200, NA: 2.8, NB: 4.2 };

describe('deriveExposure', () => {
  test('tout en auto : A exposé exactement (Δ = 0), B à f/4,2 reçoit ≈ 1,17 IL de moins (écart brut)', () => {
    // EV 9 : l'ISO auto (≈ 192) n'est pas borné, la vitesse reste à DEFAULT_SHUTTER
    // (à EV 11 et f/2,8, 1/125 s exigerait un ISO < 100 : la vitesse prend le relais)
    const d = deriveExposure({ ...base, decorEv: 9, settings: { ...DEFAULT_SETTINGS, shutterB: DEFAULT_SHUTTER } });
    expect(d.a.delta).toBeCloseTo(0, 9);
    expect(d.shutter).toBe(DEFAULT_SHUTTER);
    expect(d.b.delta).toBeCloseTo(-2 * Math.log2(4.2 / 2.8), 6);
    expect(d.b.rawDelta).toBeCloseTo(d.b.delta, 9);
    expect(d.b.verdict).toBe('under');
  });

  test('nuit EV 4 à f/16 : ISO sature à 25 600, la vitesse auto prend le relais, Δ(A) = 0', () => {
    const d = deriveExposure({ ...base, decorEv: 4, NA: 16, NB: 16 });
    expect(d.iso).toBe(25600);
    expect(d.shutter).toBeGreaterThan(DEFAULT_SHUTTER);
    expect(d.shutter).toBeLessThanOrEqual(30);
    expect(d.shutter).toBeCloseTo(1 / 16, 9);
    expect(d.a.delta).toBeCloseTo(0, 9);
  });

  test('vitesse manuelle 1/1000 s, ISO auto : ISO monte, Δ(A) = 0', () => {
    const d = deriveExposure({ ...base, settings: { ...DEFAULT_SETTINGS, shutter: 1 / 1000 } });
    expect(d.shutter).toBe(1 / 1000);
    expect(d.shutterAuto).toBe(false);
    expect(d.isoAuto).toBe(true);
    expect(d.iso).toBeGreaterThan(100);
    expect(d.iso).toBeCloseTo(100 * Math.pow(2, cameraEV(2.8, 1 / 1000, 100) - 11), 6);
    expect(d.a.delta).toBeCloseTo(0, 9);
  });

  test('vitesse et ISO manuels : Δ(A) = effEv − cameraEV, verdict selon EXPOSURE_TOL', () => {
    const settings = { ...DEFAULT_SETTINGS, shutter: 1 / 250, iso: 400 };
    const d = deriveExposure({ ...base, settings });
    expect(d.shutterAuto).toBe(false);
    expect(d.isoAuto).toBe(false);
    expect(d.a.delta).toBeCloseTo(11 - cameraEV(2.8, 1 / 250, 400), 9);
    expect(d.a.delta).toBeCloseTo(2.06, 2);
    expect(d.a.verdict).toBe('over');
    // ISO 100 à 1/1000 : nettement sous-exposé
    const sous = deriveExposure({ ...base, settings: { ...settings, shutter: 1 / 1000, iso: 100 } });
    expect(sous.a.delta).toBeCloseTo(-1.94, 2);
    expect(sous.a.verdict).toBe('under');
    // un filtre de 3 IL sur un réglage juste : sous-exposé
    const juste = { ...DEFAULT_SETTINGS, shutter: 1 / 125, iso: 100 };
    const reglé = deriveExposure({ ...base, decorEv: cameraEV(2.8, 1 / 125, 100), settings: juste });
    expect(reglé.a.verdict).toBe('ok');
    const filtré = deriveExposure({
      ...base,
      decorEv: cameraEV(2.8, 1 / 125, 100),
      settings: { ...juste, nd: 'ND8' },
    });
    expect(filtré.filterStops).toBe(3);
    expect(filtré.a.delta).toBeCloseTo(-3, 9);
    expect(filtré.a.verdict).toBe('under');
  });

  test('vidéo : vitesse auto = 180° (PAL 25 → 1/50)', () => {
    expect(deriveExposure({ ...base, settings: { ...DEFAULT_SETTINGS, mode: 'video' } }).shutter).toBe(1 / 50);
  });

  test('vidéo en plein jour EV 15 à f/2 : ISO borné à 100, surexposé, ND conseillé', () => {
    const d = deriveExposure({
      ...base,
      decorEv: 15,
      NA: 2,
      NB: 2,
      settings: { ...DEFAULT_SETTINGS, mode: 'video' },
    });
    expect(d.iso).toBe(100);
    expect(d.a.verdict).toBe('over');
    expect(d.a.delta).toBeCloseTo(15 - cameraEV(2, 1 / 50, 100), 9);
    expect(d.a.delta).toBeCloseTo(7.36, 1);
    // Δ ≈ 7,36 IL : pickNd retient le plus petit ND d'au moins Δ − 0,15 → ND256 (ND128 = 7 IL ne suffit pas)
    expect(d.ndSuggestion).toBe('ND256');
  });

  test('à EV 11 et f/2,8 en auto, 1/125 s exigerait un ISO < 100 : la vitesse auto s\'accélère, Δ(A) = 0', () => {
    const d = deriveExposure(base);
    expect(d.iso).toBe(100);
    expect(d.shutter).toBeCloseTo(2.8 * 2.8 / 2048, 9);
    expect(d.a.delta).toBeCloseTo(0, 9);
  });

  test('pas de ND conseillé en photo, ni en vidéo bien exposée', () => {
    expect(deriveExposure({ ...base, decorEv: 16, NA: 1.4, NB: 1.4 }).ndSuggestion).toBeNull();
    const v = deriveExposure({ ...base, decorEv: 8, settings: { ...DEFAULT_SETTINGS, mode: 'video' } });
    expect(v.a.delta).toBeCloseTo(0, 9);
    expect(v.ndSuggestion).toBeNull();
  });

  test('flickerSafe : null en photo ; vrai pour 1/50 PAL', () => {
    expect(deriveExposure(base).flickerSafe).toBeNull();
    const v = deriveExposure({ ...base, settings: { ...DEFAULT_SETTINGS, mode: 'video' } });
    expect(v.flickerSafe).toBe(true);
  });

  test('flickerSafe faux : 1/200 s en PAL ; vrai en NTSC 30 i/s (180° = 1/60)', () => {
    // 1/60 n'est pas un cran PAL : une vitesse manuelle y serait ramenée à 1/50 (sûr)
    const pal = deriveExposure({
      ...base,
      settings: { ...DEFAULT_SETTINGS, mode: 'video', shutter: 1 / 200 },
    });
    expect(pal.shutter).toBe(1 / 200);
    expect(pal.flickerSafe).toBe(false);
    const ntsc = deriveExposure({
      ...base,
      settings: { ...DEFAULT_SETTINGS, mode: 'video', system: 'NTSC', fps: 30 },
    });
    expect(ntsc.shutter).toBe(1 / 60);
    expect(ntsc.flickerSafe).toBe(true);
  });

  test('photo, ISO manuel 800 et vitesse auto, nuit EV 4 : la vitesse compense, Δ(A) = 0', () => {
    const d = deriveExposure({
      ...base,
      decorEv: 4,
      settings: { ...DEFAULT_SETTINGS, iso: 800 },
    });
    expect(d.shutterAuto).toBe(true);
    expect(d.isoAuto).toBe(false);
    expect(d.iso).toBe(800);
    expect(d.shutter).toBeGreaterThan(DEFAULT_SHUTTER);
    expect(d.a.delta).toBeCloseTo(0, 9);
  });

  test('photo, vitesse manuelle et ISO auto : l\'ISO compense (ISO ≠ 100 hors saturation), Δ(A) = 0', () => {
    const d = deriveExposure({
      ...base,
      decorEv: 9,
      settings: { ...DEFAULT_SETTINGS, shutter: 1 / 500 },
    });
    expect(d.shutter).toBe(1 / 500);
    expect(d.isoAuto).toBe(true);
    expect(d.a.delta).toBeCloseTo(0, 9);
  });

  test('vidéo : ISO manuel, la vitesse auto reste à 180° (1/50) et l\'écart n\'est pas compensé', () => {
    const d = deriveExposure({
      ...base,
      settings: { ...DEFAULT_SETTINGS, mode: 'video', iso: 100 },
    });
    expect(d.shutter).toBe(1 / 50);
    expect(d.iso).toBe(100);
    expect(d.a.delta).not.toBeCloseTo(0, 1);
  });

  test('sceneEv et kelvin décalés priment sur le décor ; tint = [1,1,1] à balance jour sur scène 5 500 K', () => {
    const d = deriveExposure({
      ...base,
      settings: { ...DEFAULT_SETTINGS, sceneEv: 8, kelvin: 5500, wb: 'daylight' },
    });
    expect(d.sceneEv).toBe(8);
    expect(d.sceneK).toBe(5500);
    expect(d.wbK).toBe(5500);
    d.tint.forEach((c) => expect(c).toBeCloseTo(1, 9));
    expect(d.a.delta).toBeCloseTo(0, 9);
    const sansDecalage = deriveExposure(base);
    expect(sansDecalage.sceneEv).toBe(11);
    expect(sansDecalage.sceneK).toBe(5200);
  });

  test('EV de scène à 0 et N à 64 : aucun NaN, aucun Infinity dans ExposureDerived', () => {
    const verifie = (d: ExposureDerived) => {
      const nombres: number[] = [
        d.sceneEv, d.sceneK, d.wbK, ...d.tint, d.shutter, d.iso, d.filterStops,
        d.a.delta, d.b.delta,
      ];
      nombres.forEach((n) => expect(Number.isFinite(n)).toBe(true));
    };
    verifie(deriveExposure({ ...base, decorEv: 0, NA: 64, NB: 64 }));
    verifie(deriveExposure({ ...base, decorEv: 0, NA: 64, NB: 64, settings: { ...DEFAULT_SETTINGS, mode: 'video' } }));
    verifie(deriveExposure({ ...base, decorEv: 16, NA: 1, NB: 1, settings: { ...DEFAULT_SETTINGS, nd: 'ND64000', cpl: true } }));
  });
});

describe('B en priorité à l’ouverture', () => {
  // nuit EV 4, tout en auto, A à f/2,8 : 1/125 s et ≈ 6100 ISO (non borné) ; B à f/1,4 : +2 IL bruts
  const nuit: ExposureInput = { ...base, decorEv: 4, NA: 2.8, NB: 1.4 };
  const avec = (over: Partial<ExposureSettings>, input: ExposureInput = nuit) =>
    deriveExposure({ ...input, settings: { ...DEFAULT_SETTINGS, ...over } });

  test('par défaut : ISO de B = ISO d’A, vitesse de B = vitesse d’A / 4, écart avec A 0', () => {
    expect(DEFAULT_SETTINGS.shutterB).toBe('auto');
    expect(DEFAULT_SETTINGS.isoB).toBe('asA');
    const d = deriveExposure(nuit);
    expect(d.b.iso).toBe(d.a.iso);
    expect(d.b.shutter).toBeCloseTo(d.a.shutter / 4, 12);
    expect(d.b.gap).toBeCloseTo(0, 9);
    expect(d.b.rawDelta).toBeCloseTo(2, 9);
    expect(d.b.verdict).toBe('ok');
  });

  test('mêmes réglages (NB = NA) : vitesse et ISO d’A, écart 0', () => {
    const d = deriveExposure({ ...nuit, NB: 2.8 });
    expect(d.b.shutter).toBeCloseTo(d.a.shutter, 12);
    expect(d.b.iso).toBe(d.a.iso);
    expect(d.b.gap).toBeCloseTo(0, 9);
  });

  test('vitesse de B fixée à 1/125 : écart +2 IL avec A, verdict over', () => {
    const d = avec({ shutterB: 1 / 125 });
    expect(d.b.shutter).toBe(1 / 125);
    expect(d.b.gap).toBeCloseTo(2, 9);
    expect(d.b.verdict).toBe('over');
  });

  test('ISO de B fixé à 1600, vitesse auto : la vitesse compense, écart 0', () => {
    const d = avec({ isoB: 1600 });
    expect(d.b.iso).toBe(1600);
    expect(d.b.gap).toBeCloseTo(0, 9);
  });

  test('butée 1/8000 s : écart restant affiché', () => {
    const d = deriveExposure({ ...base, decorEv: 16, NA: 16, NB: 1.4 });
    expect(d.a.delta).toBeCloseTo(0, 9);
    expect(d.b.shutter).toBe(1 / 8000);
    expect(d.b.gap).toBeCloseTo(16 - cameraEV(1.4, 1 / 8000, d.a.iso), 9);
    expect(d.b.gap).toBeGreaterThan(1);
    expect(d.b.verdict).toBe('over');
  });

  test('A mal exposé (vitesse et ISO manuels) : B rejoint l’écart d’A, gap 0', () => {
    const d = avec({ shutter: 1 / 250, iso: 400 });
    expect(d.a.delta).toBeLessThan(-4);
    expect(d.b.delta).toBeCloseTo(d.a.delta, 9);
    expect(d.b.gap).toBeCloseTo(0, 9);
  });

  test('vidéo : vitesse de B = vitesse d’A ; « Comme A » → l’ISO s’adapte (borné à 50) ; ISO manuel → écart', () => {
    const jour: ExposureInput = { ...base, decorEv: 11, NA: 2.8, NB: 1.4 };
    const d = avec({ mode: 'video', iso: 100 }, jour);
    expect(d.b.shutter).toBe(d.a.shutter);
    expect(d.b.iso).toBe(50);
    expect(d.b.gap).toBeCloseTo(1, 9);
    const manuel = avec({ mode: 'video', iso: 100, isoB: 400 }, jour);
    expect(manuel.b.iso).toBe(400);
    expect(manuel.b.gap).toBeCloseTo(4, 9);
  });

  test('A inchangé quels que soient les réglages de B ; écart affiché d’A = son écart', () => {
    const ref = deriveExposure(nuit).a;
    for (const over of [{ shutterB: 1 / 30 }, { isoB: 200 }, { shutterB: 1 / 1000, isoB: 51200 }]) {
      expect(avec(over).a).toEqual(ref);
    }
    expect(ref.gap).toBe(ref.delta);
  });
});

describe('filterStops', () => {
  test('filtres : ND8 + polarisant = 4,5 IL ; UV = 0', () => {
    expect(filterStops({ ...DEFAULT_SETTINGS, nd: 'ND8', cpl: true, uv: true })).toBe(4.5);
    expect(filterStops({ ...DEFAULT_SETTINGS, uv: true })).toBe(0);
    expect(filterStops({ ...DEFAULT_SETTINGS, nd: 'vnd' })).toBe(0);
  });
});

describe('effectiveShutter', () => {
  test('manuelle 1/50 interdite à 100 i/s → 1/100', () => {
    expect(effectiveShutter({ ...DEFAULT_SETTINGS, mode: 'video', fps: 100, shutter: 1 / 50 })).toBe(1 / 100);
  });
  test('photo : vitesse inchangée ; auto reste auto', () => {
    expect(effectiveShutter({ ...DEFAULT_SETTINGS, shutter: 1 / 500 })).toBe(1 / 500);
    expect(effectiveShutter({ ...DEFAULT_SETTINGS, mode: 'video' })).toBe('auto');
  });
});

describe('judge', () => {
  test('seuil de EXPOSURE_TOL', () => {
    expect(judge(0)).toBe('ok');
    expect(judge(EXPOSURE_TOL)).toBe('ok');
    expect(judge(-EXPOSURE_TOL)).toBe('ok');
    expect(judge(EXPOSURE_TOL + 0.01)).toBe('over');
    expect(judge(-EXPOSURE_TOL - 0.01)).toBe('under');
  });
});
