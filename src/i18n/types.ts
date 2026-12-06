import type { Column, Mode } from '../core/nettete';
import type { Format } from './format';

export type StringKey = keyof typeof import('./fr/strings').strings;

// Phrases composées (avec nombres formatés) : netteté (tâche 5) ; la vitesse s'y ajoutera à la tâche 12
export interface Sentences {
  read(col: Column, other: Column, mode: Mode): string;
  compare(a: Column, b: Column, mode: Mode): string;
  belowF1(N: number): string;
}

export interface Locale {
  id: string;
  label: string;
  tag: string;
  strings: Record<StringKey, string>;
  sentences(f: Format): Sentences;
}
