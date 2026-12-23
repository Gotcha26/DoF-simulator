import { beforeAll, beforeEach, expect, test, vi } from 'vitest';
import scene_js from '../../../public/tyrol/js/scene.js?raw';
import light_js from '../../../public/tyrol/js/light.js?raw';
import shading_js from '../../../public/tyrol/js/shading.js?raw';
import optics_js from '../../../public/tyrol/js/optics.js?raw';
import engine_js from '../../../public/tyrol/js/engine.js?raw';
import i18n_js from '../../../public/tyrol/js/i18n.js?raw';
import analysis_js from '../../../public/tyrol/js/analysis.js?raw';
import { analyseAvant } from './fixtures/analyse-avant.js';

/* Faits d'une prise et leur rédaction (« Lecture de la photo », légende, nom de fichier).
   Les textes français attendus sont ceux qu'écrivait analyse() de ui.js avant la séparation. */
type Faits = Record<string, any>;
interface Note { lvl: string; ico: string; title: string; text: string }
interface Analyse {
  facts(r: Record<string, any>, t: number, st: Record<string, any>): Faits;
  notes(F: Faits): Note[];
  caption(F: Faits): string;
  file(F: Faits): string;
}
interface Sim {
  analysis: Analyse;
  i18n: { set(p: { lang?: string; units?: string }): void };
  engine: Record<string, any>;
  light: Record<string, any>;
}

let SIM: Sim;
let A: Analyse;

beforeAll(() => {
  // engine.js teste c.filter sur un contexte 2D au chargement : jsdom n'en fournit pas.
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
  for (const src of [i18n_js, scene_js, light_js, shading_js, optics_js, engine_js, analysis_js]) {
    (window as unknown as { eval: (s: string) => void }).eval(src);
  }
  SIM = (window as unknown as { SIM: Sim }).SIM;
  A = SIM.analysis;
});

beforeEach(() => SIM.i18n.set({ lang: 'fr', units: 'metric' }));

// Une prise de référence : 50 mm, f/8, 1/250 s, ISO 100, main levée, soleil de l'après-midi
function base(): Faits {
  return {
    mode: 'A', f: 50, apLabel: '8', shLabel: '1/250', isoLabel: '100', autoIso: false, isoK: 0,
    nd: 0, ndLabel: 'Aucun', ev: 15, delta: 0, target: 0, outOfRange: false,
    hf: 39.6, seenGirl: true, tractorPct: null, seenPeaks: true,
    s: 5, near: 3.2, far: 11.4, blurGirl: 0.4, blurTractor: 3, blurMountains: 9,
    rot: 3.2, trPx: 0.4, support: 'hand', shakePx: 0.7,
    light: { el: 35, K: 5600, relYaw: 1.2, direct: 0.8, Lf: 1.43, sunDir: 'SO' },
    noise: { lvl: 0, X: 1, snr: 63, nMid: 3600 },
    wbMode: 'auto', cast: 0.02, Ts: 5600, Tw: 5590,
  };
}
const avec = (p: Faits): Faits => ({ ...base(), ...p, light: { ...base().light, ...(p.light ?? {}) }, noise: { ...base().noise, ...(p.noise ?? {}) } });
const titres = (F: Faits) => A.notes(F).map((n) => n.title);

test('notes FR identiques à aujourd’hui : prise de référence', () => {
  expect(A.notes(base())).toEqual([
    { lvl: 'info', ico: 'i', title: 'Focale standard 50 mm — champ horizontal 40°', text: 'Dans le cadre : la fillette, les sommets.' },
    { lvl: 'info', ico: 'i', title: 'Mise au point à 5,0 m — f/8', text: 'Zone nette de 3,2 m à 11 m. Fillette : net · tracteur : légèrement flou · montagnes : flou.' },
    { lvl: 'ok', ico: '✓', title: 'Vitesse 1/250 s — le moulin tourne de 3,2° pendant la pose', text: 'Moulin à vent : figé net. Tracteur : net (déplacement ≈ 0,4 px).' },
    { lvl: 'ok', ico: '✓', title: 'À main levée : vitesse de sécurité ≈ 1/50 s', text: 'Pas de flou de bougé à craindre.' },
    { lvl: 'info', ico: '☀', title: 'Soleil à 35° au SO — lumière latérale (droite)', text: 'Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre. Ombre de la fillette ≈ 1,6 m.' },
    { lvl: 'ok', ico: '✓', title: 'Exposition correcte', text: 'IL 15,0 de la scène · f/8 · 1/250 s · ISO 100.' },
    { lvl: 'ok', ico: '✓', title: 'Bruit imperceptible — ISO 100', text: 'Le capteur a reçu 100 % de la lumière d\'une photo bien exposée à 100 ISO : ≈ 3\u202f600 photons pour un gris moyen, rapport signal/bruit ≈ 63 : 1.' },
    { lvl: 'ok', ico: '✓', title: 'Couleurs neutres', text: 'Lumière à 5600 K, balance des blancs réglée à 5600 K (automatique, qui garde un peu d\'ambiance).' },
  ]);
});

