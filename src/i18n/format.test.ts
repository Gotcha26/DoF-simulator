import { describe, expect, test } from 'vitest';
import { makeFormat, NBSP } from './format';

// Cas portés de simulateur-nettete/test/common.test.js (système métrique, français)
const f = makeFormat('fr-FR', 'metric');

describe('fmt', () => {
  test('3 chiffres significatifs, virgule décimale', () => {
    expect(f.fmt(1.734)).toBe('1,73');
    expect(f.fmt(12.4)).toBe('12,4');
    expect(f.fmt(233)).toBe('233');
    expect(f.fmt(0.0288, 2)).toBe('0,029');
    expect(f.fmt(2.424, 2)).toBe('2,4');
  });

  test('les grands nombres aussi limités à `sig` chiffres significatifs, sans groupement', () => {
    expect(f.fmt(8025, 3)).toBe('8030');
    expect(f.fmt(80.25, 3)).toBe('80,3');
    expect(f.fmt(123456, 2)).toBe('120000');
    expect(f.fmt(-8025, 3)).toBe('-8030');
    expect(f.fmt(999.6, 3)).toBe('1000');
  });
});

test('fmtDist (métrique)', () => {
  expect(f.fmtDist(0.52)).toBe(`0,52${NBSP}m`);
  expect(f.fmtDist(0.5)).toBe(`0,5${NBSP}m`);
  expect(f.fmtDist(0.369)).toBe(`37${NBSP}cm`);
  expect(f.fmtDist(0.0123)).toBe(`1,2${NBSP}cm`);
  expect(f.fmtDist(1.2060301507537687)).toBe(`1,21${NBSP}m`);
  expect(f.fmtDist(12.4)).toBe(`12${NBSP}m`);
  expect(f.fmtDist(240)).toBe(`240${NBSP}m`);
  expect(f.fmtDist(Infinity)).toBe('∞');
});

test('fmtDist (impérial)', () => {
  const imp = makeFormat('fr-FR', 'imperial');
  expect(imp.fmtDist(3.048)).toBe(`10${NBSP}ft`);
  expect(imp.fmtDist(0.1524)).toBe(`6${NBSP}in`);
  expect(imp.fmtDist(Infinity)).toBe('∞');
});

test('fmtTick : comme fmtDist en métrique, deux chiffres significatifs en impérial', () => {
  for (const m of [0.3, 0.5, 1, 2, 5, 10, 30, 100, Infinity]) expect(f.fmtTick(m)).toBe(f.fmtDist(m));
  const imp = makeFormat('fr-FR', 'imperial');
  expect([0.5, 1, 3, 5, 10].map(imp.fmtTick)).toEqual(
    ['1,6', '3,3', '9,8', '16', '33'].map((v) => `${v}${NBSP}ft`),
  );
  expect(imp.fmtTick(0.2)).toBe(`7,9${NBSP}in`);
  expect(imp.fmtTick(Infinity)).toBe('∞');
});

test('fmtAperture', () => {
  expect(f.fmtAperture(5.6)).toBe('f/5,6');
  expect(f.fmtAperture(8)).toBe('f/8');
  expect(f.fmtAperture(7.636)).toBe('f/7,6');
  expect(f.fmtAperture(11)).toBe('f/11');
  // crans de tiers de stop : valeurs de convention, pas l'arrondi mathématique
  expect(f.fmtAperture(Math.pow(2, 2 / 6))).toBe('f/1,2');
  expect(f.fmtAperture(Math.pow(2, 5 / 6))).toBe('f/1,8');
  expect(f.fmtAperture(Math.pow(2, 22 / 6))).toBe('f/13');
  expect(f.fmtAperture(Math.pow(2, 29 / 6))).toBe('f/29');
  expect(f.fmtAperture(3.6)).toBe('f/3,6'); // équivalent calculé, pas un cran : valeur exacte
});

test('fmtShutter', () => {
  expect(f.fmtShutter(1 / 500)).toBe(`1/500${NBSP}s`);
  expect(f.fmtShutter(1)).toBe(`1${NBSP}s`);
  expect(f.fmtShutter(2.5)).toBe(`2,5${NBSP}s`);
  expect(f.fmtShutter(1 / 4000)).toBe(`1/4000${NBSP}s`);
});

test('fmtPct', () => {
  expect(f.fmtPct(0.0077)).toBe(`0,77${NBSP}%`);
  expect(f.fmtPct(0.031)).toBe(`3,1${NBSP}%`);
});
