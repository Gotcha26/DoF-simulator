/* =====================================================================
   Contenu de la scène 3D : sujets sur leur socle, appareil, et décor
   choisi (dossier decors/).
   ===================================================================== */
import { useContext, useEffect, useLayoutEffect, useMemo, useRef, type JSX } from 'react';
import { useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows } from '@react-three/drei';
import * as THREE from 'three';
import type { DecorId, SubjectId } from '../state/store';
import { DECORS } from './catalog';
import { Galerie } from './decors/Galerie';
import { PanoramaDecor } from './decors/PanoramaDecor';
import { Parc } from './decors/Parc';
import { PedestalMaterialContext } from './decors/pedestal';
import { useReleasedGLTF, useTextures } from './loaders';
import { SUBJECT_Z, cameraZ } from './rig';

export const EYE = 1.5; // hauteur de l'appareil, en mètres
const A = 'assets/models/';

/**
 * Recentre un objet : base posée en y = 0, centré en x, et point d'ancrage (netteté) en z = 0.
 * Sans hauteur cible, `unit` convertit les unités du fichier en mètres (0,001 pour des millimètres).
 */
function normalize(source: THREE.Object3D, targetHeight: number | null, anchorFromFront: number, unit = 1) {
  const inner = source.clone(true);
  const holder = new THREE.Group();
  holder.add(inner);
  let box = new THREE.Box3().setFromObject(inner);
  const size = box.getSize(new THREE.Vector3());
  const k = targetHeight ? targetHeight / size.y : unit;
  inner.scale.multiplyScalar(k);
  box = new THREE.Box3().setFromObject(inner);
  box.getSize(size);
  const center = box.getCenter(new THREE.Vector3());
  const anchorZ = box.max.z - size.z * anchorFromFront;
  inner.position.x -= center.x;
  inner.position.y -= box.min.y;
  inner.position.z -= anchorZ;
  return { object: holder, size };
}

const wood = new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.6 });

function Pedestal({ top, radius = 0.17 }: { top: number; radius?: number }) {
  const material = useContext(PedestalMaterialContext);
  return (
    <group>
      <mesh material={material} position={[0, top / 2, 0]}>
        <cylinderGeometry args={[radius, radius * 1.1, top, 48]} />
      </mesh>
      <mesh material={material} position={[0, top - 0.02, 0]}>
        <cylinderGeometry args={[radius * 1.25, radius * 1.25, 0.04, 48]} />
      </mesh>
    </group>
  );
}

// La mise au point se fait sur l'œil le plus proche de l'appareil (à droite de l'image, la tête
// est tournée) : son iris est 5,6 cm devant le point à 30 % de la profondeur du buste (mesuré au
// clic : 0,944 m pour un buste calé à 1 m). Le buste recule d'autant pour que cet œil soit en z = 0.
const BUSTE_EYE_AHEAD = 0.056;

