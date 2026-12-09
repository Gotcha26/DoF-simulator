import { beforeAll, describe, expect, test, vi } from 'vitest';
import scene_js from '../../../public/tyrol/js/scene.js?raw';
import light_js from '../../../public/tyrol/js/light.js?raw';
import shading_js from '../../../public/tyrol/js/shading.js?raw';

/* Éclairage du premier plan du simulateur « Un pré au Tyrol » (js/light.js et js/shading.js). */
type RGB = [number, number, number];
type N = [number, number, number];
let SIM: any;

beforeAll(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({} as never);
  for (const src of [scene_js, light_js, shading_js]) (window as unknown as { eval: (s: string) => void }).eval(src);
  SIM = (window as unknown as { SIM: unknown }).SIM;
});

const GRIS: RGB = [128, 128, 128];
const PEAU: RGB = [200, 200, 200];
const GAUCHE: N = [-1, 0, 0], DROITE: N = [1, 0, 0], DESSUS: N = [0, 1, 0], FACE: N = [0, 0, -1];

function eclairer(hour: number, cover: number) {
  const L = SIM.light.compute({ hour, cover });
  SIM.shading.setLight(L);
  return L;
}
const preset = (id: string) => eclairer(SIM.light.PRESETS[id].hour, SIM.light.PRESETS[id].cover);
const lin = (v: number) => Math.pow(v / 255, 2.2);
const lumLin = (c: RGB) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const lum = (c: RGB) => 255 * Math.pow(lumLin(c), 1 / 2.2);
const face = (n: N, c: RGB = PEAU): RGB => SIM.shading.faceRGB(c, n);
const sol = (c: RGB | string = GRIS): RGB => SIM.shading.groundRGB(c);
const proche = (a: RGB, b: RGB, tol = 1) => a.forEach((v, i) => expect(Math.abs(v - b[i])).toBeLessThanOrEqual(tol));

describe('sol', () => {
  test('plein soleil : la scène reçoit un surcroît de lumière', () => {
    const L = preset('midi');
    expect(L.illum.groundEv).toBeGreaterThan(0.3);
    expect(L.illum.groundEv).toBeLessThan(0.45);
    expect(lum(sol())).toBeGreaterThan(140);
  });

  test('soleil bas ou ciel couvert : aucun surcroît', () => {
    expect(preset('dore').illum.groundEv).toBeLessThan(-0.4);
    expect(preset('matin').illum.groundEv).toBeLessThan(-0.25);
    expect(preset('couvert').illum.groundEv).toBeLessThan(-0.1);
  });

  test('crépuscule : sol assombri et neutre, pas noir', () => {
    const L = preset('crepuscule');
    expect(L.illum.groundEv).toBeGreaterThanOrEqual(-2);
    expect(L.illum.groundEv).toBeLessThanOrEqual(-1.7);
    const c = sol();
    expect(lum(c)).toBeGreaterThan(60);
    expect(lum(c)).toBeLessThan(85);
    proche(c, [c[0], c[0], c[0]]);
  });

  test('nuit : jamais noir', () => {
    eclairer(22.5, 0.2);
    expect(lum(sol())).toBeGreaterThan(40);
  });

  test('crépuscule : le pré reste sous le ciel', () => {
    const L = preset('crepuscule');
    const herbe = lumLin(sol('#4c8a2c'));
    expect(herbe).toBeLessThanOrEqual((lumLin(L.zen) + lumLin(L.hor)) / 2);
  });

  test('ground rend une couleur CSS', () => {
    preset('midi');
    expect(SIM.shading.ground('#808080')).toMatch(/^rgb\(\d+,\d+,\d+\)$/);
  });
});

