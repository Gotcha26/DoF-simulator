import type { Column, Mode } from '../core/nettete';
import type { Verdict, VitesseDerived, VitesseMoto } from '../core/vitesse';
import type { Format } from './format';

export type StringKey = keyof typeof import('./fr/strings').strings;

/** Cellules formatées d'une ligne du tableau Vitesse (et étiquette de la vue de dessus) */
export interface VitesseCells {
  dist: string;
  travel: string;
  angle: string;
  blur: string;
  cross: string;
  top: string;
}

// Phrases composées (avec nombres formatés) : netteté (tâche 5), vitesse (tâche 12)
export interface Sentences {
  read(col: Column, other: Column, mode: Mode): string;
  compare(a: Column, b: Column, mode: Mode): string;
  belowF1(N: number): string;

  // Volet Vitesse
  vitesseRead(der: VitesseDerived): string;
  verdict(v: Verdict): string;
  shutterLabel(t: number): string;
  vitesseTravel(m: number): string;
  vitesseBlurPct(x: number): string;
  vitesseCells(m: VitesseMoto): VitesseCells;
  vitesseFocusNote(focus: number): string;
  vitesseFrameNote(over: number[]): string;
  shootIn(sec: number): string;
}

export interface Locale {
  id: string;
  label: string;
  tag: string;
  strings: Record<StringKey, string>;
  sentences(f: Format): Sentences;
}
