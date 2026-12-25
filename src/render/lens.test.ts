import { describe, expect, it } from 'vitest';
import { LENS_MAX_TARGET, lensDofParams, lensGeometry, lensSamples, visibleRect } from './lens';

describe('lensGeometry', () => {
  it('centre, dpr 1', () => {
    expect(lensGeometry({ w: 900, h: 600 }, { x: 450, y: 300 }, 1)).toEqual({
      fullW: 2700, fullH: 1800, lensPx: 150, margin: 144, targetPx: 438, offsetX: 1131, offsetY: 681,
    });
  });
  it('dpr 2 : tout double, marge comprise', () => {
    const g = lensGeometry({ w: 900, h: 600 }, { x: 450, y: 300 }, 2);
    expect([g.lensPx, g.fullH, g.margin, g.targetPx]).toEqual([300, 3600, 288, 876]);
  });
  it('dpr fractionnaire : médaillon arrondi', () => {
    expect(lensGeometry({ w: 900, h: 600 }, { x: 0, y: 0 }, 1.25).lensPx).toBe(188);
  });
  it('× 10 : image virtuelle dix fois plus grande que le canevas', () => {
    const g = lensGeometry({ w: 900, h: 600 }, { x: 450, y: 300 }, 1, 10);
    expect([g.fullW, g.fullH, g.lensPx, g.margin, g.targetPx]).toEqual([9000, 6000, 150, 480, 1110]);
    expect(g.offsetX + g.targetPx / 2).toBe(4500);
  });
  it('cible trop grande : densité réduite, grossissement et cadrage inchangés', () => {
    const g = lensGeometry({ w: 1500, h: 1000 }, { x: 750, y: 500 }, 2, 10);
    expect(g.targetPx).toBeLessThanOrEqual(LENS_MAX_TARGET);
    expect(g.lensPx).toBeLessThan(300);
    // le médaillon couvre toujours 150 px CSS d'une image × 10
    expect(g.fullH / g.lensPx).toBeCloseTo((1000 * 10) / 150, 0);
  });
  it('plus d’échantillons de flou quand le grossissement monte', () => {
    expect([lensSamples(3), lensSamples(5), lensSamples(10)]).toEqual([320, 640, 1280]);
  });
});

describe('lensDofParams', () => {
  it('rayon en pixels identique à celui de l’image virtuelle', () => {
    const g = lensGeometry({ w: 900, h: 600 }, { x: 450, y: 300 }, 1);
    const p = { invFocus: 1, blurK: 0.01, searchRadius: 0.05, exposure: 1.2, tint: [1, 0.9, 0.8] as [number, number, number] };
    const q = lensDofParams(p, g);
    expect(q.searchRadius * g.targetPx).toBeCloseTo(0.05 * 1800, 9);
    expect(q.blurK * g.targetPx).toBeCloseTo(0.01 * 1800, 9);
    expect([q.invFocus, q.exposure, q.tint]).toEqual([1, 1.2, [1, 0.9, 0.8]]);
  });
});

describe('visibleRect', () => {
  it('au centre : tout le médaillon', () => {
    expect(visibleRect(lensGeometry({ w: 900, h: 600 }, { x: 450, y: 300 }, 1))).toEqual({ x: 0, y: 0, w: 150, h: 150 });
  });
  it('près du bord gauche : partie gauche hors image', () => {
    expect(visibleRect(lensGeometry({ w: 900, h: 600 }, { x: 10, y: 300 }, 1))).toEqual({ x: 45, y: 0, w: 105, h: 150 });
  });
  it('coin bas-droit', () => {
    expect(visibleRect(lensGeometry({ w: 900, h: 600 }, { x: 900, y: 600 }, 1))).toEqual({ x: 0, y: 0, w: 75, h: 75 });
  });
});
