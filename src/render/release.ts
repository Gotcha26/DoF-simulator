/* =====================================================================
   Libération des ressources d'un sujet ou d'un décor quitté.
   Les deux canevas (A et B) partagent le cache des chargeurs, donc les
   mêmes objets three.js : un fichier n'est libéré que lorsque plus aucun
   canevas ne l'utilise. La libération est reportée et annulée si le
   fichier est repris entre-temps (double montage du mode strict de React,
   retour rapide sur le même sujet).
   ===================================================================== */
import { useEffect } from 'react';
import type * as THREE from 'three';

/** Délai avant libération d'un fichier que plus aucun canevas n'utilise, en millisecondes. */
export const RELEASE_DELAY_MS = 1000;

interface Entry {
  count: number;
  release: () => void;
  timer?: ReturnType<typeof setTimeout>;
}

const entries = new Map<string, Entry>();

/**
 * Compte une utilisation de `key`. Renvoie la fonction qui la rend (sans effet au second appel).
 * Quand plus personne ne l'utilise, `release` (la dernière fournie pour cette clé) est appelée
 * après RELEASE_DELAY_MS, sauf si la clé est reprise d'ici là.
 */
export function retain(key: string, release: () => void): () => void {
  let entry = entries.get(key);
  if (!entry) {
    entry = { count: 0, release };
    entries.set(key, entry);
  }
  entry.release = release;
  if (entry.timer !== undefined) {
    clearTimeout(entry.timer);
    entry.timer = undefined;
  }
  entry.count++;
  const held = entry;
  let rendu = false;
  return () => {
    if (rendu) return;
    rendu = true;
    held.count--;
    if (held.count > 0) return;
    held.timer = setTimeout(() => {
      if (entries.get(key) !== held || held.count > 0) return;
      entries.delete(key);
      held.release();
    }, RELEASE_DELAY_MS);
  };
}

/**
 * Libère les ressources du fichier `key` quand plus aucun canevas ne l'utilise :
 * A et B partagent le cache des chargeurs, donc les mêmes objets three.js. La fonction retenue est
 * celle fournie avec `key` : quand un composant change de fichier sans être démonté (décor), l'ancien
 * est libéré avec sa propre fonction, pas avec celle du nouveau. Pour une même clé, les ressources
 * viennent du même cache : la fonction du premier rendu suffit.
 */
export function useReleaseOnLeave(key: string, release: () => void): void {
  useEffect(() => retain(key, release), [key]);
}

/** Libère des textures sur la carte graphique, et leur image décodée quand elle peut l'être (ImageBitmap). */
export function disposeTextures(textures: THREE.Texture[]): void {
  for (const texture of textures) {
    texture.dispose();
    const image = texture.image as { close?: () => void } | null | undefined;
    if (typeof image?.close === 'function') image.close();
  }
}

/** Libère géométries, matériaux et textures d'un graphe three.js, chacun une seule fois. */
export function disposeObject3D(root: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (mesh.geometry) geometries.add(mesh.geometry);
    if (!mesh.material) return;
    for (const material of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      materials.add(material);
      for (const value of Object.values(material)) {
        if ((value as THREE.Texture | null)?.isTexture) textures.add(value as THREE.Texture);
      }
    }
  });
  for (const geometry of geometries) geometry.dispose();
  for (const material of materials) material.dispose();
  disposeTextures([...textures]);
}
