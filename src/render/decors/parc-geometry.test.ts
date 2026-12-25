import { expect, test } from 'vitest';
import * as THREE from 'three';
import { treeGeometry } from './parc-geometry';

test('arbre : reproductible, différent selon la graine', () => {
  expect(treeGeometry(1).leaves).toEqual(treeGeometry(1).leaves);
  expect(treeGeometry(2).leaves).not.toEqual(treeGeometry(1).leaves);
});

test('arbre : tronc posé au sol, feuillage au-dessus de 2,6 m, 7 à 9 m de haut', () => {
  const { wood, leaves } = treeGeometry(1);
  const p = new THREE.Vector3();
  const heights = leaves.map((m) => p.setFromMatrixPosition(m).y);
  expect(Math.min(...heights)).toBeGreaterThan(2.6);
  wood.computeBoundingBox();
  expect(wood.boundingBox!.min.y).toBeCloseTo(0);
  const top = Math.max(wood.boundingBox!.max.y, ...heights);
  expect(top).toBeGreaterThan(6.5);
  expect(top).toBeLessThan(9);
});

test('arbre : rien que le tronc sous 2,6 m', () => {
  const pos = treeGeometry(3).wood.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) < 2.4) expect(Math.hypot(pos.getX(i), pos.getZ(i))).toBeLessThan(0.6);
  }
});
