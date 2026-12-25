import { describe, expect, test } from 'vitest';
import * as THREE from 'three';
import { clampRadiance, createSkyDome, directionAt, shadowMapSize, skyRotation, sunDirection } from './light';

/** Image RVBA de 8 × 4 pixels, noire sauf les pixels donnés ([colonne, ligne, valeur]) ; ligne 0 = haut du ciel. */
function image(...pixels: [number, number, number][]): Float32Array {
  const data = new Float32Array(8 * 4 * 4);
  for (const [col, row, v] of pixels) data.fill(v, 4 * (row * 8 + col), 4 * (row * 8 + col) + 3);
  return data;
}

describe('sunDirection', () => {
  test('pixel le plus clair, convention équirectangulaire de three.js', () => {
    const phi = (6.5 / 8 - 0.5) * 2 * Math.PI, el = Math.PI / 8;
    const d = sunDirection(image([6, 1, 100], [2, 0, 5]), 8, 4);
    expect(d.x).toBeCloseTo(Math.cos(el) * Math.cos(phi));
    expect(d.y).toBeCloseTo(Math.sin(el));
    expect(d.z).toBeCloseTo(Math.cos(el) * Math.sin(phi));
  });

  test('soleil saturé sur deux pixels voisins : direction au milieu', () => {
    const d = sunDirection(image([5, 1, 100], [6, 1, 100]), 8, 4);
    expect(Math.atan2(d.z, d.x)).toBeCloseTo((6 / 8 - 0.5) * 2 * Math.PI);
  });

  test('soleil à cheval sur le raccord du panorama', () => {
    const d = sunDirection(image([0, 1, 100], [7, 1, 100]), 8, 4);
    expect(d.x).toBeLessThan(0);
    expect(d.z).toBeCloseTo(0);
  });

  test('image noire : direction finie, vers le haut', () => {
    expect(sunDirection(image(), 8, 4).toArray()).toEqual([0, 1, 0]);
  });
});

test('clampRadiance : plafonne sans changer la teinte', () => {
  const px = new Float32Array([100, 50, 25, 1]);
  clampRadiance(px, 10);
  expect([...px]).toEqual([10, 5, 2.5, 1]);
});

test('shadowMapSize : réduite sur une carte graphique limitée', () => {
  expect(shadowMapSize(16384)).toEqual([8192, 2048]);
  expect(shadowMapSize(4096)).toEqual([4096, 2048]);
});

test('le ciel se laisse cliquer', () => {
  const dome = createSkyDome(new THREE.Texture());
  const ray = new THREE.Raycaster(new THREE.Vector3(0, 1.5, 0), new THREE.Vector3(0, 0.5, -1).normalize());
  const [hit] = ray.intersectObject(dome);
  expect(hit.distance).toBeGreaterThan(100);
  expect(hit.distance).toBeLessThan(400);
});

test('skyRotation : le dôme tourné place le soleil à l\'azimut voulu', () => {
  const sun = sunDirection(image([6, 1, 100]), 8, 4);
  const dome = createSkyDome(new THREE.Texture());
  dome.rotation.y = skyRotation(sun, 55);
  dome.updateMatrixWorld();
  const placed = sun.clone().applyMatrix4(dome.matrixWorld);
  expect(placed.distanceTo(directionAt(55, Math.asin(sun.y)))).toBeCloseTo(0);
  expect(placed.x).toBeGreaterThan(0); // à droite de l'image
  expect(placed.z).toBeGreaterThan(0); // derrière l'appareil
});
