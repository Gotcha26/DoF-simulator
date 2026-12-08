// Port des tests de simulateur-nettete/test/nettete-calc.test.js qui vérifient des textes.
// Les chaînes attendues (regex avec \s pour l'espace insécable) sont celles de l'original.
import { describe, expect, test } from 'vitest';
import { SENSORS } from '../../core/sensors';
import type { ColumnSel } from '../../core/gear';
import { derive, type NetteteInput } from '../../core/nettete';
import { SENSOR as V_SENSOR, SHUTTERS, derive as deriveVitesse } from '../../core/vitesse';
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
  test('lecture de B (capteur non plein format) : formulation de l’utilisateur, sans parler d’exposition', () => {
    const { readB } = run({ ...base(), mode: 'cadrage', a: sel('ff', 50, 2.8), dist: 1 });
    expect(readB.replace(/\s/g, ' ')).toBe(
      'À cadrage identique, le Micro 4/3 à 50 mm f/2,8 a, pour la profondeur de champ, le même rendu qu\'un 24 × 36 avec un 100 mm ouvert à f/5,6. Fond à l\'infini flouté sur 3,5 % de la hauteur d\'image.',
    );
  });

  test("mode cadrage : phrase « À cadrage égal, B se plaçant à … », jamais deux « : »", () => {
    const { compare } = run({ ...base(), mode: 'cadrage' });
    expect(compare).toMatch(/^À cadrage égal, B se plaçant à 6\sm au lieu de 3\sm/);
    expect(compare.split(':').length, compare).toBe(2); // jamais deux « : »
  });

  test('mode cadrage, sujet à 1 m et mise au point à 8 m : deux facteurs, pas de conclusion « plus longue »', () => {
    const { compare } = run({ ...base(), mode: 'cadrage', a: sel('ff', 50, 2.8), dist: 8, subjectDist: 1 });
    expect(compare).toContain('1,1 fois plus grande');
    expect(compare).toContain('2 fois plus petit');
    expect(compare).not.toContain('fois plus longue');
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
    // capteur non plein format : la phrase commence par « À cadrage identique », le libellé garde son article
    expect(readB).toMatch(/^À cadrage identique, l'APS-C Sony \/ Nikon \/ Fuji à 32,6\smm/);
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

// Port des tests de simulateur-nettete/test/vitesse-calc.test.js qui vérifient des textes
// (chaînes attendues de l'original, espaces insécables comprises).
describe('volet Vitesse : phrase de lecture et étiquettes (fr)', () => {
  const read = (st: { f: number; t: number; vKmh: number }): string => s.vitesseRead(deriveVitesse(st));

  test('verdicts en toutes lettres', () => {
    expect(s.vitesseVerdict('sharp')).toBe('nette');
    expect(s.vitesseVerdict('slight')).toBe('légèrement filée');
    expect(s.vitesseVerdict('streak')).toBe('filée');
  });

  test('freezeShutter hors plage : « moins de 1/4000 s »', () => {
    expect(read({ f: 400, t: 1 / 500, vKmh: 130 })).toMatch(/moins de 1\/4000/);
  });

  test('phrase de lecture', () => {
    const r = read({ f: 50, t: 1 / 500, vKmh: 50 });
    expect(r).toMatch(/1\/500 s/);
    expect(r).toMatch(/50 mm/);
    expect(r).toMatch(/5 m/);
    expect(r).toMatch(/0,77 %/);
    expect(r).toMatch(/dix fois/);
    expect(r).toMatch(/moins de 1\/4000/); // 0,278 mm / 8 = 0,035 > 0,03 même à 1/4000
    expect(r).not.toMatch(/NaN/);
  });

  test('phrase de lecture : verbe selon le verdict de la moto proche', () => {
    expect(read({ f: 50, t: 1 / 500, vKmh: 50 })).toMatch(/la moto à 5\u00a0m file légèrement sur 0,77\u00a0%/);
    const nette = deriveVitesse({ f: 24, t: 1 / 4000, vKmh: 10 });
    expect(nette.motos[0].verdict).toBe('sharp');
    expect(s.vitesseVerdict(nette.motos[0].verdict)).toBe('nette');
    expect(s.vitesseRead(nette)).toMatch(/la moto à 5\u00a0m est nette \(/);
    const filee = deriveVitesse({ f: 200, t: 1 / 60, vKmh: 50 });
    expect(filee.motos[0].verdict).toBe('streak');
    expect(s.vitesseVerdict(filee.motos[0].verdict)).toBe('filée');
    expect(s.vitesseRead(filee)).toMatch(/la moto à 5\u00a0m file sur /);
  });

  test('distances parcourues sous 1 m en cm', () => {
    expect(s.vitesseTravel(0.02778)).toBe('2,8 cm');
    expect(s.vitesseTravel(0.027)).toBe('2,7 cm');
    expect(s.vitesseTravel(3.47)).toBe('3,5 m');
    expect(read({ f: 50, t: 1 / 500, vKmh: 50 })).toMatch(/Les trois parcourent 2,8\u00a0cm pendant la pose/);
    expect(read({ f: 50, t: 1, vKmh: 50 })).toMatch(/Les trois parcourent 14\u00a0m pendant la pose/);
  });

  test('distances parcourues en impérial : pouces sous 1 ft, pieds au-delà', () => {
    const imp = sentences(makeFormat('fr-FR', 'imperial'));
    expect(imp.vitesseTravel(0.027)).toBe('1,1 in'); // 0,027 m = 1,063 in
    expect(imp.vitesseTravel(2)).toBe('6,56 ft');
    expect(imp.vitesseTravel(5)).toBe('16 ft');
    expect(imp.vitesseTravel(40)).toBe('131 ft');
  });

  test('flou au-delà de 100 % de la largeur : « plus de 100 % »', () => {
    expect(s.vitesseBlurPct(0.0077)).toBe('0,77 %');
    expect(s.vitesseBlurPct(3.2)).toBe('plus de 100 %');
    const d = deriveVitesse({ f: 400, t: 1, vKmh: 130 });
    expect(d.motos[0].blurPct > 1).toBe(true);
    const r = s.vitesseRead(d);
    expect(r).toMatch(/plus de 100\u00a0%/);
    expect(r, r).not.toMatch(/\d{4,}\u00a0%/);
  });

  test('traînée plus large que le capteur : « plus que la largeur du capteur » au lieu des mm', () => {
    const d = deriveVitesse({ f: 400, t: 1, vKmh: 130 });
    expect(d.motos[0].blurMm > V_SENSOR.w).toBe(true);
    const r = s.vitesseRead(d);
    expect(r).toMatch(/plus que la largeur du capteur/);
    expect(r, r).not.toMatch(/mm sur le capteur/);
    expect(read({ f: 50, t: 1 / 500, vKmh: 50 })).toMatch(/0,28 mm sur le capteur/); // sous la largeur : mm conservés
  });

  test('« dix fois plus loin, dix fois moins de flou »', () => {
    expect(read({ f: 50, t: 1 / 500, vKmh: 50 })).toMatch(/dix fois plus loin, dix fois moins de flou\./);
  });

  // Cellules du tableau (composées par le composant) : chaînes identiques à l'ex-vitesseCells
  // et à js/vitesse.js de l'original (« 0,28 mm · 0,77 % », espaces insécables avant les unités)
  test('cellules du tableau : angle, flou en mm, traversée', () => {
    const NB = ' ';
    const m = deriveVitesse({ f: 50, t: 1 / 500, vKmh: 50 }).motos;
    expect(m.map((x) => s.vitesseAngle(x.angleDeg))).toEqual(['0,32°', '0,11°', '0,032°']);
    expect(m.map((x) => s.vitesseBlurMm(x.blurMm))).toEqual([`0,28${NB}mm`, `0,093${NB}mm`, `0,028${NB}mm`]);
    expect(m.map((x) => s.vitesseBlurPct(x.blurPct))).toEqual([`0,77${NB}%`, `0,26${NB}%`, `0,077${NB}%`]);
    expect(m.map((x) => s.vitesseCross(x.crossSec))).toEqual([`0,26${NB}s`, `0,78${NB}s`, `2,6${NB}s`]);
    expect(m.map((x) => s.vitesseTravel(x.travelM))).toEqual([`2,8${NB}cm`, `2,8${NB}cm`, `2,8${NB}cm`]);
    const big = deriveVitesse({ f: 400, t: 1, vKmh: 130 }).motos[0];
    expect(s.vitesseAngle(big.angleDeg)).toBe('82°');
    expect(s.vitesseBlurMm(big.blurMm)).toBe(`2900${NB}mm`);
    expect(s.vitesseCross(big.crossSec)).toBe(`0,012${NB}s`);
    const tiny = deriveVitesse({ f: 24, t: 1 / 4000, vKmh: 10 }).motos[2];
    expect(s.vitesseAngle(tiny.angleDeg)).toBe('0,0008°');
    expect(s.vitesseBlurMm(tiny.blurMm)).toBe(`0,00033${NB}mm`);
    expect(s.vitesseCross(tiny.crossSec)).toBe(`27${NB}s`);
  });

  test('compte à rebours du déclencheur', () => {
    expect(s.vitesseShootIn(3)).toBe('Déclenche dans 3 s');
  });

  test('étiquettes nominales des temps de pose (shutterLabel)', () => {
    const at = (l: string): number => SHUTTERS.find((x) => x.label === l)!.t;
    const freeze = deriveVitesse({ f: 24, t: 1 / 125, vKmh: 30 }).freeze;
    expect(freeze.exact).toBe(true);
    expect(s.shutterLabel(freeze.t!)).toBe('1/1600 s');
    expect(s.shutterLabel(at('1/125'))).toBe('1/125 s');
    expect(s.shutterLabel(1)).toBe('1 s');
    expect(s.shutterLabel(at('0,5"'))).toBe('0,5 s');
    expect(read({ f: 50, t: at('1/125'), vKmh: 50 })).toMatch(/1\/125 s/);
  });
});

describe('phrases d\'exposition', () => {
  const NBSP = ' ';
  test('exposureDelta : signe typographique, 2 chiffres significatifs, 0 sous 0,05', () => {
    expect(s.exposureDelta(1.33)).toBe(`+1,3${NBSP}IL`);
    expect(s.exposureDelta(0.01)).toBe(`0${NBSP}IL`);
    expect(s.exposureDelta(-2)).toBe(`−2${NBSP}IL`);
  });

  test('exposureStops : crans au tiers d’IL écrits comme sur un appareil, sinon décimales', () => {
    expect(s.exposureStops(0)).toBe(`0${NBSP}IL`);
    expect(s.exposureStops(-2)).toBe(`−2${NBSP}IL`);
    expect(s.exposureStops(1 / 3)).toBe(`+1/3${NBSP}IL`);
    expect(s.exposureStops(-4 / 3)).toBe(`−1${NBSP}1/3${NBSP}IL`);
    expect(s.exposureStops(0.7)).toBe(`+0,7${NBSP}IL`);
  });

  test('correctionValue : correction, puis ISO (et vitesse si elle change)', () => {
    expect(s.correctionValue(-2, 1531, null)).toBe(`−2${NBSP}IL → ISO${NBSP}1600`);
    expect(s.correctionValue(-2, 50, 1 / 250)).toBe(`−2${NBSP}IL → ISO${NBSP}50, 1/250${NBSP}s`);
  });

  test('exposureCompare : B corrigé, la phrase le dit', () => {
    const r = derive({ a: sel('ff', 50, 2.8), b: sel('m43', 50, 2.8), dist: 3, mode: 'equiv' });
    const txt = s.exposureCompare(r.a, r.b, 0, 2, { correction: -2, remaining: 0, shutterChanged: false }).replace(/\s/g, ' ');
    expect(txt).toContain('2 IL de plus');
    expect(txt).toContain('La correction de B (−2 IL) le compense par son ISO.');
    expect(s.exposureCompare(r.a, r.b, 0, 2).replace(/\s/g, ' ')).not.toContain('correction de B');
  });

  test('exposureCompare : relais de la vitesse, correction partielle, correction qui aggrave', () => {
    const r = derive({ a: sel('ff', 50, 2.8), b: sel('m43', 50, 2.8), dist: 3, mode: 'equiv' });
    const phrase = (comp: { correction: number; remaining: number; shutterChanged: boolean }) =>
      s.exposureCompare(r.a, r.b, 0, 2, comp).replace(/\s/g, ' ');
    expect(phrase({ correction: -2, remaining: 0, shutterChanged: true })).toContain('le compense par son ISO et sa vitesse.');
    // vidéo de jour : ISO au plancher, seule −1 IL passe
    const partielle = phrase({ correction: -1, remaining: 1, shutterChanged: false });
    expect(partielle).toContain('La correction de B (−1 IL), par son ISO, ramène l\'écart à +1 IL.');
    expect(partielle).not.toContain('compense');
    // correction manuelle dans le mauvais sens
    expect(phrase({ correction: 1, remaining: 3, shutterChanged: false })).toContain('porte l\'écart à +3 IL.');
  });

  test('exposureCompare : ouvertures réelles différentes', () => {
    const r = derive({ a: sel('ff', 50, 2.8), b: sel('apsc', 50, 2.8), dist: 3, mode: 'equiv' });
    const txt = s.exposureCompare(r.a, r.b, 0, -1.17).replace(/\s/g, ' ');
    expect(txt).toContain('1,2 IL de moins');
    expect(txt).toContain('pas pour l\'exposition');
    expect(s.exposureCompare(r.a, r.b, 0, 1.17).replace(/\s/g, ' ')).toContain('1,2 IL de plus');
    expect(s.exposureCompare(r.a, r.b, 0.5, 0.55)).toBe('');
  });
});
