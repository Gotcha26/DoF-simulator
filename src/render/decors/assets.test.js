import { statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { DECOR_FILES } from './assets';

test.each(['galerie', 'parc'])('%s : fichiers présents, 15 Mo au plus', (id) => {
  const total = DECOR_FILES[id].reduce((n, f) => n + statSync(`public/${f}`).size, 0);
  expect(total).toBeGreaterThan(0);
  expect(total).toBeLessThanOrEqual(15_000_000);
});
