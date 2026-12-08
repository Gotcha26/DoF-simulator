// Phrases de lecture des volets Netteté et Vitesse, en français.
// Port de simulateur-nettete/js/nettete-calc.js (lignes 81 et 91 à 148) et js/vitesse-calc.js ; le formatage passe par `f`.
import { EQ_TOL, FRAMING_TOL, focalGap, framingGap, type Column, type Mode } from '../../core/nettete';
import { FOCUS_N, SENSOR as V_SENSOR, SHUTTERS, type Verdict, type VitesseDerived } from '../../core/vitesse';
import { nearestIso } from '../../core/exposure';
import { NBSP as NB, type Format } from '../format';
import { thirdsText } from '../stops';
import type { CompB, Sentences, StringKey } from '../types';
import { strings } from './strings';

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function sentences(f: Format): Sentences {
  // Transtypage inévitable : les ids de SENSORS sont des `string` (Record<string, SensorDef>).
  // Garde : core/sensors.test.ts vérifie que chaque id de SENSORS et `custom` a sa clé `phrase`.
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
      parts.push(`À cadrage identique, ${phrase(col)} à ${f.fmt(col.f)}${NB}mm ${f.fmtAperture(col.N)} a, pour la profondeur de champ, le même rendu qu'un 24${NB}×${NB}36 avec un ${f.fmt(col.fEq, col.fEq >= 10 ? 2 : 3)}${NB}mm ouvert à ${f.fmtAperture(col.NEq)}.`);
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
      // Deux facteurs : la distance de mise au point (kd) et le cercle de confusion (kc) ; ils coïncident quand le sujet suit la mise au point
      const kd = b.dist / a.dist, kc = a.coc / b.coc;
      const follows = Math.abs(kd - kc) < EQ_TOL;
      const conclusion = follows ? `, donc une profondeur de champ ${f.fmt(kd, 2)} fois plus longue (et une perspective différente)` : '';
      return `À cadrage égal, B se plaçant à ${f.fmtDist(b.dist)} au lieu de ${f.fmtDist(a.dist)} avec les mêmes réglages, ${ratio}${explain(`la distance est ${f.fmt(kd, 2)} fois plus grande et le cercle de confusion ${f.fmt(kc, 2)} fois plus petit${conclusion}`)}.`;
    }
    if ((mode === 'focal' || mode === 'cadrage') && !framingEq) return `À focale réelle égale (cadrages différents), ${ratio}${explain(coc)}`;
    // Même cadrage (ou même focale sur deux capteurs identiques, donc même cadrage)
    if (!framingClose) return `Cadrages différents (${gapTxt})${NB}: ${noCompare}`;
    const head = framingEq ? 'À cadrage égal' : `À cadrage presque égal (${gapTxt})`;
    return `${head}, ${ratio}${explain(equiv)}`;
  }

  // Avertissement : l'ouverture demandée (ex. cible d'équivalence) n'existe pas en pratique
  const belowF1 = (N: number): string => `${f.fmtAperture(N)}${NB}: ouverture qui n'existe pas en pratique (en dessous de f/1).`;

  // Écart d'exposition : « +1,3 IL », « −2 IL », « 0 IL » sous 0,05 IL
  function exposureDelta(delta: number): string {
    const unit = `${NB}${strings['unit.il']}`;
    if (Math.abs(delta) < 0.05) return `0${unit}`;
    return `${delta > 0 ? '+' : '−'}${f.fmt(Math.abs(delta), 2)}${unit}`;
  }

  // Crans au tiers d'IL : « −1 1/3 IL » ; hors cran : décimales, comme exposureDelta
  function exposureStops(il: number): string {
    const crans = thirdsText(il);
    return crans === null ? exposureDelta(il) : `${crans}${NB}${strings['unit.il']}`;
  }

  // Correction de B et sa traduction : « −2 IL → ISO 1600 », vitesse ajoutée si elle a pris le relais
  function correctionValue(correction: number, iso: number, shutter: number | null): string {
    const isoTxt = `${strings['unit.iso']}${NB}${nearestIso(iso, 50)}`;
    return `${exposureStops(correction)} → ${isoTxt}${shutter === null ? '' : `, ${f.fmtShutter(shutter)}`}`;
  }

  // Ouvertures réelles différentes : B reçoit plus ou moins de lumière qu'A à vitesse et ISO identiques ;
  // si B est corrigé, la phrase dit comment
  function exposureCompare(a: Column, b: Column, da: number, db: number, comp?: CompB): string {
    if (Math.abs(da - db) < 0.1) return '';
    const il = strings['unit.il'];
    const diff = `${f.fmt(Math.abs(db - da), 2)}${NB}${il} ${db < da ? 'de moins' : 'de plus'}`;
    const base = `À vitesse et ISO identiques, B à ${f.fmtAperture(b.N)} reçoit ${diff} qu'A à ${f.fmtAperture(a.N)}${NB}: l'ouverture équivalente vaut pour la profondeur de champ, pas pour l'exposition.`;
    if (!comp || Math.abs(comp.correction) < 0.05) return base;
    const moyen = comp.shutterChanged ? 'par son ISO et sa vitesse' : 'par son ISO';
    const corr = `La correction de B (${exposureStops(comp.correction)})`;
    // « compense » seulement s'il ne reste rien ; sinon on dit où en est l'écart
    if (Math.abs(comp.remaining) < 0.05) return `${base} ${corr} le compense ${moyen}.`;
    const verbe = Math.abs(comp.remaining) < Math.abs(db - da) ? 'ramène' : 'porte';
    return `${base} ${corr}, ${moyen}, ${verbe} l'écart à ${exposureDelta(comp.remaining)}.`;
  }

  // ---------------------------------------------------------------------
  // Volet Vitesse : port de simulateur-nettete/js/vitesse-calc.js (shutterLabel, verdict,
  // fmtTravel, fmtBlurPct, readSentence) et des textes de js/vitesse.js (tableau, notes, déclencheur).

  const VERDICTS: Record<Verdict, string> = { sharp: 'nette', slight: 'légèrement filée', streak: 'filée' };
  const verdict = (v: Verdict): string => VERDICTS[v];

  // Étiquette nominale (1/125 s, 0,5 s, 1 s) si t est un cran de SHUTTERS, sinon repli sur fmtShutter
  function shutterLabel(t: number): string {
    const sh = SHUTTERS.find((x) => Math.abs(Math.log(t / x.t)) < 1e-9);
    if (!sh) return f.fmtShutter(t);
    return sh.label.replace(/"$/, '') + NB + 's';
  }

  // Distance parcourue. Métrique : en cm sous 1 m (« 2,8 cm »), en m au-delà (2 chiffres).
  // Impérial : en pouces sous 1 ft (2 chiffres), en pieds au-delà, selon les règles de fmtDist
  // (3 chiffres, 2 dès 10 ft, entier dès 100 ft).
  function fmtTravel(m: number): string {
    if (f.units === 'imperial') {
      const ft = m / 0.3048;
      if (ft < 1) return `${f.fmt(ft * 12, 2)}${NB}in`;
      if (ft >= 100) return `${Math.round(ft)}${NB}ft`;
      return `${f.fmt(ft, ft >= 10 ? 2 : 3)}${NB}ft`;
    }
    return m < 1 ? `${f.fmt(m * 100, 2)}${NB}cm` : `${f.fmt(m, 2)}${NB}m`;
  }
  // Flou en % de la largeur d'image, plafonné à « plus de 100 % » (la traînée dépasse le cadre)
  const fmtBlurPct = (x: number): string => (x > 1 ? `plus de 100${NB}%` : f.fmtPct(x));

  function vitesseRead(der: VitesseDerived): string {
    const m0 = der.motos[0], m2 = der.motos[2];
    const where = `${fmtBlurPct(m0.blurPct)} de la largeur d'image`;
    // Traînée plus large que le capteur : un nombre de mm (« 2900 mm ») ne parlerait plus
    const mm0 = m0.blurMm > V_SENSOR.w ? 'plus que la largeur du capteur' : `${f.fmt(m0.blurMm, 2)}${NB}mm sur le capteur`;
    const near = m0.verdict === 'sharp' ? `est nette (${where}, ${mm0})`
      : m0.verdict === 'slight' ? `file légèrement sur ${where} (${mm0})`
      : `file sur ${where} (${mm0})`;
    const freezeLabel = der.freeze.exact && der.freeze.t !== null ? shutterLabel(der.freeze.t) : `moins de 1/4000${NB}s`;
    // « dix fois » en dur : ROADS[2] / ROADS[0] = 50 m / 5 m = 10 (un test casse si ROADS change)
    const parts = [
      `À ${shutterLabel(der.t)} et ${f.fmt(der.f)}${NB}mm, la moto à ${f.fmtDist(m0.d)} ${near}, celle à ${f.fmtDist(m2.d)} est ${verdict(m2.verdict)} (${f.fmt(m2.blurMm, 2)}${NB}mm)${NB}: dix fois plus loin, dix fois moins de flou.`,
      `Les trois parcourent ${fmtTravel(m0.travelM)} pendant la pose, mais l'angle balayé vaut ${f.fmt(m0.angleDeg, 2)}° à ${f.fmtDist(m0.d)} contre ${f.fmt(m2.angleDeg, 2)}° à ${f.fmtDist(m2.d)}.`,
      m0.verdict === 'sharp' ? `La moto proche est nette${NB}: le flou reste sous le cercle de confusion.` : `Pour figer la moto proche, il faudrait ${freezeLabel}.`,
    ];
    return parts.join(' ');
  }

  // Formats des cellules du tableau et des étiquettes de la vue de dessus (la ligne est composée par le composant)
  const vitesseAngle = (deg: number): string => `${f.fmt(deg, 2)}°`;
  const vitesseBlurMm = (mm: number): string => `${f.fmt(mm, 2)}${NB}mm`;
  const vitesseCross = (sec: number): string => `${f.fmt(sec, 2)}${NB}s`;

  const vitesseFocusNote = (focus: number): string =>
    `Mise au point à l'hyperfocale à ${f.fmtAperture(FOCUS_N)} (${f.fmtDist(focus)}). Le flou de mise au point est ignoré ici${NB}: seul le mouvement floute.`;

  // Motos plus larges que le viseur (distances des routes concernées)
  function vitesseFrameNote(over: number[]): string {
    if (over.length === 0) return '';
    if (over.length === 1) return `À cette focale, la moto à ${f.fmtDist(over[0])} déborde du cadre${NB}: seules les deux autres sont entièrement visibles.`;
    if (over.length === 2) return `À cette focale, les motos à ${f.fmtDist(over[0])} et ${f.fmtDist(over[1])} débordent du cadre${NB}: seule la plus lointaine est entièrement visible.`;
    return 'À cette focale, les trois motos débordent du cadre.';
  }

  // Compte à rebours du déclencheur (attente du prochain alignement)
  const vitesseShootIn = (sec: number): string => `Déclenche dans ${sec}${NB}s`;

  return {
    read, compare, belowF1, exposureDelta, exposureCompare, exposureStops, correctionValue,
    vitesseRead, vitesseVerdict: verdict, shutterLabel,
    vitesseTravel: fmtTravel, vitesseBlurPct: fmtBlurPct, vitesseAngle, vitesseBlurMm, vitesseCross,
    vitesseFocusNote, vitesseFrameNote, vitesseShootIn,
  };
}
