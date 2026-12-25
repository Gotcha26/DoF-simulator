/* =====================================================================
   Décor panoramique : photo HDR sur un dôme, allée de lampadaires,
   guirlandes et ombre de contact sous le sujet.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo } from 'react';
import { useThree } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import type { PanoramaDecorDef } from '../catalog';
import { useHDR } from '../loaders';
import { SUBJECT_Z } from '../rig';
import { useLampModel } from './lamp';

const LAMP_Z = [-3, -8, -13, -18, -23, -28, -34, -40, -47, -55, -64, -74];
const LAMP_X = 1.5;
const glowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 9, 4) });

/** Allée de lampadaires : c'est elle qui donne « quelque chose sur une distance ». */
function Lamps({ light }: { light: number }) {
  const { lamp, bulb } = useLampModel();
  // Une copie par emplacement, créée une seule fois : recopier à chaque rendu React (un clic de mise
  // au point, par exemple) remplaçait les objets avant que three.js ait recalculé leur position ; la
  // copie neuve restait à l'origine, dans l'appareil, et le clic suivant touchait ce poteau à 4 cm.
  const copies = useMemo(
    () => new Map(LAMP_Z.flatMap((z) => [-LAMP_X, LAMP_X].map((x) => [`${x}:${z}`, lamp.clone(true)] as const))),
    [lamp],
  );

  return (
    <group>
      {LAMP_Z.flatMap((z) =>
        [-LAMP_X, LAMP_X].map((x) => (
          <group key={`${x}:${z}`} position={[x, 0, z]}>
            <primitive object={copies.get(`${x}:${z}`)!} />
            <mesh position={bulb} material={glowMaterial}>
              <sphereGeometry args={[0.11, 20, 14]} />
            </mesh>
            {light > 0 && z > -10 && <pointLight position={bulb} color="#ffc37a" intensity={light} decay={2} />}
          </group>
        )),
      )}
    </group>
  );
}

/** Guirlandes tendues de lampadaire en lampadaire : de petites sources qui deviennent des disques de bokeh. */
function Garlands() {
  const mesh = useMemo(() => {
    const perSpan = 9;
    const spans = LAMP_Z.length - 1;
    const geometry = new THREE.SphereGeometry(0.035, 10, 8);
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(9, 6, 2.6) });
    const instanced = new THREE.InstancedMesh(geometry, material, spans * perSpan * 2);
    const m = new THREE.Matrix4();
    let n = 0;
    for (const x of [-LAMP_X, LAMP_X]) {
      for (let i = 0; i < spans; i++) {
        for (let j = 1; j <= perSpan; j++) {
          const t = j / (perSpan + 1);
          const z = LAMP_Z[i] + (LAMP_Z[i + 1] - LAMP_Z[i]) * t;
          const y = 3.05 - 0.55 * 4 * t * (1 - t); // flèche de la guirlande
          instanced.setMatrixAt(n++, m.makeTranslation(x, y, z));
        }
      }
    }
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    return instanced;
  }, []);
  // <primitive> n'est pas libéré par R3F : géométrie, matériau et tampons d'instances le sont ici
  useEffect(
    () => () => {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
      mesh.dispose();
    },
    [mesh],
  );
  return <primitive object={mesh} />;
}

/**
 * Photo panoramique HDR projetée sur un dôme avec sol : éclaire la scène et sert de décor.
 * Une photo panoramique est prise d'un seul point : le dôme reste centré (en x/z) sur l'appareil,
 * `cameraAt` étant la position de l'appareil le long de l'allée. Loin de son centre, le sol du dôme
 * montrait la partie du panorama proche de l'horizon, très étirée (traînées au-delà de ~20 m de recul).
 * L'éclairage d'ambiance (scene.environment, carte équirectangulaire) ne dépend pas de la position.
 */
function Backdrop({ decor, cameraAt }: { decor: PanoramaDecorDef; cameraAt: number }) {
  const texture = useHDR(decor.url);
  const scene = useThree((s) => s.scene);
  const invalidate = useThree((s) => s.invalidate);
  const sky = useMemo(() => {
    texture.mapping = THREE.EquirectangularReflectionMapping;
    const mesh = new GroundedSkybox(texture, decor.height, 160);
    mesh.position.y = decor.height;
    mesh.rotation.y = decor.rotation * Math.PI;
    mesh.material.depthWrite = true; // le flou a besoin de la vraie distance du sol et du décor
    return mesh;
  }, [texture, decor]);
  // <primitive> n'est pas libéré par R3F : le dôme (géométrie + matériau) l'est à chaque remplacement
  useEffect(
    () => () => {
      sky.geometry.dispose();
      sky.material.dispose();
    },
    [sky],
  );
  useEffect(() => {
    scene.environment = texture;
    scene.environmentRotation.set(0, decor.rotation * Math.PI, 0);
    scene.environmentIntensity = 1;
    return () => {
      scene.environment = null;
    };
  }, [scene, texture, decor]);
  // hauteur et orientation inchangées ; seul le centre suit l'appareil le long de l'allée
  useLayoutEffect(() => {
    sky.position.z = cameraAt;
    invalidate();
  }, [sky, cameraAt, invalidate]);
  return <primitive object={sky} />;
}

/**
 * Lampadaires et guirlandes sont fixes dans le monde ; le dôme panoramique, lui, reste centré sur
 * l'appareil (`cameraAt`).
 */
export function PanoramaDecor({ decor, cameraAt }: { decor: PanoramaDecorDef; cameraAt: number }) {
  return (
    <>
      <Backdrop decor={decor} cameraAt={cameraAt} />
      <Lamps light={decor.lampLight} />
      <Garlands />
      <group position={[0, 0, SUBJECT_Z]}>
        <ContactShadows position={[0, 0.02, 0]} scale={4} blur={2.4} opacity={0.55} far={2.2} resolution={512} />
      </group>
    </>
  );
}
