import type { Format } from './format';

export type StringKey = keyof typeof import('./fr/strings').strings;

// Phrases composées (avec nombres formatés) ; vide ici, rempli aux tâches 5 (netteté) puis 12 (vitesse)
export interface Sentences {}

export interface Locale {
  id: string;
  label: string;
  tag: string;
  strings: Record<StringKey, string>;
  sentences(f: Format): Sentences;
}
