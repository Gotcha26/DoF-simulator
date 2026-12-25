/* =====================================================================
   Décor « Parc en automne », au couchant : le sujet est au départ d'une
   allée, l'appareil sur l'esplanade sablée. Derrière, lampadaires
   allumés, arbres et bancs alternent tous les 4 m jusqu'à une brume
   dorée. Le soleil, bas, vient de la gauche et de derrière le sujet.
   ===================================================================== */
import { useEffect, useMemo, type ReactNode } from 'react';
import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { requestAll, useReleasedGLTF, useTextures } from '../loaders';
import { Daylight } from './Daylight';
import { FarTrees, type FarTree } from './FarTrees';
import { PEDESTAL_CONTACT, shadeByPlace } from './ambient';
import { BENCH, REQUESTS, SKIES, SURFACES, TWIG } from './assets';
import { groundGeometry } from './galerie-geometry';
import { useLampModel } from './lamp';
import { GROUND, PARC } from './layout';
import { fallenLeafGeometry, treeGeometry, twigGeometry } from './parc-geometry';
import { PedestalMaterialContext } from './pedestal';
import { random } from './random';
import { useSurface } from './surfaces';

const BOUNDS = new THREE.Box3(new THREE.Vector3(-8, 0, -80), new THREE.Vector3(7, 9, 2));
const SEEDS = [1, 2, 3];
const TWIG_URLS = [TWIG];
const FOG = new THREE.FogExp2('#b98a4e', 0.0075);

// Couleurs d'automne (linéaires), multipliées par le gris clair des rameaux
const AUTUMN = ['#e8a520', '#dd7f1c', '#c9581a', '#e3b63a', '#b8441c'].map((c) => new THREE.Color(c));

// Feuilles mortes : partout hors de l'allée et de l'esplanade, clairsemées dessus
const LITTER = /* glsl */ `
  vec2 q = p.xz;
  float n = 0.5 + 0.25 * sin(q.x * 1.7 + sin(q.y * 1.1) * 1.9) + 0.25 * sin(q.y * 2.3 + sin(q.x * 1.3) * 2.1);
  float half_ = mix(2.9, 9.0, smoothstep(-2.6, 0.5, p.z + 0.25 * sin(q.x * 3.0)));
  float edge = smoothstep(half_ - 0.7, half_ + 0.35, abs(q.x) + 0.6 * (n - 0.5));
  float drift = 0.72 + 0.4 * sin(q.x * 0.31 + sin(q.y * 0.23) * 2.0) * sin(q.y * 0.37 + 1.0);
  vec3 litter = texture2D(litterMap, q / 2.6).rgb * mix(vec3(0.62, 0.5, 0.2), vec3(1.05, 0.72, 0.3), drift);
  float sparse = smoothstep(0.3, 0.42, texture2D(litterMap, q / 3.7 + 0.37).r) * smoothstep(0.62, 0.95, n) * 0.6;
  diffuseColor.rgb = mix(diffuseColor.rgb, litter, max(edge, sparse));`;

function farTrees(): FarTree[] {
  const rnd = random(33);
  const out: FarTree[] = [];
  const add = (x: number, z: number, scale = 1): void => {
    const light = 0.75 + 0.5 * rnd();
    const c = AUTUMN[Math.floor(rnd() * AUTUMN.length)];
    out.push({
      x, z, height: scale * (13 + 7 * rnd()), sink: (scale < 1 ? 0.45 : 0.27) + 0.12 * rnd(), image: Math.floor(3 * rnd()), flip: rnd() < 0.5,
      tint: new THREE.Color(3.4 * c.r + 0.3, 2.3 * c.g + 0.25, 1.2 * c.b + 0.12).multiplyScalar(light),
    });
  };
  for (let i = 0; i < 210; i++) add((rnd() < 0.5 ? -1 : 1) * (25 + 42 * rnd()), -2 - 104 * rnd());
  // en bordure, jusqu'à la hauteur de l'appareil reculé de 40 m : seuls les plus grands angles les voient
  for (let i = 0; i < 260; i++) add((rnd() < 0.5 ? -1 : 1) * (66 + 90 * rnd()), 32 - 138 * rnd());
  // au bout de l'allée : un rideau, plus bas dans l'axe
  for (let i = 0; i < 14; i++) add(-9 + 1.4 * i, -107 - rnd(), 0.8);
  for (let i = 0; i < 46; i++) add((rnd() < 0.5 ? -1 : 1) * (6.5 + 26 * rnd()), -84 - 22 * rnd());
  return out;
}

/** Libère géométries et instances d'un groupe créé par le décor (pas les matières, ni les fichiers partagés). */
function disposeGeometries(group: THREE.Object3D): void {
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
  });
}

