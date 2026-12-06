import { describe, expect, test } from 'vitest';
import { MAX_SUBJECT_DIST, SUBJECTS, renderDistance } from './catalog';

describe('renderDistance', () => {
  test.each(SUBJECTS.map((s) => [s.id, s.minDist] as const))(
    'sous la distance minimale : %s rendu à %s m',
    (id, minDist) => {
      expect(renderDistance(id, 0.3)).toBe(minDist);
      expect(renderDistance(id, minDist / 2)).toBe(minDist);
    },
  );

  test('2 m : inchangé', () => {
    expect(renderDistance('buste', 2)).toBe(2);
  });

  test('au-delà de 40 m, ou à l\'infini : 40 m', () => {
    expect(MAX_SUBJECT_DIST).toBe(40);
    expect(renderDistance('buste', 100)).toBe(40);
    expect(renderDistance('echiquier', Infinity)).toBe(40);
  });

  test('NaN : distance minimale du sujet', () => {
    expect(renderDistance('tete', NaN)).toBe(0.4);
  });
});