function Buste() {
  const { scene } = useReleasedGLTF(`${A}marble_bust_01/marble_bust_01.gltf`);
  const { object, size } = useMemo(() => normalize(scene, null, 0.3), [scene]);
  const top = EYE - size.y * 0.72;
  return (
    <group position={[0, 0, -BUSTE_EYE_AHEAD]}>
      <group position={[0, 0, -size.z * 0.2]}>
        <Pedestal top={top} />
      </group>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

const TETE_TEXTURES = [`${A}lee_perry_smith/Map-COL.jpg`, `${A}lee_perry_smith/Infinite-Level_02_Tangent_SmoothUV.jpg`];

function Tete() {
  const gltf = useReleasedGLTF(`${A}lee_perry_smith/LeePerrySmith.glb`);
  const [map, normalMap] = useTextures(TETE_TEXTURES);
  const { object, size } = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace;
    const src = gltf.scene.getObjectByName('LeePerrySmith') as THREE.Mesh;
    const mesh = new THREE.Mesh(
      src.geometry,
      new THREE.MeshStandardMaterial({
        map,
        normalMap,
        normalScale: new THREE.Vector2(0.8, 0.8),
        roughness: 0.55,
      }),
    );
    return normalize(mesh, 0.46, 0.3);
  }, [gltf, map, normalMap]);
  // Matériau créé ici : libéré au démontage (géométrie et textures appartiennent aux caches des chargeurs)
  useEffect(
    () => () =>
      object.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) ((o as THREE.Mesh).material as THREE.Material).dispose();
      }),
    [object],
  );
  const top = EYE - size.y * 0.7;
  return (
    <group>
      <group position={[0, 0, -size.z * 0.25]}>
        <Pedestal top={top} radius={0.2} />
      </group>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

function Echiquier() {
  const { scene } = useReleasedGLTF(`${A}chess_set/chess_set.gltf`);
  const { object } = useMemo(() => normalize(scene, null, 0.16), [scene]);
  const top = EYE - 0.12;
  return (
    <group>
      <Pedestal top={top - 0.04} radius={0.12} />
      <mesh material={wood} position={[0, top - 0.02, 0]}>
        <boxGeometry args={[0.8, 0.04, 0.8]} />
      </mesh>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

// Buste de George Washington (Smithsonian) servi tel quel, socle d'origine compris : le fichier est
// en millimètres, ramené ici à sa taille réelle (0,83 m, socle compris). La mise au point se fait
// sur l'œil le plus proche (à droite de l'image, la tête est tournée vers la gauche) : son iris est
// à 0,665 m au-dessus du bas du socle d'origine, et 0,6 mm derrière le point à 30 % de la profondeur
// (mesuré au clic : 1,0006 m pour un buste calé à 1 m). Un support sous le socle amène l'œil à
// hauteur d'appareil ; le buste avance d'1 mm (recul négatif) pour que le clic sur l'iris lise
// 0,999 à 1 m.
const WASHINGTON_EYE_HEIGHT = 0.665;
const WASHINGTON_EYE_AHEAD = -0.001;

function Washington() {
  const { scene } = useReleasedGLTF(`${A}washington/gw_bust-150k-4096.glb`);
  const { object, base } = useMemo(() => {
    // le visage regarde vers −z dans le fichier : demi-tour pour le mettre face à l'appareil
    const turned = new THREE.Group().add(scene.clone(true));
    turned.rotation.y = Math.PI;
    const n = normalize(turned, null, 0.3, 0.001);
    // centre du socle d'origine, pour y poser le support
    n.object.updateMatrixWorld(true);
    const socle = n.object.getObjectByName('npg_70_4_base-hires_unwrapped-150k-unwrapped')!;
    const base = new THREE.Box3().setFromObject(socle).getCenter(new THREE.Vector3());
    return { object: n.object, base };
  }, [scene]);
  const top = EYE - WASHINGTON_EYE_HEIGHT;
  return (
    <group position={[0, 0, -WASHINGTON_EYE_AHEAD]}>
      <group position={[base.x, 0, base.z]}>
        <Pedestal top={top} radius={0.13} />
      </group>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

// Buste de George Washington par Houdon (Smithsonian, NPG.78.1), servi tel quel, piédouche
// d'origine compris : le fichier est déjà en mètres (0,547 m de haut), Y vers le haut, visage face à
// l'appareil. La mise au point se fait sur l'œil le plus proche (à gauche de l'image, ≈ 2,4 cm plus
// près que l'autre) : son iris est à 0,435 m au-dessus du bas du piédouche, et 5 cm devant le point à
// 30 % de la profondeur (mesuré au clic : 0,9497 m pour un buste calé à 1 m). Le buste recule d'autant
// pour que cet œil soit en z = 0 (clic sur l'iris : 0,999 à 1 m). Le support se pose sous le
// piédouche, dont l'empreinte (≈ 16 cm de côté) est centrée en HOUDON_FOOT dans le fichier.
const HOUDON_EYE_HEIGHT = 0.435;
const HOUDON_EYE_AHEAD = 0.05;
const HOUDON_FOOT = { x: 0.0177, z: 0.0033 };

function Houdon() {
  const { scene } = useReleasedGLTF(`${A}houdon/NPG_78_1-GeorgeWashington-150k-4096_std.glb`);
  const { object, foot } = useMemo(() => {
    const n = normalize(scene, null, 0.3);
    const shift = n.object.children[0].position;
    return { object: n.object, foot: { x: HOUDON_FOOT.x + shift.x, z: HOUDON_FOOT.z + shift.z } };
  }, [scene]);
  const top = EYE - HOUDON_EYE_HEIGHT;
  return (
    <group position={[0, 0, -HOUDON_EYE_AHEAD]}>
      <group position={[foot.x, 0, foot.z]}>
        <Pedestal top={top} radius={0.085} />
      </group>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

// Portrait scanné de Jon Tojek (tête, cou et naissance des épaules), préparé par
// scripts/prepare-portrait.mjs : le nœud racine du fichier le redresse et le met à l'échelle
// (taille réelle, ≈ 0,44 m), visage face à l'appareil, tête droite. La mise au point se fait sur
// l'œil le plus proche (à gauche de l'image, ≈ 3 mm plus près que l'autre) : son iris est à
// 0,298 m au-dessus du bas du scan, posé sur le socle ; il est 3,8 cm devant le point à 30 % de la
// profondeur (mesuré au clic : 0,962 m pour un portrait calé à 1 m). Le portrait recule d'autant
// pour que cet œil soit en z = 0 (clic sur l'iris : 0,999 à 1 m).
const PORTRAIT_EYE_HEIGHT = 0.298;
const PORTRAIT_EYE_AHEAD = 0.038;

function Portrait() {
  const { scene } = useReleasedGLTF(`${A}portrait/portrait.glb`);
  const { object } = useMemo(() => normalize(scene, null, 0.3), [scene]);
  const top = EYE - PORTRAIT_EYE_HEIGHT;
  return (
    <group position={[0, 0, -PORTRAIT_EYE_AHEAD]}>
      <Pedestal top={top} radius={0.12} />
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

// Buste de rhéteur (Geoffrey Marchal, marbre, Smyrne, vers 200-235, musée du Cinquantenaire,
// Bruxelles), piédouche d'origine compris, préparé par scripts/prepare-rheteur.mjs : le nœud racine
// du fichier le redresse et le tourne face à l'appareil (tête tournée vers la gauche de l'image). Le
// fichier n'a pas d'unité (31,1 de haut) : il est ramené à 0,70 m, hauteur donnée par l'auteur du
// scan (0,70 × 0,50 × 0,30 m), recoupée par l'écart entre les pupilles, 6,2 cm à cette échelle
// (adulte : ≈ 6,3 cm). La mise au point se fait sur l'œil le plus proche (à droite de l'image,
// ≈ 3 cm plus près que l'autre) : son iris est à 0,582 m au-dessus du bas du piédouche, et 2,3 cm
// devant le point à 30 % de la profondeur (mesuré au clic : 0,9768 m pour un buste calé à 1 m). Le
// buste recule d'autant pour que cet œil soit en z = 0 (clic sur l'iris : 0,999 à 1 m). Le support
// se pose sous le piédouche, dont l'empreinte (19,7 × 17 cm) est centrée en RHETEUR_FOOT.
const RHETEUR_HEIGHT = 0.7;
const RHETEUR_EYE_HEIGHT = 0.582;
const RHETEUR_EYE_AHEAD = 0.023;
const RHETEUR_FOOT = { x: -0.005, z: -0.043 };

function Rheteur() {
  const { scene } = useReleasedGLTF(`${A}rheteur/rheteur.glb`);
  const { object } = useMemo(() => normalize(scene, RHETEUR_HEIGHT, 0.3), [scene]);
  const top = EYE - RHETEUR_EYE_HEIGHT;
  return (
    <group position={[0, 0, -RHETEUR_EYE_AHEAD]}>
      <group position={[RHETEUR_FOOT.x, 0, RHETEUR_FOOT.z]}>
        <Pedestal top={top} radius={0.11} />
      </group>
      <primitive object={object} position={[0, top, 0]} />
    </group>
  );
}

const SUBJECT_VIEWS: Record<SubjectId, () => JSX.Element> = {
  buste: Buste,
  tete: Tete,
  echiquier: Echiquier,
  washington: Washington,
  houdon: Houdon,
  portrait: Portrait,
  rheteur: Rheteur,
};

/**
 * Place l'appareil à `distance` (distance de rendu, en mètres) devant le sujet fixe, regard vers −z.
 * Rendu à la demande : chaque changement de distance ou de champ redemande une image.
 */
export function CameraRig({ fovDeg, distance }: { fovDeg: number; distance: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((s) => s.invalidate);
  useLayoutEffect(() => {
    camera.position.set(0, EYE, cameraZ(distance));
    camera.rotation.set(0, 0, 0);
    camera.fov = fovDeg;
    camera.near = 0.08;
    camera.far = 400;
    camera.updateProjectionMatrix();
    // matrices à jour tout de suite : le clic de mise au point les lit avant l'image suivante
    camera.updateMatrixWorld();
    invalidate();
  }, [camera, fovDeg, distance, invalidate]);
  return null;
}

export interface WorldProps {
  subject: SubjectId;
  decor: DecorId;
  distance: number; // distance de rendu (appareil → sujet), en mètres : le décor panoramique suit l'appareil
  onPickFocus?(distM: number): void;
}

/** Décor choisi et sujet, fixe dans le monde (en z = SUBJECT_Z). */
export function World({ subject, decor, distance, onPickFocus }: WorldProps) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const invalidate = useThree((s) => s.invalidate);
  const Subject = SUBJECT_VIEWS[subject];
  const def = DECORS[decor];
  // clic dans l'image : distance du point touché, comptée le long de l'axe de visée
  const pick = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const p = e.point.clone().applyMatrix4(camera.matrixWorldInverse);
    onPickFocus?.(-p.z);
  };
  // Ombres portées : seulement dans les décors en 3D. Le sujet et le décor étant fixes, elles ne sont
  // recalculées qu'à leur changement (cet effet repasse aussi quand un chargement se termine).
  const placed = useRef<THREE.Group>(null);
  const shadows = def.kind === 'scene';
  useLayoutEffect(() => {
    placed.current?.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = shadows;
    });
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
    invalidate();
  }, [gl, invalidate, subject, decor, shadows]);
  const statue = (
    <group ref={placed} position={[0, 0, SUBJECT_Z]}>
      <Subject />
    </group>
  );
  const cameraAt = cameraZ(distance);
  return (
    <group onPointerDown={pick}>
      {def.kind === 'panorama' && <PanoramaDecor decor={def} cameraAt={cameraAt} />}
      {def.kind === 'panorama' && statue}
      {/* Ombre de contact des décors panoramiques. Toujours montée : drei ne libère pas ses cibles de rendu au
          démontage. Dans un décor 3D (vraies ombres), elle est masquée et ne calcule rien. */}
      <group position={[0, 0, SUBJECT_Z]} visible={!shadows}>
        <ContactShadows position={[0, 0.02, 0]} scale={4} blur={2.4} opacity={0.55} far={2.2} resolution={512} frames={shadows ? 0 : Infinity} />
      </group>
      {decor === 'galerie' && <Galerie cameraAt={cameraAt}>{statue}</Galerie>}
      {decor === 'parc' && <Parc cameraAt={cameraAt}>{statue}</Parc>}
    </group>
  );
}