export function Parc({ cameraAt, children }: { cameraAt: number; children: ReactNode }) {
  const scene = useThree((s) => s.scene);
  requestAll(REQUESTS.parc);
  const { lamp, bulb } = useLampModel();
  const { scene: bench } = useReleasedGLTF(BENCH);
  const bark = useSurface(SURFACES.ecorce, { color: new THREE.Color(1.1, 1, 0.9) });
  const gravel = useSurface(SURFACES.gravier, { color: new THREE.Color(0.62, 0.49, 0.34) });
  const pedestal = useSurface(SURFACES.enduit, { color: new THREE.Color(1.15, 1.08, 0.96) });
  const litter = useSurface(SURFACES.feuilles);
  const [twigMap] = useTextures(TWIG_URLS);

  const { group, furniture, trees, own } = useMemo(() => {
    const rnd = random(5);
    const group = new THREE.Group(); // géométries créées ici
    const furniture = new THREE.Group(); // copies de fichiers partagés
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const place = (kind: string) => PARC.filter((l) => l.kind === kind);

    // --- Sol ---
    shadeByPlace(gravel, { ambient: PEDESTAL_CONTACT, color: LITTER, textures: { litterMap: litter.map! } });
    const ground = new THREE.Mesh(groundGeometry(-GROUND.halfWidth, GROUND.halfWidth, GROUND.zNear, GROUND.zFar, 1.6), gravel);
    ground.receiveShadow = true;
    group.add(ground);

    // --- Arbres : trois modèles, tournés et teintés différemment ---
    twigMap.colorSpace = THREE.SRGBColorSpace;
    twigMap.anisotropy = 8;
    const foliage = new THREE.MeshStandardMaterial({ map: twigMap, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.8 });
    foliage.onBeforeCompile = (s) => {
      s.fragmentShader = s.fragmentShader
        // normales du houppier, et non des plans : pas de face sombre au dos d'un rameau
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
        // feuilles translucides : un peu de la lumière reçue par l'autre face
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(0.2, 0.13, 0.06);');
    };
    const spots = place('arbre');
    SEEDS.forEach((seed, k) => {
      const { wood, leaves } = treeGeometry(seed);
      const mine = spots.filter((_, i) => (i + Math.floor(i / 3)) % SEEDS.length === k);
      const trunks = new THREE.InstancedMesh(wood, bark, mine.length);
      const crown = new THREE.InstancedMesh(twigGeometry(), foliage, mine.length * leaves.length);
      mine.forEach((t, i) => {
        const s = 0.95 + 0.15 * rnd();
        const tree = new THREE.Matrix4().compose(new THREE.Vector3(t.x, 0, t.z), q.setFromAxisAngle(up, rnd() * 6.28), new THREE.Vector3(s, s, s));
        trunks.setMatrixAt(i, tree);
        const base = AUTUMN[Math.floor(rnd() * AUTUMN.length)];
        leaves.forEach((leaf, j) => {
          const n = i * leaves.length + j;
          crown.setMatrixAt(n, m.multiplyMatrices(tree, leaf));
          crown.setColorAt(n, base.clone().lerp(AUTUMN[Math.floor(rnd() * AUTUMN.length)], 0.35 * rnd()).multiplyScalar(0.8 + 0.45 * rnd()));
        });
      });
      for (const mesh of [trunks, crown]) {
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
    });

    // --- Feuilles tombées, en relief, derrière le sujet ---
    const leafMaterial = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.75 });
    const fallen = new THREE.InstancedMesh(fallenLeafGeometry(), leafMaterial, 2600);
    for (let i = 0; i < fallen.count; i++) {
      const side = rnd() < 0.5 ? -1 : 1;
      const x = side * 4.6 * Math.sqrt(rnd()), z = -3 - 52 * rnd() ** 1.5;
      const s = 0.07 + 0.05 * rnd();
      q.setFromEuler(new THREE.Euler(0.5 * (rnd() - 0.5), rnd() * 6.28, 0.5 * (rnd() - 0.5)));
      fallen.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.008, z), q, new THREE.Vector3(s, s, s)));
      fallen.setColorAt(i, AUTUMN[Math.floor(rnd() * AUTUMN.length)].clone().multiplyScalar(0.6 + 0.4 * rnd()));
    }
    fallen.receiveShadow = true;
    fallen.computeBoundingSphere();
    group.add(fallen);

    // --- Lampadaires allumés et bancs tournés vers l'allée ---
    const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(14, 9, 4) });
    const globes = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 20, 14), glow, place('lampadaire').length);
    place('lampadaire').forEach((l, i) => {
      const copy = lamp.clone(true);
      copy.position.set(l.x, 0, l.z);
      furniture.add(copy);
      globes.setMatrixAt(i, m.makeTranslation(l.x + bulb.x, bulb.y, l.z + bulb.z));
      if (l.z > -5) {
        const light = new THREE.PointLight('#ffb765', 6, 0, 2);
        light.position.set(l.x + bulb.x, bulb.y, l.z + bulb.z);
        furniture.add(light);
      }
    });
    globes.computeBoundingSphere();
    group.add(globes);
    for (const l of place('banc')) {
      const copy = bench.clone(true);
      copy.position.set(l.x, 0, l.z);
      copy.rotation.y = l.x > 0 ? -Math.PI / 2 : Math.PI / 2;
      furniture.add(copy);
    }
    furniture.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.castShadow = mesh.receiveShadow = !(mesh.material as THREE.Material).transparent;
    });
    return { group, furniture, trees: farTrees(), own: [foliage, leafMaterial, glow] };
  }, [lamp, bulb, bench, bark, gravel, litter, twigMap]);

  useEffect(
    () => () => {
      disposeGeometries(group);
      own.forEach((material) => material.dispose());
    },
    [group, own],
  );

  useEffect(() => {
    scene.fog = FOG;
    return () => {
      scene.fog = null;
    };
  }, [scene]);

  return (
    <PedestalMaterialContext value={pedestal}>
      <Daylight
        sky={SKIES.parc}
        sunAzimuthDeg={-103} // passe devant le premier arbre : le sujet est au soleil
        sunElevationDeg={12}
        sunColor="#ffb066"
        sunIntensity={23}
        skyIntensity={0.56}
        skyTint="#ffe2b8"
        domeIntensity={0.62}
        ground="#4a3018"
        cameraAt={cameraAt}
        bounds={BOUNDS}
      />
      <primitive object={group} />
      <primitive object={furniture} />
      <FarTrees trees={trees} />
      {children}
    </PedestalMaterialContext>
  );
}
