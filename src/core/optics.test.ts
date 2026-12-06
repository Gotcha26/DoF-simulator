import { describe, expect, test } from 'vitest';
import * as O from './optics';
import { OPTICS_CASES } from './optics.cases';

describe('optique : cas figés', () => {
  test.each(OPTICS_CASES)('$name', c => {
    const got = c.run(O);
    if (c.expect === Infinity) {
      expect(got).toBe(Infinity);
    } else {
      expect(Number.isFinite(got)).toBe(true);
      expect(Math.abs(got - c.expect)).toBeLessThanOrEqual(c.tol);
    }
  });
});

test('dof à s = Infinity ne produit pas de NaN', () => {
  const r = O.dof(Infinity, 50, 5.6, 0.03);
  expect(Number.isFinite(r.near)).toBe(true);
  expect(Number.isFinite(r.hyper)).toBe(true);
  expect(r.far).toBe(Infinity);
});
