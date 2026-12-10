import { expect, test, vi } from 'vitest';
import { ALIGN_FRAC, ROADS, derive } from '../../core/vitesse';
import { VW, drawTop, loopParams, motoX, proj, topPoint, type TopColors } from './draw';

const TAN = 18 / 50; // tangente du demi-champ horizontal à 50 mm
const der = derive({ f: 50, t: 1 / 500, vKmh: 50 });
const lp = loopParams(der, 50);
const couleurs: TopColors = { ink: '#000', accent: '#111', muted: '#222', blur: '#333', mark: '#444' };
const etiquettes = { dist: ['a', 'b', 'c'], right: ['d', 'e', 'f'] };

/** Demi-largeur du cône (px) à l'ordonnée yy de la vue de dessus */
const demiCone = (yy: number): number => TAN * 0.9 * (280 - yy);

const faux = () => ({
  fillStyle: '', strokeStyle: '', globalAlpha: 1, font: '', textAlign: 'left',
  fillRect: vi.fn(), clearRect: vi.fn(), beginPath: vi.fn(), closePath: vi.fn(), moveTo: vi.fn(),
  lineTo: vi.fn(), arc: vi.fn(), fill: vi.fn(), stroke: vi.fn(), setLineDash: vi.fn(), fillText: vi.fn(),
});

test("à l'alignement, chaque point est à sa fraction du demi-cône", () => {
  ROADS.forEach((_, i) => {
    const p = topPoint(der, lp, i, 0);
    expect(p.x).toBeCloseTo(240 + ALIGN_FRAC[i] * demiCone(p.y));
  });
});

test('le point franchit le cône quand la moto franchit le bord du viseur', () => {
  const t = (1.8 + 0.9) / lp.speed; // moto à 5 m : de −0,9 m jusqu'au bord droit, à +1,8 m
  expect(proj(50, motoX(lp, 0, t), 0, 5).u).toBeCloseTo(VW);
  const p = topPoint(der, lp, 0, t);
  expect(p.x).toBeCloseTo(240 + demiCone(p.y));
});

test("les ordonnées gardent l'échelle logarithmique", () => {
  ROADS.forEach((d, i) => {
    expect(topPoint(der, lp, i, 0).y).toBeCloseTo(270 - 240 * Math.log(1 + d / 2) / Math.log(26));
  });
});

test('drawTop dessine un point par moto à sa position', () => {
  const tc = faux();
  drawTop(tc as unknown as CanvasRenderingContext2D, der, lp, 1, couleurs, etiquettes);
  expect(tc.arc.mock.calls.map((c) => c.slice(0, 3))).toEqual(ROADS.map((_, i) => {
    const p = topPoint(der, lp, i, 1);
    return [p.x, p.y, 5];
  }));
});

test('pose longue : le point reste au milieu de la marque du parcours', () => {
  const longue = derive({ f: 50, t: 1, vKmh: 130 });
  const tc = faux();
  drawTop(tc as unknown as CanvasRenderingContext2D, longue, loopParams(longue, 130), 0, couleurs, etiquettes);
  expect(tc.arc).toHaveBeenCalledTimes(ROADS.length);
  tc.arc.mock.calls.forEach(([x], i) => {
    const avant = tc.fillRect.mock.invocationCallOrder.filter((o) => o < tc.arc.mock.invocationCallOrder[i]).length;
    const [gauche, , largeur] = tc.fillRect.mock.calls[avant - 1];
    expect(gauche + largeur / 2).toBeCloseTo(x);
  });
});

test('le point est cerné d’encre, pour rester lisible sur la marque du parcours', () => {
  const tc = faux();
  const traits: unknown[][] = [];
  tc.stroke.mockImplementation(() => { traits.push([tc.strokeStyle, tc.arc.mock.calls.length]); });
  drawTop(tc as unknown as CanvasRenderingContext2D, der, lp, 0, couleurs, etiquettes);
  expect(traits.filter(([style]) => style === couleurs.ink).map(([, n]) => n)).toEqual([1, 2, 3]);
});
