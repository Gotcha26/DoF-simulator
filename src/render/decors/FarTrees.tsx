/* =====================================================================
   Arbres lointains : images détourées, celles de l'onglet Vitesse.
   L'appareil ne tourne jamais : elles lui font toujours face.
   ===================================================================== */
import { useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { useTextures } from '../loaders';
import { FAR_TREES } from './assets';

export interface FarTree {
  x: number;
  z: number;
  height: number; // hauteur de l'image, en mètres
  sink: number; // part de la hauteur sous le sol : feuillage jusqu'à terre
  image: number; // rang dans FAR_TREES
  flip: boolean;
  tint: THREE.Color;
}

export function FarTrees({ trees }: { trees: FarTree[] }) {
  const maps = useTextures(FAR_TREES);
  const meshes = useMemo(
    () =>
      maps.map((map, image) => {
        map.colorSpace = THREE.SRGBColorSpace;
        map.anisotropy = 8;
        const list = trees.filter((t) => t.image === image);
        const img = map.image as { width: number; height: number };
        const mesh = new THREE.InstancedMesh(
          new THREE.PlaneGeometry(img.width / img.height, 1).translate(0, 0.5, 0),
          new THREE.MeshBasicMaterial({ map, alphaTest: 0.4, side: THREE.DoubleSide }),
          list.length,
        );
        const m = new THREE.Matrix4();
        list.forEach((t, i) => {
          m.makeScale(t.flip ? -t.height : t.height, t.height, 1).setPosition(t.x, -t.sink * t.height, t.z);
          mesh.setMatrixAt(i, m);
          mesh.setColorAt(i, t.tint);
        });
        mesh.computeBoundingSphere();
        return mesh;
      }),
    [maps, trees],
  );
  useEffect(
    () => () => {
      for (const mesh of meshes) {
        mesh.geometry.dispose();
        (mesh.material as THREE.Material).dispose();
        mesh.dispose();
      }
    },
    [meshes],
  );
  return meshes.map((mesh, i) => <primitive key={i} object={mesh} />);
}

/** Hasard reproductible : le décor est le même à chaque visite, et dans les deux scènes. */
export function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
