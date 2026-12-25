/* =====================================================================
   Lumière du jour d'un décor 3D : lecture du soleil dans un panorama,
   orientation, plafonnement, taille des ombres. Sans WebGL.
   Convention des panoramas (équirectangulaire de three.js) : la première
   ligne est le haut du ciel, la colonne u ∈ [0 ; 1] regarde vers
   (cos φ, sin φ) en (x, z), avec φ = (u − 0,5) × 2π.
   ===================================================================== */
import * as THREE from 'three';
import { SKY_RADIUS } from './layout';

const luminance = (d: Float32Array, p: number): number => 0.2126 * d[p] + 0.7152 * d[p + 1] + 0.0722 * d[p + 2];

/** Direction du soleil : moyenne, pondérée par la luminance, des pixels à 90 % au moins du maximum. */
export function sunDirection(data: Float32Array, w: number, h: number): THREE.Vector3 {
  let max = 0;
  for (let p = 0; p < data.length; p += 4) max = Math.max(max, luminance(data, p));
  const sum = new THREE.Vector3();
  if (max > 0) {
    for (let j = 0; j < h; j++) {
      const el = (0.5 - (j + 0.5) / h) * Math.PI;
      for (let i = 0; i < w; i++) {
        const l = luminance(data, 4 * (j * w + i));
        if (l < 0.9 * max) continue;
        const phi = ((i + 0.5) / w - 0.5) * 2 * Math.PI;
        sum.x += l * Math.cos(el) * Math.cos(phi);
        sum.y += l * Math.sin(el);
        sum.z += l * Math.cos(el) * Math.sin(phi);
      }
    }
  }
  return sum.lengthSq() > 0 ? sum.normalize() : new THREE.Vector3(0, 1, 0);
}

/** Direction à l'azimut donné (0° = derrière l'appareil, 90° = droite de l'image, 180° = en face) et à la hauteur donnée. */
export function directionAt(azimuthDeg: number, elevationRad: number): THREE.Vector3 {
  const a = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector3(Math.cos(elevationRad) * Math.sin(a), Math.sin(elevationRad), Math.cos(elevationRad) * Math.cos(a));
}

/** Rotation autour de y qui amène le soleil du panorama à l'azimut voulu. */
export function skyRotation(sun: THREE.Vector3, azimuthDeg: number): number {
  return Math.atan2(sun.z, sun.x) - Math.PI / 2 + THREE.MathUtils.degToRad(azimuthDeg);
}

/** Plafonne la lumière de chaque pixel (RVBA) à `max`, sans changer sa teinte. */
export function clampRadiance(data: Float32Array, max: number): void {
  for (let p = 0; p < data.length; p += 4) {
    const m = Math.max(data[p], data[p + 1], data[p + 2]);
    if (m <= max) continue;
    for (let c = 0; c < 3; c++) data[p + c] *= max / m;
  }
}

/** Taille de la carte d'ombres : grand côté le long de l'allée, dans la limite de la carte graphique. */
export function shadowMapSize(maxTexture: number): [number, number] {
  return [Math.min(8192, maxTexture), Math.min(2048, maxTexture)];
}

/** Dôme du ciel, vu de l'intérieur. Il écrit sa profondeur : le flou et le clic de mise au point la lisent. */
export function createSkyDome(texture: THREE.Texture): THREE.Mesh<THREE.SphereGeometry, THREE.MeshBasicMaterial> {
  const geometry = new THREE.SphereGeometry(SKY_RADIUS, 64, 32).scale(1, 1, -1);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ map: texture, fog: false }));
}
