/* =====================================================================
   Matières des décors 3D : textures répétées à leur taille réelle. La
   répétition est inscrite dans les coordonnées des géométries, en mètres
   (metricUV) : une même texture sert à plusieurs objets.
   ===================================================================== */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTextures } from '../loaders';
import type { SurfaceMaps } from './assets';

/** Coordonnées de texture en mètres, projetées selon la face dominante ; `tile` : côté du motif, en mètres. */
export function metricUV(geometry: THREE.BufferGeometry, tile: number): THREE.BufferGeometry {
  const pos = geometry.getAttribute('position'), nor = geometry.getAttribute('normal');
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = [pos.getX(i), pos.getY(i), pos.getZ(i)];
    const [nx, ny, nz] = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
    const [u, v] = ny >= nx && ny >= nz ? [x, -z] : nx >= nz ? [z, y] : [x, y];
    uv[2 * i] = u / tile;
    uv[2 * i + 1] = v / tile;
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

/** Matière tirée d'un jeu de cartes ; libérée au démontage (ses textures appartiennent à useTextures). */
export function useSurface(maps: SurfaceMaps, params: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  const urls = useMemo(() => Object.values(maps) as string[], [maps]);
  const [map, normalMap, arm] = useTextures(urls);
  const material = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    for (const t of [map, normalMap, arm]) {
      if (!t) continue;
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 16;
      t.needsUpdate = true;
    }
    return new THREE.MeshStandardMaterial({ map, normalMap, roughness: arm ? 1 : 0.9, roughnessMap: arm ?? null, ...params });
    // `params` : valeurs constantes écrites dans le décor, lues à la création seulement
  }, [map, normalMap, arm]);
  useEffect(() => () => material.dispose(), [material]);
  return material;
}
