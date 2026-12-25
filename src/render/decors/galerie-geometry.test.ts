import { expect, test } from 'vitest';
import { archGeometry, columnGeometry } from './galerie-geometry';

test('colonne : base au sol, 3,2 m de haut', () => {
  const g = columnGeometry();
  g.computeBoundingBox();
  expect(g.boundingBox!.min.y).toBeCloseTo(0);
  expect(g.boundingBox!.max.y).toBeCloseTo(3.2);
});

test('arche : posée sur les colonnes, longue d’une travée, ouverte en son milieu', () => {
  const g = archGeometry(4);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!;
  expect(min.y).toBeCloseTo(3.2);
  expect(max.z).toBeCloseTo(0);
  expect(min.z).toBeCloseTo(-4);
  // aucun sommet dans l'ouverture : à mi-travée, la pierre commence au-dessus de 4 m
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) + 2) < 0.5) expect(p.getY(i)).toBeGreaterThan(4);
});
