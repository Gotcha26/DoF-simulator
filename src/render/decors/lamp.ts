/* =====================================================================
   Modèle de lampadaire, partagé par les décors : verre et ampoule réglés.
   ===================================================================== */
import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import * as THREE from 'three';

/** Lampadaire prêt à recopier, et position de son ampoule. */
export function useLampModel(): { lamp: THREE.Object3D; bulb: THREE.Vector3 } {
  const { scene } = useGLTF('assets/models/street_lamp_01/street_lamp_01.gltf');
  const { lamp, bulb } = useMemo(() => {
    const lamp = scene.clone(true);
    const bulb = new THREE.Vector3(0, 3.3, 0);
    lamp.updateMatrixWorld(true);
    lamp.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const mat = (mesh.material as THREE.MeshPhysicalMaterial).clone();
      mesh.material = mat;
      if (mat.name.endsWith('_glass')) {
        mat.transmission = 0;
        mat.transparent = true;
        mat.opacity = 0.18;
        mat.depthWrite = false;
      }
      if (mat.name.endsWith('_bulb')) {
        new THREE.Box3().setFromObject(mesh).getCenter(bulb);
        mat.emissive = new THREE.Color(1, 0.7, 0.35);
        mat.emissiveIntensity = 12;
      }
    });
    return { lamp, bulb };
  }, [scene]);
  // R3F ne libère pas les objets passés en <primitive> : les matériaux clonés ci-dessus (partagés par
  // toutes les copies `lamp.clone(true)`) sont libérés au démontage. Les géométries, elles, restent
  // celles du cache de useGLTF : les libérer forcerait un nouvel envoi au GPU à chaque remontage.
  useEffect(
    () => () =>
      lamp.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) (mesh.material as THREE.Material).dispose();
      }),
    [lamp],
  );
  return { lamp, bulb };
}
