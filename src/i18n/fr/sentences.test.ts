// Port des tests de simulateur-nettete/test/nettete-calc.test.js qui vérifient des textes.
// Les chaînes attendues (regex avec \s pour l'espace insécable) sont celles de l'original.
import { describe, expect, test } from 'vitest';
import { SENSORS } from '../../core/sensors';
import type { ColumnSel } from '../../core/gear';
import { derive, type NetteteInput } from '../../core/nettete';
import { makeFormat } from '../format';
import { sentences } from './sentences';

const s = sentences(makeFormat('fr-FR', 'metric'));

const sel = (id: string, fEq: number, N: number): ColumnSel => ({ sensor: SENSORS[id], fEq, N });

const base = (): NetteteInput => ({
  a: sel('ff', 50, 1.8),
  b: sel('m43', 50, 1.8),
  dist: 3,
  mode: 'equiv',
});

// Calcule et rend les trois textes d'un scénario
const run = (input: NetteteInput) => {
  const r = derive(input);
  return {
    r,
    readA: s.read(r.a, r.b, input.mode),
    readB: s.read(r.b, r.a, input.mode),
    compare: s.compare(r.a, r.b, input.mode),
  };
};

describe('phrases de lecture et de comparaison (fr)', () => {
  test("mode cadrage : phrase « À cadrage égal, B se plaçant à … », jamais deux « : »", () => {
    const { compare } = run({ ...base(), mode: 'cadrage' });
    expect(compare).toMatch(/^À cadrage égal, B se plaçant à 6\sm au lieu de 3\sm/);
    expect(compare.split(':').length, compare).toBe(2); // jamais deux « : »
  });

  test('mode équivalent : comparaison « À cadrage égal »', () => {
    const b = base(); b.a.N = 5.6;
    expect(run(b).compare).toMatch(/^À cadrage égal/);
  });

  test('ouverture sous f/1 : avertissement textuel', () => {
    const r = derive(base()); // B cible f/0,9
    expect(r.b.belowF1).toBe(true);
    expect(s.belowF1(r.b.N)).toMatch(/n'existe pas en pratique/);
    expect(r.a.belowF1).toBe(false);
  });

  test('mode libre : cadrages différents, écart en pourcentage', () => {
    const b = base(); b.mode = 'libre'; b.b.fEq = 100; b.b.N = 4;
    expect(run(b).compare).toMatch(/Cadrages différents \(écart \d+\s%\)/);
  });

  test('même focale réelle : phrases de recadrage et de comparaison', () => {
    const b = base(); b.mode = 'focal';
    b.b = sel('apsc', 50, 5.6); b.a.N = 5.6;
    const { readB, compare } = run(b);
    expect(readB, 'la phrase parle du recadrage').toMatch(/recadr/i);
    expect(readB).toMatch(/\(facteur 1,5\) et la zone nette est environ 1,5 fois plus courte/);
    expect(readB, readB).not.toMatch(/à peine/);
    expect(compare).toMatch(/À focale réelle égale/);

    const m = base(); m.mode = 'focal';
    m.a = sel('ff', 63, 2.8);
    m.b = sel('mf', 63, 2.8);
    const rm = run(m);
    expect(rm.readB).toMatch(/plus longue/);
    expect(rm.readB).toMatch(/plus large/);
    expect(rm.readB, rm.readB).not.toMatch(/plus courte/);
  });

  test('même focale réelle, cadrages très différents : pas de comparaison', () => {
    const b = base(); b.mode = 'focal';
    b.a = sel('ff', 85, 1.8);
    b.b = sel('phone', 85, 1.8);
    expect(run(b).compare).toMatch(/^À focale réelle égale \(cadrages différents\)/);
  });

  test('mode libre, cadrages éloignés de plus de 5 % : pas de comparaison des profondeurs de champ', () => {
    const b = base(); b.mode = 'libre'; b.b.fEq = 85;
    const { compare } = run(b);
    expect(compare).toMatch(/^Cadrages différents \(écart \d+\s%\)\s: la comparaison des profondeurs de champ n'a pas de sens ici\s; rapprocher les focales\.$/);
    expect(compare, compare).not.toMatch(/ouverture équivalente/);
  });

  test('phrase de lecture : libellé de capteur avec article et majuscule', () => {
    const b = base(); b.b = sel('apsc', 50, 1.8);
    const { readA, readB } = run(b);
    expect(readB).toMatch(/^L'APS-C Sony \/ Nikon \/ Fuji à 32,6 mm/);
    expect(readA).toMatch(/^Le plein format 24 × 36 à 50 mm/);
  });

  test('comparaison : jamais deux « : » dans la même phrase, ouverture équivalente « pour la profondeur de champ »', () => {
    for (const dist of [3, Infinity]) {
      for (const mode of ['equiv', 'focal', 'libre'] as const) {
        const b = base(); b.dist = dist; b.mode = mode;
        if (mode !== 'equiv') b.b = sel('apsc', 50, 1.8);
        const { compare } = run(b);
        for (const sentence of compare.split(/\.\s/)) expect((sentence.match(/:/g) || []).length, compare).toBeLessThanOrEqual(1);
        if (/ouverture équivalente/.test(compare)) expect(compare).toMatch(/pour la profondeur de champ/);
      }
    }
  });

  test('distance ∞ : pas de NaN dans les textes', () => {
    const b = base(); b.dist = Infinity;
    const { readA, readB, compare } = run(b);
    expect(readA + readB + compare).not.toMatch(/NaN/);
  });

  test('phrase de lecture : équivalents, limites, mention « pour la profondeur de champ »', () => {
    const b = base(); b.dist = 2;
    b.a = sel('ff', 70, 2.8);
    b.b = sel('oneInch', 70, 2.8);
    b.mode = 'libre';
    const { readB, compare } = run(b);
    expect(readB).toMatch(/70 mm/);
    expect(readB).toMatch(/f\/7,6/);
    expect(compare).toMatch(/À cadrage égal/);
  });

  test('smartphone : la phrase précise que le flou des modes portrait est logiciel', () => {
    const b = base(); b.b = sel('phone', 50, 1.8);
    expect(run(b).readB).toMatch(/logiciel/);
  });
});
