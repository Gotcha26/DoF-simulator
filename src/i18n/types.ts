import type { Column, Mode } from '../core/nettete';
import type { Verdict, VitesseDerived } from '../core/vitesse';
import type { Format } from './format';

export type StringKey = keyof typeof import('./fr/strings').strings;

// Phrases composées (avec nombres formatés) : netteté (tâche 5), vitesse (tâche 12)
export interface Sentences {
  read(col: Column, other: Column, mode: Mode): string;
  compare(a: Column, b: Column, mode: Mode): string;
  belowF1(N: number): string;

  // Exposition : écart signé en IL, et comparaison quand les ouvertures réelles diffèrent ('' si écarts égaux)
  exposureDelta(delta: number): string;
  exposureCompare(a: Column, b: Column, da: number, db: number): string;

  // Volet Vitesse (les cellules du tableau sont composées par le composant à partir de ces formats)
  vitesseRead(der: VitesseDerived): string;
  vitesseVerdict(v: Verdict): string;
  shutterLabel(t: number): string;
  vitesseTravel(m: number): string;
  vitesseBlurPct(x: number): string;
  vitesseAngle(deg: number): string;
  vitesseBlurMm(mm: number): string;
  vitesseCross(sec: number): string;
  vitesseFocusNote(focus: number): string;
  vitesseFrameNote(over: number[]): string;
  vitesseShootIn(sec: number): string;
}

export interface Locale {
  id: string;
  label: string;
  tag: string;
  strings: Record<StringKey, string>;
  sentences(f: Format): Sentences;
}