test('notes FR : cadrage vide, grand-angle, tracteur en pourcentage', () => {
  expect(A.notes(avec({ seenGirl: false, seenPeaks: false }))[0].text).toBe('Ni la fillette, ni le tracteur, ni les sommets dans le cadre.');
  expect(A.notes(avec({ f: 24, hf: 73.7, tractorPct: 4 }))[0]).toMatchObject({
    title: 'Grand-angle 24 mm — champ horizontal 74°',
    text: 'Dans le cadre : la fillette, le tracteur (4 % de la largeur), les sommets.',
  });
  expect(A.notes(avec({ f: 600, hf: 3.4 }))[0].title).toBe('Téléobjectif 600 mm — champ horizontal 3,4°');
});

test('notes FR : pose longue sur trépied, moulin en disque, tracteur filé', () => {
  const n = A.notes(avec({ shLabel: '2"', rot: 1584, trPx: 40, support: 'tripod' }));
  expect(n[2]).toEqual({ lvl: 'warn', ico: '!', title: 'Vitesse 2 s — le moulin tourne de 1584° pendant la pose', text: 'Moulin à vent : transformé en disque coloré. Tracteur : filé (déplacement ≈ 40,0 px).' });
  expect(n[3]).toEqual({ lvl: 'ok', ico: '✓', title: 'Sur trépied', text: 'Aucun bougé de l\'appareil, même en pose longue. Les sujets qui bougent, eux, restent flous.' });
});

test('notes FR : bougé à main levée', () => {
  expect(A.notes(avec({ shakePx: 4.2 }))[3]).toEqual({
    lvl: 'bad', ico: '!', title: 'À main levée : vitesse de sécurité ≈ 1/50 s',
    text: 'Flou de bougé sur toute l\'image (≈ 4,2 px). Monter en ISO, ouvrir le diaphragme ou passer sur trépied.',
  });
});

test('notes FR : lumière — heure bleue, nuit, couvert, soleil bas, zénith, contre-jour, face', () => {
  expect(A.notes(avec({ light: { el: -3, K: 9000 } }))[4]).toEqual({ lvl: 'info', ico: '☾', title: 'Heure bleue : soleil couché', text: 'Soleil 3° sous l\'horizon : plus d\'ombres portées, lumière douce et froide (9000 K), poses longues à prévoir.' });
  expect(A.notes(avec({ light: { el: -9 } }))[4].title).toBe('Nuit tombante');
  expect(A.notes(avec({ light: { direct: 0.1 } }))[4].text).toBe('Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre. Ciel couvert : lumière diffuse, ombres presque effacées, couleurs ternes.');
  expect(A.notes(avec({ light: { el: 8, Lf: 7.1 } }))[4].text).toBe('Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre. Ombre de la fillette ≈ 8,0 m : soleil bas, ombres longues et lumière chaude.');
  expect(A.notes(avec({ light: { el: 8, Lf: 20 } }))[4].text).toContain('≈ 22,4 m');
  expect(A.notes(avec({ light: { el: 60 } }))[4].title).toBe('Soleil à 60° au SO — lumière zénithale');
  expect(A.notes(avec({ light: { relYaw: 0.2 } }))[4].title).toBe('Soleil à 35° au SO — contre-jour');
  expect(A.notes(avec({ light: { relYaw: -1.2 } }))[4].title).toBe('Soleil à 35° au SO — lumière latérale (gauche)');
  expect(A.notes(avec({ light: { relYaw: 3 } }))[4].text).toMatch(/^Le soleil est dans votre dos/);
});

test('notes FR : exposition — correction, sur- et sous-exposition en butée, filtre ND', () => {
  expect(A.notes(avec({ target: 2, delta: 2 }))[5]).toEqual({ lvl: 'info', ico: '±', title: 'Correction d\'exposition +0,7 IL', text: 'Image volontairement plus claire que ce que propose la cellule. IL 15,0 de la scène · f/8 · 1/250 s · ISO 100.' });
  expect(A.notes(avec({ delta: 6, outOfRange: true }))[5]).toEqual({ lvl: 'bad', ico: '!', title: 'Surexposée de +2,0 IL', text: 'Le ciel et les fleurs blanches risquent d\'être « brûlés ». L\'appareil est en butée : il ne peut pas compenser. IL 15,0 de la scène · f/8 · 1/250 s · ISO 100.' });
  expect(A.notes(avec({ delta: -3 }))[5]).toEqual({ lvl: 'warn', ico: '!', title: 'Sous-exposée de −1,0 IL', text: 'Les ombres se bouchent et le bruit ressort. IL 15,0 de la scène · f/8 · 1/250 s · ISO 100.' });
  expect(A.notes(avec({ nd: 10, ndLabel: 'ND1000', apLabel: '5,6', shLabel: '0,8"' }))[5].text).toBe('IL 15,0 de la scène · filtre ND1000 (−10 IL) · f/5,6 · 0,8 s · ISO 100.');
});

