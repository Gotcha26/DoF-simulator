// Types de la copie figée de l'ancienne analyse (analyse-avant.js)
export interface NoteAvant { lvl: string; ico: string; title: string; text: string }
export function analyseAvant(
  SIM: unknown,
  st: Record<string, unknown>,
): (r: Record<string, unknown>, t: number) => NoteAvant[];