describe('faces', () => {
  test('une surface horizontale reste proche du sol, à toute heure', () => {
    for (let h = 4.5; h <= 22.5; h += 0.25) {
      eclairer(h, 0.2);
      const ecart = Math.log2(lumLin(face(DESSUS)) / lumLin(sol(PEAU)));
      expect(ecart, `h = ${h}`).toBeGreaterThan(-0.05);
      expect(ecart, `h = ${h}`).toBeLessThan(0.2);
    }
  });

  test('soleil couché : aucun côté éclairé', () => {
    preset('crepuscule');
    expect(face(DROITE)).toEqual(face(GAUCHE));
    expect(SIM.shading.under()).toBe(0);
  });

  test('plein soleil : une face au soleil reçoit la même lumière que le pré', () => {
    preset('midi');
    for (const col of [PEAU, [200, 40, 58], [47, 107, 63]] as RGB[]) proche(face(FACE, col), sol(col), 4);
  });

  test('plein soleil : seuls les côtés à l’ombre foncent', () => {
    preset('midi');
    const ecart = Math.log2(lumLin(face(DROITE)) / lumLin(face(FACE)));
    expect(ecart).toBeLessThan(-0.7);
    expect(ecart).toBeGreaterThan(-1.3);
  });

  test('fin de journée : relief latéral, côté soleil plus chaud', () => {
    preset('dore');
    const ombre = face(DROITE), soleil = face(GAUCHE);
    expect(lumLin(soleil) / lumLin(ombre)).toBeGreaterThanOrEqual(3);
    expect(soleil[0] / soleil[2]).toBeGreaterThan(ombre[0] / ombre[2]);
  });

  test('ciel couvert : presque plat', () => {
    for (const h of [7, 13, 20]) {
      eclairer(h, 0.92);
      const a = lumLin(face(GAUCHE)), b = lumLin(face(DROITE));
      expect(Math.max(a, b) / Math.min(a, b)).toBeLessThan(1.35);
    }
  });

  test('hautes lumières : aucun canal au-delà de 255, teinte conservée', () => {
    preset('dore');
    const c = face(GAUCHE, [255, 240, 220]);
    expect(Math.max(...c)).toBeLessThanOrEqual(255);
    expect(c[0]).toBeGreaterThan(c[2]);
  });

  test('mirror inverse le côté éclairé', () => {
    preset('dore');
    const attendu = face(GAUCHE);
    SIM.shading.mirror = -1;
    const c = face(DROITE);
    SIM.shading.mirror = 1;
    expect(c).toEqual(attendu);
  });
});

test('continuité sur la journée, sans NaN', () => {
  let avant: number[] | null = null;
  for (let h = 4.5; h <= 22.5; h += 0.05) {
    eclairer(h, 0.2);
    const v = [...sol(), ...face(FACE)];
    expect(v.every(Number.isFinite)).toBe(true);
    if (avant) v.forEach((x, i) => expect(Math.abs(x - avant![i]), `h = ${h.toFixed(2)}`).toBeLessThan(6));
    avant = v;
  }
});

test("l'ombre portée suit le modèle", () => {
  const midi = preset('midi').shadowAlpha;
  const couvert = preset('couvert').shadowAlpha;
  expect(midi).toBeGreaterThan(couvert);
  expect(midi).toBeGreaterThan(0.3);
  expect(preset('crepuscule').shadowAlpha).toBe(0);
});

/* Contexte 2D factice : note chaque couleur et arrêt de dégradé. */
function espion() {
  const couleurs: string[] = [];
  const grad = { addColorStop: (_: number, c: string) => couleurs.push(c) };
  const cible: Record<string, unknown> = {
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    getTransform: () => ({ a: 1, d: 1, e: 0, f: 0 }),
  };
  const ctx = new Proxy(cible, {
    get: (t, p: string) => (p in t ? t[p] : () => {}),
    set: (_, p, v) => { if ((p === 'fillStyle' || p === 'strokeStyle') && typeof v === 'string') couleurs.push(v); return true; },
  });
  return { ctx, couleurs };
}
const rgbDe = (css: string): RGB => (css.startsWith('#')
  ? SIM.scene.hex(css)
  : css.match(/[\d.]+/g)!.slice(0, 3).map(Number)) as RGB;
function dessiner(id: string, fn: (c: unknown) => void) {
  preset(id);
  const { ctx, couleurs } = espion();
  fn(ctx);
  return couleurs.filter((c) => !c.startsWith('rgba'));
}
function plusSombre(fn: (c: unknown) => void) {
  const jour = dessiner('midi', fn), soir = dessiner('crepuscule', fn);
  expect(soir.length).toBe(jour.length);
  const total = (l: string[]) => l.reduce((s, c) => s + lum(rgbDe(c)), 0);
  expect(total(soir)).toBeLessThan(0.8 * total(jour));
}

