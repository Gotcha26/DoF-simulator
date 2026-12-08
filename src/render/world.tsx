/* =====================================================================
   Contenu de la scène 3D, porté du prototype (prototype-rendu/src/Scene.tsx)
   sans changement de rendu : décor HDR, allée de lampadaires, guirlandes,
   sujets sur leur socle, caméra.
   ===================================================================== */
import { useEffect, useLayoutEffect, useMemo, type JSX } from 'react';
import { useLoader, useThree, type ThreeEvent } from '@react-three/fiber';
import { ContactShadows, useGLTF } from '@react-three/drei';
import * as THREE from 'three';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { GroundedSkybox } from 'three/addons/objects/GroundedSkybox.js';
import type { DecorId, SubjectId } from '../state/store';
import { DECORS, type Decor } from './catalog';
import { SUBJECT_Z, cameraZ } from './rig';
import { disposeGLTF, disposeTextures, forgetLoaded, loadedValue, trackLoads, useReleaseOnLeave, watchRequest } from './release';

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

const stone = new THREE.MeshStandardMaterial({ color: '#8d8a84', roughness: 0.92 });
const wood = new THREE.MeshStandardMaterial({ color: '#3b2a1e', roughness: 0.6 });

function Pedestal({ top, radius = 0.17 }: { top: number; radius?: number }) {
  return (
    <group>
      <mesh material={stone} position={[0, top / 2, 0]}>
        <cylinderGeometry args={[radius, radius * 1.1, top, 48]} />
      </mesh>
      <mesh material={stone} position={[0, top - 0.02, 0]}>
        <cylinderGeometry args={[radius * 1.25, radius * 1.25, 0.04, 48]} />
      </mesh>
    </group>
  );
}

type LoadedGLTF = { scene: THREE.Object3D; scenes?: THREE.Object3D[] };

/** Libère un fichier glTF (toutes ses scènes ; objet en main ou noté au chargement) et le retire du cache. */
function releaseGLTF(url: string, gltf = loadedValue<LoadedGLTF>(url)) {
  if (gltf) disposeGLTF(gltf);
  forgetLoaded(url);
  useGLTF.clear(url);
}

// Clés de libération préfixées par le chargeur : un même chemin lu par deux chargeurs donnerait deux
// entrées de cache distinctes, à libérer chacune avec sa propre fonction.
const gltfKey = (url: string) => `gltf:${url}`;
const textureKey = (urls: string[]) => `texture:${urls.join('|')}`;
const hdrKey = (url: string) => `hdr:${url}`;

/** Libère des textures chargées par `Loader` (en main ou notées au chargement) et les retire du cache. */
function releaseTextures(Loader: typeof THREE.TextureLoader | typeof HDRLoader, urls: string[], textures?: THREE.Texture[]) {
  disposeTextures(textures ?? urls.flatMap((u) => loadedValue<THREE.Texture>(u) ?? []));
  urls.forEach(forgetLoaded);
  useLoader.clear(Loader, urls); // même entrée qu'au chargement : [Loader, ...urls]
}

const isLoaded = (urls: string[]) => () => urls.every((u) => loadedValue(u) !== undefined);

/**
 * Charge le fichier glTF d'un sujet ; quitter le sujet libère tout : géométries, matériaux, textures
 * et images décodées, et le fichier est retiré du cache (y revenir le recharge). Un sujet abandonné
 * pendant son chargement, jamais affiché, est libéré par la surveillance (watchRequest).
 */
function useSubjectGLTF(url: string) {
  watchRequest(gltfKey(url), isLoaded([url]), () => releaseGLTF(url));
  const gltf = useGLTF(url, true, true, trackLoads);
  useReleaseOnLeave(gltfKey(url), () => releaseGLTF(url, gltf));
  return gltf;
}

