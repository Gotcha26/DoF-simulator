// Reading sentences of the Sharpness and Speed panes, in English.
// Same trigger rules and structure as fr/sentences.ts; number formatting goes through `f`.
import { EQ_TOL, FRAMING_TOL, focalGap, framingGap, type Column, type Mode } from '../../core/nettete';
import { FOCUS_N, SENSOR as V_SENSOR, SHUTTERS, type Verdict, type VitesseDerived } from '../../core/vitesse';
import { nearestIso } from '../../core/exposure';
import { NBSP as NB, type Format } from '../format';
import { thirdsText } from '../stops';
import type { CompB, Sentences, StringKey } from '../types';
import { strings } from './strings';

const capitalize = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export function sentences(f: Format): Sentences {
  // Unavoidable cast: SENSORS ids are `string`. Guard: locales.test.ts checks every id and `custom` has its `phrase` key.
  const phrase = (col: Column): string => strings[`sensor.${col.sensor.id}.phrase` as StringKey];

  function zone(col: Column): string {
    return col.far === Infinity ? `sharp from ${f.fmtDist(col.near)} to infinity` : `sharp from ${f.fmtDist(col.near)} to ${f.fmtDist(col.far)}`;
  }

  function read(col: Column, other: Column, mode: Mode): string {
    const isFF = Math.abs(col.crop - 1) < 1e-6;
    const name = capitalize(phrase(col));
    const parts: string[] = [];
    if (isFF) {
      parts.push(`${name} at ${f.fmt(col.f)}${NB}mm ${f.fmtAperture(col.N)}: ${zone(col)} (hyperfocal ${f.fmtDist(col.hyper)}).`);
    } else {
      parts.push(`At identical framing, ${phrase(col)} at ${f.fmt(col.f)}${NB}mm ${f.fmtAperture(col.N)} has, for depth of field, the same rendering as a 24${NB}×${NB}36 with a ${f.fmt(col.fEq, col.fEq >= 10 ? 2 : 3)}${NB}mm lens at ${f.fmtAperture(col.NEq)}.`);
    }
    // At equal focal length, aperture and distance, DoF ∝ c ∝ 1/k: k times shorter (k > 1) or 1/k times longer (k < 1)
    if (mode === 'focal' && !isFF && Math.abs(focalGap(col, other)) < EQ_TOL) {
      parts.push(col.crop > 1
        ? `At the same real focal length, the image is cropped (factor ${f.fmt(col.crop, 2)}) and the sharp zone is about ${f.fmt(col.crop, 2)} times shorter, because the circle of confusion is smaller.`
        : `At the same real focal length, the frame is wider (factor ${f.fmt(col.crop, 2)}) and the sharp zone about ${f.fmt(1 / col.crop, 2)} times longer, because the circle of confusion is larger.`);
    }
    if (Number.isFinite(col.dist)) parts.push(`Background at infinity blurred over ${f.fmtPct(col.bgBlurPct)} of the image height.`);
    if (col.diffraction) parts.push(`At ${f.fmtAperture(col.N)}, diffraction starts to soften the image on this sensor.`);
    if (col.sensor.id === 'phone') parts.push(`The blur of phone "portrait modes" is software-made: here, optics only.`);
    return parts.join(' ');
  }

  // Rules: "at equal framing" only if the framings are equal, "at the same real focal length"
  // only in "same real focal length" mode; beyond 5 % framing gap, no DoF comparison.
  function compare(a: Column, b: Column, mode: Mode): string {
    const ea = a.extent, eb = b.extent;
    const bothInf = !Number.isFinite(ea) && !Number.isFinite(eb);
    let ratio: string;
    if (bothInf) ratio = `both are sharp to infinity, from ${f.fmtDist(a.near)} for A and from ${f.fmtDist(b.near)} for B`;
    else if (!Number.isFinite(eb)) ratio = 'B is sharp to infinity, A is not';
    else if (!Number.isFinite(ea)) ratio = 'A is sharp to infinity, B is not';
    else {
      const r = eb / ea;
      ratio = Math.abs(r - 1) < 0.02 ? 'A and B have the same depth of field' : r >= 1 ? `B has ${f.fmt(r, 2)} times more depth of field than A` : `A has ${f.fmt(1 / r, 2)} times more depth of field than B`;
    }
    // Explanation after the ratio: ": " normally, a separate sentence when both go to infinity (a single ":")
    const explain = (expl: string): string => (bothInf ? `. ${capitalize(expl)}` : `: ${expl}`);
    const equiv = `what matters is the equivalent aperture for depth of field, ${f.fmtAperture(a.NEq)} versus ${f.fmtAperture(b.NEq)}.`;
    const coc = `the difference comes from the circle of confusion (${f.fmt(a.sensor.cocDisplay, 2)} versus ${f.fmt(b.sensor.cocDisplay, 2)}${NB}mm), not from the sensor itself.`;
    const noCompare = `comparing depths of field makes no sense here; bring the focal lengths closer.`;

    const fg = framingGap(b, a), gapTxt = `${f.fmtPct(Math.abs(fg))} gap`;
    const framingEq = Math.abs(fg) < EQ_TOL, framingClose = Math.abs(fg) < FRAMING_TOL;

    // Same settings, B moved to keep A's framing: DoF ∝ c·d² ∝ (1/k)·k², so k times longer
    if (mode === 'cadrage' && Number.isFinite(a.dist) && Math.abs(b.dist / a.dist - 1) > EQ_TOL) {
      // Two factors: focus distance (kd) and circle of confusion (kc); they match when the subject follows the focus
      const kd = b.dist / a.dist, kc = a.coc / b.coc;
      const follows = Math.abs(kd - kc) < EQ_TOL;
      const conclusion = follows ? `, hence a depth of field ${f.fmt(kd, 2)} times longer (and a different perspective)` : '';
      return `At equal framing, with B placed at ${f.fmtDist(b.dist)} instead of ${f.fmtDist(a.dist)} with the same settings, ${ratio}${explain(`the distance is ${f.fmt(kd, 2)} times greater and the circle of confusion ${f.fmt(kc, 2)} times smaller${conclusion}`)}.`;
    }
    if ((mode === 'focal' || mode === 'cadrage') && !framingEq) return `At the same real focal length (different framings), ${ratio}${explain(coc)}`;
    // Same framing (or same focal length on two identical sensors, hence same framing)
    if (!framingClose) return `Different framings (${gapTxt}): ${noCompare}`;
    const head = framingEq ? 'At equal framing' : `At nearly equal framing (${gapTxt})`;
    return `${head}, ${ratio}${explain(equiv)}`;
  }

  // Warning: the requested aperture (e.g. equivalence target) does not exist in practice
  const belowF1 = (N: number): string => `${f.fmtAperture(N)}: an aperture that does not exist in practice (below f/1).`;

  // Exposure difference: "+1.3 EV", "−2 EV", "0 EV" under 0.05 EV
  function exposureDelta(delta: number): string {
    const unit = `${NB}${strings['unit.il']}`;
    if (Math.abs(delta) < 0.05) return `0${unit}`;
    return `${delta > 0 ? '+' : '−'}${f.fmt(Math.abs(delta), 2)}${unit}`;
  }

  // Third-stop clicks written as on a camera: "−1 1/3 EV"; otherwise decimals, like exposureDelta
  function exposureStops(il: number): string {
    const clicks = thirdsText(il);
    return clicks === null ? exposureDelta(il) : `${clicks}${NB}${strings['unit.il']}`;
  }

  // B's compensation and how it is applied: "−2 EV → ISO 1600", plus the shutter speed if it took over
  function correctionValue(correction: number, iso: number, shutter: number | null): string {
    const isoTxt = `${strings['unit.iso']}${NB}${nearestIso(iso, 50)}`;
    return `${exposureStops(correction)} → ${isoTxt}${shutter === null ? '' : `, ${f.fmtShutter(shutter)}`}`;
  }

  // Different real apertures: B receives more or less light than A at the same shutter speed and ISO;
  // if B is compensated, the sentence says how
  function exposureCompare(a: Column, b: Column, da: number, db: number, comp?: CompB): string {
    if (Math.abs(da - db) < 0.1) return '';
    const ev = strings['unit.il'];
    const diff = `${f.fmt(Math.abs(db - da), 2)}${NB}${ev} ${db < da ? 'less' : 'more'} light`;
    const base = `At the same shutter speed and ISO, B at ${f.fmtAperture(b.N)} receives ${diff} than A at ${f.fmtAperture(a.N)}: the equivalent aperture applies to depth of field, not to exposure.`;
    if (!comp || Math.abs(comp.correction) < 0.05) return base;
    const means = comp.shutterChanged ? 'through its ISO and shutter speed' : 'through its ISO';
    const corr = `B's exposure compensation (${exposureStops(comp.correction)})`;
    // "offsets" only when nothing is left; otherwise say where the difference stands
    if (Math.abs(comp.remaining) < 0.05) return `${base} ${corr} offsets it ${means}.`;
    const verb = Math.abs(comp.remaining) < Math.abs(db - da) ? 'brings the difference down to' : 'takes the difference to';
    return `${base} ${corr}, ${means}, ${verb} ${exposureDelta(comp.remaining)}.`;
  }

  // ---------------------------------------------------------------------
  // Speed pane: shutterLabel, verdict, travel, blur %, reading sentence, table and notes.

  const VERDICTS: Record<Verdict, string> = { sharp: 'sharp', slight: 'slightly streaked', streak: 'streaked' };
  const verdict = (v: Verdict): string => VERDICTS[v];

  // Nominal label (1/125 s, 0.5 s, 1 s) if t is one of SHUTTERS, otherwise fall back to fmtShutter
  function shutterLabel(t: number): string {
    const sh = SHUTTERS.find((x) => Math.abs(Math.log(t / x.t)) < 1e-9);
    if (!sh) return f.fmtShutter(t);
    return sh.label.replace(/"$/, '') + NB + 's';
  }

  // Distance travelled. Metric: in cm under 1 m ("2.8 cm"), in m beyond (2 digits).
  // Imperial: in inches under 1 ft (2 digits), in feet beyond, following fmtDist rules.
  function fmtTravel(m: number): string {
    if (f.units === 'imperial') {
      const ft = m / 0.3048;
      if (ft < 1) return `${f.fmt(ft * 12, 2)}${NB}in`;
      if (ft >= 100) return `${Math.round(ft)}${NB}ft`;
      return `${f.fmt(ft, ft >= 10 ? 2 : 3)}${NB}ft`;
    }
    return m < 1 ? `${f.fmt(m * 100, 2)}${NB}cm` : `${f.fmt(m, 2)}${NB}m`;
  }
  // Blur as % of image width, capped at "more than 100 %" (the streak exceeds the frame)
  const fmtBlurPct = (x: number): string => (x > 1 ? `more than 100${NB}%` : f.fmtPct(x));

  function vitesseRead(der: VitesseDerived): string {
    const m0 = der.motos[0], m2 = der.motos[2];
    const where = `${fmtBlurPct(m0.blurPct)} of the image width`;
    // Streak wider than the sensor: a mm number ("2900 mm") would no longer be meaningful
    const mm0 = m0.blurMm > V_SENSOR.w ? 'more than the sensor width' : `${f.fmt(m0.blurMm, 2)}${NB}mm on the sensor`;
    const near = m0.verdict === 'sharp' ? `is sharp (${where}, ${mm0})`
      : m0.verdict === 'slight' ? `streaks slightly over ${where} (${mm0})`
      : `streaks over ${where} (${mm0})`;
    const freezeLabel = der.freeze.exact && der.freeze.t !== null ? shutterLabel(der.freeze.t) : `less than 1/4000${NB}s`;
    // "ten times" hard-coded: ROADS[2] / ROADS[0] = 50 m / 5 m = 10 (a test breaks if ROADS changes)
    const parts = [
      `At ${shutterLabel(der.t)} and ${f.fmt(der.f)}${NB}mm, the motorcycle at ${f.fmtDist(m0.d)} ${near}, the one at ${f.fmtDist(m2.d)} is ${verdict(m2.verdict)} (${f.fmt(m2.blurMm, 2)}${NB}mm): ten times farther, ten times less blur.`,
      `All three travel ${fmtTravel(m0.travelM)} during the exposure, but the angle swept is ${f.fmt(m0.angleDeg, 2)}° at ${f.fmtDist(m0.d)} versus ${f.fmt(m2.angleDeg, 2)}° at ${f.fmtDist(m2.d)}.`,
      m0.verdict === 'sharp' ? `The near motorcycle is sharp: the blur stays below the circle of confusion.` : `To freeze the near motorcycle, you would need ${freezeLabel}.`,
    ];
    return parts.join(' ');
  }

  // Table cell and top-view label formats (the line is composed by the component)
  const vitesseAngle = (deg: number): string => `${f.fmt(deg, 2)}°`;
  const vitesseBlurMm = (mm: number): string => `${f.fmt(mm, 2)}${NB}mm`;
  const vitesseCross = (sec: number): string => `${f.fmt(sec, 2)}${NB}s`;

  const vitesseFocusNote = (focus: number): string =>
    `Focus set to the hyperfocal distance at ${f.fmtAperture(FOCUS_N)} (${f.fmtDist(focus)}). Focus blur is ignored here: only motion blurs.`;

  // Motorcycles wider than the viewfinder (distances of the roads concerned)
  function vitesseFrameNote(over: number[]): string {
    if (over.length === 0) return '';
    if (over.length === 1) return `At this focal length, the motorcycle at ${f.fmtDist(over[0])} overflows the frame: only the other two are fully visible.`;
    if (over.length === 2) return `At this focal length, the motorcycles at ${f.fmtDist(over[0])} and ${f.fmtDist(over[1])} overflow the frame: only the farthest one is fully visible.`;
    return 'At this focal length, all three motorcycles overflow the frame.';
  }

  // Shutter countdown (waiting for the next alignment)
  const vitesseShootIn = (sec: number): string => `Shooting in ${sec}${NB}s`;

  return {
    read, compare, belowF1, exposureDelta, exposureCompare, exposureStops, correctionValue,
    vitesseRead, vitesseVerdict: verdict, shutterLabel,
    vitesseTravel: fmtTravel, vitesseBlurPct: fmtBlurPct, vitesseAngle, vitesseBlurMm, vitesseCross,
    vitesseFocusNote, vitesseFrameNote, vitesseShootIn,
  };
}
