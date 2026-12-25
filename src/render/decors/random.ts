/** Hasard reproductible, entre 0 et 1 : le décor est le même à chaque visite, et dans les deux scènes. */
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