test('notes FR : bruit marqué en ISO auto, sous-exposé ; dominantes', () => {
  const n = A.notes(avec({ isoK: 6, isoLabel: '6400', autoIso: true, delta: -3, noise: { lvl: 3, X: 0.05, snr: 6, nMid: 180 } }));
  expect(n[6]).toEqual({ lvl: 'bad', ico: '!', title: 'Bruit marqué — ISO 6400 (auto)', text: 'Le capteur a reçu 1/20 de la lumière d\'une photo bien exposée à 100 ISO : ≈ 180 photons pour un gris moyen, rapport signal/bruit ≈ 6 : 1. Image sous-exposée : moins de photons, et le bruit ressort d\'autant plus dans une image sombre.' });
  expect(A.notes(avec({ isoK: 2, noise: { lvl: 1, X: 2.5 } }))[6].text).toMatch(/^Le capteur a reçu ×2,5 .* L'ISO ne crée pas le bruit : il amplifie un signal faible, avec son bruit\.$/);
  expect(A.notes(avec({ cast: 0.5, wbMode: 'tungstene', Tw: 3200 }))[7]).toEqual({ lvl: 'warn', ico: 'i', title: 'Dominante bleue (froide)', text: 'Lumière à 5600 K, balance des blancs réglée à 3200 K.' });
  expect(A.notes(avec({ cast: -0.2 }))[7]).toMatchObject({ lvl: 'info', title: 'Dominante orangée (chaude)' });
});

// Jeux de faits couvrant toutes les branches des notes
const JEUX: Faits[] = [
  base(), avec({ seenGirl: false, seenPeaks: false }), avec({ f: 24, hf: 73.7, tractorPct: 4 }), avec({ f: 600, hf: 3.4 }),
  avec({ shLabel: '2"', rot: 1584, trPx: 40, support: 'tripod' }), avec({ rot: 12, trPx: 3 }), avec({ rot: 90 }), avec({ shakePx: 2 }), avec({ shakePx: 4.2 }),
  avec({ light: { el: -3 } }), avec({ light: { el: -9 } }), avec({ light: { direct: 0.1 } }), avec({ light: { el: 8 } }),
  avec({ light: { el: 60 } }), avec({ light: { relYaw: 0.2 } }), avec({ light: { relYaw: 3 } }), avec({ light: { relYaw: -1.2 } }),
  avec({ target: 2, delta: 2 }), avec({ target: -3, delta: -3 }), avec({ delta: 6, outOfRange: true }), avec({ delta: -3 }), avec({ delta: -6 }),
  avec({ nd: 10, ndLabel: 'ND1000', apLabel: '5,6', shLabel: '0,8"' }),
  avec({ isoK: 6, isoLabel: '6400', autoIso: true, delta: -3, noise: { lvl: 3, X: 0.05 } }), avec({ isoK: 2, noise: { lvl: 2, X: 2.5 } }),
  avec({ cast: 0.5, wbMode: 'kelvin' }), avec({ cast: -0.2 }),
];

test('notes EN : mêmes niveaux et icônes qu’en français', () => {
  for (const F of JEUX) {
    SIM.i18n.set({ lang: 'fr' });
    const fr = A.notes(F).map((n) => [n.lvl, n.ico]);
    SIM.i18n.set({ lang: 'en' });
    expect(A.notes(F).map((n) => [n.lvl, n.ico])).toEqual(fr);
  }
});

test('notes EN : ni accent français, ni « IL », ni virgule décimale', () => {
  SIM.i18n.set({ lang: 'en' });
  for (const F of JEUX) {
    for (const n of A.notes(F)) {
      const s = `${n.title} | ${n.text}`;
      expect(s).not.toMatch(/[àâçéèêëîïôûùœ«»]|\bIL\b|\d,\d(?!\d\d)/);
    }
  }
});

test('notes EN : vocabulaire des photographes', () => {
  SIM.i18n.set({ lang: 'en' });
  expect(titres(avec({ delta: 6 }))[5]).toBe('Overexposed by +2.0 EV');
  expect(titres(avec({ target: 2, delta: 2 }))[5]).toBe('Exposure compensation +0.7 EV');
  expect(A.notes(base())[5].text).toBe('Scene EV 15.0 · f/8 · 1/250 s · ISO 100.');
  expect(A.notes(avec({ light: { relYaw: 0.2 } }))[4].title).toBe('Sun at 35° in the SW — backlight');
});

test('distances des notes en impérial', () => {
  SIM.i18n.set({ lang: 'en', units: 'imperial' });
  const n = A.notes(base());
  expect(n[1].title).toBe('Focused at 16 ft — f/8');
  expect(n[1].text).toMatch(/from 10 ft to 37 ft/);
  expect(n[4].text).toMatch(/5\.3 ft\.$/);
});

test('légende et nom de fichier en français (forme actuelle)', () => {
  expect(A.caption(base())).toBe('Mode A · 50 mm · f/8 · 1/250 s · ISO 100');
  expect(A.caption(avec({ apLabel: '5,6', shLabel: '0,8"', nd: 3, ndLabel: 'ND8' }))).toBe('Mode A · 50 mm · f/5,6 · 0,8 s · ISO 100 · ND8');
  expect(A.file(avec({ apLabel: '5,6' }))).toBe('photo-50mm-f5.6-1sur250-iso100.jpg');
  expect(A.file(avec({ shLabel: '30"' }))).toBe('photo-50mm-f8-30s-iso100.jpg');
  expect(A.file(avec({ shLabel: '0,8"' }))).toBe('photo-50mm-f8-0.8s-iso100.jpg');
});

test('légende et nom de fichier en anglais', () => {
  SIM.i18n.set({ lang: 'en' });
  expect(A.caption(avec({ apLabel: '5,6', shLabel: '0,8"', nd: 3, ndLabel: 'ND8' }))).toBe('Mode A · 50 mm · f/5.6 · 0.8 s · ISO 100 · ND8');
  expect(A.file(avec({ apLabel: '5,6' }))).toBe('photo-50mm-f5.6-1-250s-iso100.jpg');
  expect(A.file(avec({ shLabel: '30"' }))).toBe('photo-50mm-f8-30s-iso100.jpg');
  expect(A.file(avec({ shLabel: '0,8"' }))).toBe('photo-50mm-f8-0.8s-iso100.jpg');
});

// Différentiel : sur des états réels de la scène (caméra, mise au point, lumière calculées par le moteur),
// les notes françaises de facts() → notes() sont celles de l'ancienne analyse(), au caractère près.
test('différentiel : notes FR identiques à l’ancienne analyse sur des états réels', () => {
  const E = SIM.engine, LG = SIM.light;
  const analyse = analyseAvant(SIM as never, E.state);
  const reglages: Faits[] = [];
  const presets = Object.keys(LG.PRESETS);
  const visees = [{ yaw: -0.03, pitch: 0.03 }, { yaw: 0.06, pitch: 0.19 }, { yaw: 0.35, pitch: 0.02 }, { yaw: -0.6, pitch: -0.1 }];
  const focales = [0, Math.floor(E.FOCALS.length / 2), E.FOCALS.length - 1];
  let k = 0;
  for (const light of presets) for (const v of visees) for (const focalIdx of focales) {
    k++;
    reglages.push({
      light, hour: LG.PRESETS[light].hour, cover: LG.PRESETS[light].cover, ...v, focalIdx,
      mode: ['A', 'S', 'P', 'M'][k % 4], comp: [0, 3, -6, 2][k % 4], isoAuto: k % 3 === 0,
      support: k % 2 ? 'hand' : 'tripod', wb: ['auto', 'tungstene', 'kelvin', 'jour'][k % 4], wbK: 3800,
      nd: [0, 3, E.ND_FILTERS.length - 1][k % 3], focus: ['girl', 'tractor', 'inf', 'manual'][k % 4], manualDist: 2.5,
    });
  }
  const sauve = { ...E.state };
  try {
    for (const [i, p] of reglages.entries()) {
      Object.assign(E.state, sauve, p);
      const st = E.state, t = 3 + i * 0.37;
      const r = { ex: E.solveExposure(st), wb: E.wbInfo(st), cam: E.makeCam(st), s: E.focusDistance(st, t), light: LG.compute(st) };
      expect(A.notes(A.facts(r, t, st)), JSON.stringify(p)).toEqual(analyse(r, t));
    }
  } finally {
    Object.assign(E.state, sauve);
  }
  expect(reglages.length).toBe(60);
});

test('les faits ne lisent pas l’état courant', () => {
  const E = SIM.engine, st = { ...E.state };
  const r = {
    ex: E.solveExposure(st), wb: E.wbInfo(st), s: 5, light: SIM.light.compute(st),
    cam: { proj: () => null, F: 1200, yaw: 0 },
  };
  const F = A.facts(r, 0, st);
  expect(JSON.parse(JSON.stringify(F))).toEqual(F);
  const avant = A.notes(F);
  st.support = st.support === 'hand' ? 'tripod' : 'hand';
  st.wb = st.wb === 'auto' ? 'tungstene' : 'auto';
  expect(A.notes(F)).toEqual(avant);
});
