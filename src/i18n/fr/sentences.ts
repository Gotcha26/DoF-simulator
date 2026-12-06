// Phrases de lecture du volet Netteté, en français.
// Port de simulateur-nettete/js/nettete-calc.js (lignes 81 et 91 à 148) ; le formatage passe par `f`.
import { EQ_TOL, FRAMING_TOL, focalGap, framingGap, type Column, type Mode } from '../../core/nettete';
import { NBSP as NB, type Format } from '../format';
import type { Sentences, StringKey } from '../types';
import { strings } from './strings';

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function sentences(f: Format): Sentences {
  const phrase = (col: Column): string => strings[`sensor.${col.sensor.id}.phrase` as StringKey];

  function zone(col: Column): string {
    return col.far === Infinity ? `net de ${f.fmtDist(col.near)} à l'infini` : `net de ${f.fmtDist(col.near)} à ${f.fmtDist(col.far)}`;
  }

  function read(col: Column, other: Column, mode: Mode): string {
    const isFF = Math.abs(col.crop - 1) < 1e-6;
    const name = capitalize(phrase(col));
    const parts: string[] = [];
    if (isFF) {
      parts.push(`${name} à ${f.fmt(col.f)}${NB}mm ${f.fmtAperture(col.N)}${NB}: ${zone(col)} (hyperfocale ${f.fmtDist(col.hyper)}).`);
    } else {
      parts.push(`${name} à ${f.fmt(col.f)}${NB}mm ${f.fmtAperture(col.N)} cadre comme un ${f.fmt(col.fEq, col.fEq >= 10 ? 2 : 3)}${NB}mm et a, pour la profondeur de champ, la netteté d'un 24${NB}×${NB}36 à ${f.fmtAperture(col.NEq)}${NB}: ${zone(col)}.`);
    }
    // À focale, ouverture et distance égales, PdC ∝ c ∝ 1/k : k fois plus courte (k > 1) ou 1/k fois plus longue (k < 1)
    if (mode === 'focal' && !isFF && Math.abs(focalGap(col, other)) < EQ_TOL) {
      parts.push(col.crop > 1
        ? `À focale réelle égale, l'image est recadrée (facteur ${f.fmt(col.crop, 2)}) et la zone nette est environ ${f.fmt(col.crop, 2)} fois plus courte, car le cercle de confusion est plus petit.`
        : `À focale réelle égale, le cadre est plus large (facteur ${f.fmt(col.crop, 2)}) et la zone nette environ ${f.fmt(1 / col.crop, 2)} fois plus longue, car le cercle de confusion est plus grand.`);
    }
    if (Number.isFinite(col.dist)) parts.push(`Fond à l'infini flouté sur ${f.fmtPct(col.bgBlurPct)} de la hauteur d'image.`);
    if (col.diffraction) parts.push(`À ${f.fmtAperture(col.N)}, la diffraction commence à adoucir l'image sur ce capteur.`);
    if (col.sensor.id === 'phone') parts.push(`Le flou des « modes portrait » des téléphones est logiciel${NB}: ici, l'optique seule.`);
    return parts.join(' ');
  }

  // Règles (spec §4.5) : « à cadrage égal » seulement si les cadrages sont égaux, « à focale réelle égale »
  // seulement en mode « même focale réelle » ; au-delà de 5 % d'écart de cadrage, pas de comparaison des PdC.
  function compare(a: Column, b: Column, mode: Mode): string {
    const ea = a.extent, eb = b.extent;
    const bothInf = !Number.isFinite(ea) && !Number.isFinite(eb);
    let ratio: string;
    if (bothInf) ratio = `les deux sont nets jusqu'à l'infini, à partir de ${f.fmtDist(a.near)} pour A et de ${f.fmtDist(b.near)} pour B`;
    else if (!Number.isFinite(eb)) ratio = 'B est net jusqu\'à l\'infini, pas A';
    else if (!Number.isFinite(ea)) ratio = 'A est net jusqu\'à l\'infini, pas B';
    else {
      const r = eb / ea;
      ratio = Math.abs(r - 1) < 0.02 ? 'A et B ont la même profondeur de champ' : r >= 1 ? `B a ${f.fmt(r, 2)} fois plus de profondeur de champ que A` : `A a ${f.fmt(1 / r, 2)} fois plus de profondeur de champ que B`;
    }
    // Explication après le rapport : « : » en temps normal, phrase à part quand les deux vont à l'infini (un seul « : »)
    const explain = (expl: string): string => (bothInf ? `. ${capitalize(expl)}` : `${NB}: ${expl}`);
    const equiv = `ce qui compte, c'est l'ouverture équivalente pour la profondeur de champ, ${f.fmtAperture(a.NEq)} contre ${f.fmtAperture(b.NEq)}.`;
    const coc = `la différence vient du cercle de confusion (${f.fmt(a.sensor.cocDisplay, 2)} contre ${f.fmt(b.sensor.cocDisplay, 2)}${NB}mm), pas du capteur lui-même.`;
    const noCompare = `la comparaison des profondeurs de champ n'a pas de sens ici${NB}; rapprocher les focales.`;

    const fg = framingGap(b, a), gapTxt = `écart ${f.fmtPct(Math.abs(fg))}`;
    const framingEq = Math.abs(fg) < EQ_TOL, framingClose = Math.abs(fg) < FRAMING_TOL;

    // Mêmes réglages, B déplacé pour garder le cadrage d'A : PdC ∝ c·d² ∝ (1/k)·k², donc k fois plus longue
    if (mode === 'cadrage' && Number.isFinite(a.dist) && Math.abs(b.dist / a.dist - 1) > EQ_TOL) {
      const k = b.dist / a.dist, kt = f.fmt(k, 2);
      return `À cadrage égal, B se plaçant à ${f.fmtDist(b.dist)} au lieu de ${f.fmtDist(a.dist)} avec les mêmes réglages, ${ratio}${explain(`la distance est ${kt} fois plus grande et le cercle de confusion ${kt} fois plus petit, donc une profondeur de champ ${kt} fois plus longue (et une perspective différente)`)}.`;
    }
    if ((mode === 'focal' || mode === 'cadrage') && !framingEq) return `À focale réelle égale (cadrages différents), ${ratio}${explain(coc)}`;
    // Même cadrage (ou même focale sur deux capteurs identiques, donc même cadrage)
    if (!framingClose) return `Cadrages différents (${gapTxt})${NB}: ${noCompare}`;
    const head = framingEq ? 'À cadrage égal' : `À cadrage presque égal (${gapTxt})`;
    return `${head}, ${ratio}${explain(equiv)}`;
  }

  // Avertissement : l'ouverture demandée (ex. cible d'équivalence) n'existe pas en pratique
  const belowF1 = (N: number): string => `${f.fmtAperture(N)}${NB}: ouverture qui n'existe pas en pratique (en dessous de f/1).`;

  return { read, compare, belowF1 };
}