describe('décor', () => {
  test('le chalet suit la lumière', () => plusSombre((c) => SIM.scene.drawChalet(c)));

  test('sapin : flancs égaux soleil couché', () => {
    preset('crepuscule');
    const col: RGB = [28, 68, 40];
    expect(SIM.shading.faceRGB(col, [-0.84, 0.45, -0.3])).toEqual(SIM.shading.faceRGB(col, [0.84, 0.45, -0.3]));
    const { ctx, couleurs } = espion();
    SIM.scene.drawFir(ctx, 10, { mid: 'rgb(1,1,1)', left: 'rgb(2,2,2)', right: 'rgb(3,3,3)' });
    expect(couleurs).toEqual(expect.arrayContaining(['rgb(1,1,1)', 'rgb(2,2,2)', 'rgb(3,3,3)']));
  });
});

describe('sujets', () => {
  test('la fillette suit la lumière', () => plusSombre((c) => SIM.scene.drawGirl(c, 0)));

  test('le tracteur suit la lumière, dans les deux sens', () => {
    for (const t of [3, 27]) plusSombre((c) => SIM.scene.drawTractor(c, SIM.scene.tractorState(t), t));
  });

  test('le renard suit la lumière', () => {
    const renard = { a: 1, x: -5, z: 20, sit: 0.5, phase: 0, moving: 0, mouth: 0.5, sniff: 0 };
    plusSombre((c) => SIM.scene.drawFox(c, renard));
  });

  test('le tracteur remet mirror à 1', () => {
    preset('dore');
    SIM.scene.drawTractor(espion().ctx, SIM.scene.tractorState(27), 27);
    expect(SIM.shading.mirror).toBe(1);
  });
});

test('soleil bas mais visible : les ombres portées restent marquées', () => {
  expect(preset('dore').shadowAlpha).toBeGreaterThan(0.28);
  expect(eclairer(20.83, 0.2).shadowAlpha).toBeGreaterThan(0.15);
  expect(preset('midi').shadowAlpha).toBeGreaterThan(0.33);
});

test('les traits dégradés (bras, bâton) restent à l’intérieur de leur dégradé', () => {
  preset('dore');
  type G = { x0: number; y0: number; x1: number; y1: number; addColorStop: () => void };
  let trait: unknown = null;
  let points: [number, number][] = [];
  const hors: string[] = [];
  const note = (x: number, y: number) => points.push([x, y]);
  const cible: Record<string, unknown> = {
    createLinearGradient: (x0: number, y0: number, x1: number, y1: number): G => ({ x0, y0, x1, y1, addColorStop: () => {} }),
    beginPath: () => { points = []; },
    moveTo: note,
    lineTo: note,
    stroke: () => {
      const g = trait as G;
      if (!g || typeof g !== 'object') return;
      const dx = g.x1 - g.x0, dy = g.y1 - g.y0, l2 = dx * dx + dy * dy;
      for (const [x, y] of points) {
        const t = ((x - g.x0) * dx + (y - g.y0) * dy) / l2;
        if (t < -0.01 || t > 1.01) hors.push(`(${x}, ${y}) t = ${t.toFixed(2)}`);
      }
    },
  };
  const ctx = new Proxy(cible, {
    get: (t, k: string) => (k in t ? t[k] : () => {}),
    set: (_, k, v) => { if (k === 'strokeStyle') trait = v; return true; },
  });
  SIM.scene.drawGirl(ctx, 0);
  expect(hors).toEqual([]);
});


test('les sapins gardent leur vert de plein soleil', () => {
  const sapins = SIM.scene.buildItems().filter((i: { type: string }) => i.type === 'fir');
  for (const f of sapins) expect(f.rgb[1]).toBeGreaterThanOrEqual(78);
});

describe('adoucissement de la fillette', () => {
  const adoucie = (n: N): RGB => {
    SIM.shading.softness = 0.55;
    const c = face(n);
    SIM.shading.softness = 0;
    return c;
  };

  test('le matin, son visage à l’ombre remonte d’au moins un demi-diaphragme', () => {
    preset('matin');
    expect(Math.log2(lumLin(adoucie(FACE)) / lumLin(face(FACE)))).toBeGreaterThan(0.5);
  });

  test('sans soleil direct, rien ne change', () => {
    preset('crepuscule');
    expect(adoucie(FACE)).toEqual(face(FACE));
  });

  test('drawGirl adoucit puis rétablit', () => {
    preset('matin');
    SIM.shading.softness = 0.55;
    const attendu = SIM.shading.face('#3b2a1e', FACE);
    SIM.shading.softness = 0;
    const { ctx, couleurs } = espion();
    SIM.scene.drawGirl(ctx, 0);
    expect(couleurs).toContain(attendu);
    expect(SIM.shading.softness).toBe(0);
  });
});