// La mise au point se fait sur l'œil le plus proche de l'appareil (à droite de l'image, la tête
// est tournée) : son iris est 5,6 cm devant le point à 30 % de la profondeur du buste (mesuré au
// clic : 0,944 m pour un buste calé à 1 m). Le buste recule d'autant pour que cet œil soit en z = 0.
const BUSTE_EYE_AHEAD = 0.056;

function Buste() {
  const { scene } = useSubjectGLTF(`${A}marble_bust_01/marble_bust_01.gltf`);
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
const TETE_KEY = textureKey(TETE_TEXTURES);

function Tete() {
  const gltf = useSubjectGLTF(`${A}lee_perry_smith/LeePerrySmith.glb`);
  // textures chargées à part : même règle, retirées du cache avec la même entrée (le tableau)
  watchRequest(TETE_KEY, isLoaded(TETE_TEXTURES), () => releaseTextures(THREE.TextureLoader, TETE_TEXTURES));
  const [map, normalMap] = useLoader(THREE.TextureLoader, TETE_TEXTURES, trackLoads);
  useReleaseOnLeave(TETE_KEY, () => releaseTextures(THREE.TextureLoader, TETE_TEXTURES, [map, normalMap]));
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
  const { scene } = useSubjectGLTF(`${A}chess_set/chess_set.gltf`);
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
  const { scene } = useSubjectGLTF(`${A}washington/gw_bust-150k-4096.glb`);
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
  const { scene } = useSubjectGLTF(`${A}houdon/NPG_78_1-GeorgeWashington-150k-4096_std.glb`);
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
  const { scene } = useSubjectGLTF(`${A}portrait/portrait.glb`);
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
  const { scene } = useSubjectGLTF(`${A}rheteur/rheteur.glb`);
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

const LAMP_Z = [-3, -8, -13, -18, -23, -28, -34, -40, -47, -55, -64, -74];
const LAMP_X = 1.5;
const glowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 9, 4) });

/** Allée de lampadaires : c'est elle qui donne « quelque chose sur une distance ». */
function Lamps({ light }: { light: number }) {
  const { scene } = useGLTF(`${A}street_lamp_01/street_lamp_01.gltf`);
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
function Backdrop({ decor, cameraAt }: { decor: Decor; cameraAt: number }) {
  watchRequest(hdrKey(decor.url), isLoaded([decor.url]), () => releaseTextures(HDRLoader, [decor.url]));
  const texture = useLoader(HDRLoader, decor.url, trackLoads);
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
  // Texture HDR : partagée par les deux canevas (cache de useLoader). Libérée, et retirée du cache,
  // quand aucun des deux n'affiche plus ce décor ; la libérer dès qu'un seul le quittait la faisait
  // renvoyer au GPU par l'autre, sans plus jamais la libérer.
  // Un décor abandonné pendant son chargement est libéré par la surveillance (watchRequest).
  useReleaseOnLeave(hdrKey(decor.url), () => releaseTextures(HDRLoader, [decor.url], [texture]));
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

/**
 * Lampadaires, guirlandes et sujet : fixes dans le monde (sujet en z = SUBJECT_Z). Le dôme panoramique,
 * lui, reste centré sur l'appareil.
 */
export function World({ subject, decor, distance, onPickFocus }: WorldProps) {
  const camera = useThree((s) => s.camera);
  const Subject = SUBJECT_VIEWS[subject];
  // clic dans l'image : distance du point touché, comptée le long de l'axe de visée
  const pick = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const p = e.point.clone().applyMatrix4(camera.matrixWorldInverse);
    onPickFocus?.(-p.z);
  };
  return (
    <group onPointerDown={pick}>
      <Backdrop decor={DECORS[decor]} cameraAt={cameraZ(distance)} />
      <Lamps light={DECORS[decor].lampLight} />
      <Garlands />
      <group position={[0, 0, SUBJECT_Z]}>
        <Subject />
        <ContactShadows position={[0, 0.02, 0]} scale={4} blur={2.4} opacity={0.55} far={2.2} resolution={512} />
      </group>
    </group>
  );
}
