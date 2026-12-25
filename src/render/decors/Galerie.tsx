/* =====================================================================
   Décor « Galerie de sculptures », de jour : le sujet est à l'entrée,
   l'appareil sur le parvis. Derrière, les colonnes se suivent tous les
   4 m, de 2 à 74 m du sujet ; le soleil entre par la droite et raye le
   dallage.
   ===================================================================== */
import { useEffect, useMemo, type ReactNode } from 'react';
import * as THREE from 'three';
import { Daylight } from './Daylight';
import { FarTrees, type FarTree } from './FarTrees';
import { PEDESTAL_CONTACT, shadeByPlace } from './ambient';
import { requestAll } from '../loaders';
import { REQUESTS, SKIES, SURFACES } from './assets';
import { archGeometry, BLIND, columnGeometry, END_Z, facadeGeometry, groundGeometry, shellGeometry } from './galerie-geometry';
import { COLUMN_X, GALERIE, GROUND, STEP } from './layout';
import { PedestalMaterialContext } from './pedestal';
import { random } from './random';
import { useSurface } from './surfaces';

// Volume à ombrer : la galerie, le sujet et le bord du parvis
const BOUNDS = new THREE.Box3(new THREE.Vector3(-3.8, 0, END_Z - 1), new THREE.Vector3(6, 6.6, 1.5));

// Ambiance dans la galerie : elle vient de la droite et de l'entrée, et faiblit vers la voûte et le bas-côté
const INSIDE = `(p.z > -3.2 || p.x > 2.25 || p.z < -77.2) ? 1.0
  : mix(1.0, (0.2 + 0.4 * smoothstep(-3.4, 2.2, p.x)) * (1.0 - 0.45 * smoothstep(3.0, 5.6, p.y)), smoothstep(-3.0, -7.0, p.z))`;

// La façade, longue de 120 m, sort de la carte d'ombres : ombre de sa corniche et du bord de ses arcades
// calculée sur place. Le décalage vient de la direction du soleil (55° à droite, 48° de haut).
const SUN_X = 1.43; // déplacement en x, puis en y, par mètre de profondeur
const SUN_Y = 1.93;
const FACADE_SHADOW = /* glsl */ `
  float wall = step(p.z, -2.94);
  direct *= 1.0 - wall * step(0.01, p.y - 5.95);
  if (p.z < -3.2) {
    float c = ${BLIND.first.toFixed(2)} + ${BLIND.step.toFixed(2)} * floor((abs(p.x) - ${BLIND.first.toFixed(2)}) / ${BLIND.step.toFixed(2)} + 0.5);
    float back = -2.95 - p.z;
    vec2 e = vec2(p.x + ${SUN_X} * back - sign(p.x) * c, p.y + ${SUN_Y} * back - ${BLIND.spring.toFixed(2)});
    float edge = (e.y < 0.0 ? abs(e.x) : length(e)) - ${BLIND.r.toFixed(2)};
    direct *= 1.0 - smoothstep(-0.015, 0.015, edge);
  }`;

// Pelouse à droite de la galerie et derrière elle, au-delà d'une allée dallée
const LAWN = /* glsl */ `
  float lawn = max(smoothstep(6.0, 6.05, p.x) * step(p.z, -5.0), step(p.z, -81.0));
  float blades = 0.75 + 0.5 * fract(sin(dot(floor(p.xz * 18.0), vec2(12.9898, 78.233))) * 43758.5453);
  float patches = 0.85 + 0.15 * sin(p.x * 0.7 + sin(p.z * 0.4) * 2.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.115, 0.165, 0.045) * blades * patches, lawn);`;

/** Jardin entrevu à droite, entre les colonnes, et au bout de la galerie. */
function gardenTrees(): FarTree[] {
  const rnd = random(21);
  const out: FarTree[] = [];
  for (let i = 0; i < 90; i++) {
    const right = i < 60;
    const light = 0.75 + 0.5 * rnd();
    out.push({
      x: right ? 16 + 34 * rnd() : -30 + 60 * rnd(),
      z: right ? -14 - 90 * rnd() : -106 - 3 * rnd(),
      height: 6 + 5 * rnd(),
      sink: 0.22 + 0.12 * rnd(),
      image: Math.floor(3 * rnd()),
      flip: rnd() < 0.5,
      tint: new THREE.Color(1.5 * light, 1.45 * light, light),
    });
  }
  return out;
}

export function Galerie({ cameraAt, children }: { cameraAt: number; children: ReactNode }) {
  requestAll(REQUESTS.galerie);
  const wall = useSurface(SURFACES.pierre, { color: new THREE.Color(1.5, 1.56, 1.7) });
  const facade = useSurface(SURFACES.pierre, { color: new THREE.Color(1.5, 1.56, 1.7) });
  const plaster = useSurface(SURFACES.enduit, { color: new THREE.Color(1.75, 1.7, 1.6) });
  const pedestal = useSurface(SURFACES.enduit, { color: new THREE.Color(1.7, 1.66, 1.58) });
  const floor = useSurface(SURFACES.dalles, { color: new THREE.Color(1.4, 1.42, 1.42) });

  const { group, trees } = useMemo(() => {
    shadeByPlace(wall, { ambient: INSIDE });
    shadeByPlace(facade, { ambient: '1.0', direct: FACADE_SHADOW });
    shadeByPlace(plaster, { ambient: INSIDE });
    shadeByPlace(floor, { ambient: `(${INSIDE}) * ${PEDESTAL_CONTACT}`, color: LAWN });
    wall.shadowSide = THREE.DoubleSide; // sans quoi un filet de soleil passe entre le mur et le plafond
    const zs = [...new Set(GALERIE.map((m) => m.z))];
    const group = new THREE.Group();
    const add = (mesh: THREE.Mesh): void => {
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    const m = new THREE.Matrix4();
    const columns = new THREE.InstancedMesh(columnGeometry(), plaster, GALERIE.length);
    GALERIE.forEach((c, i) => columns.setMatrixAt(i, m.makeTranslation(c.x, 0, c.z)));
    const bays = zs.slice(0, -1).flatMap((z) => [-1, 1].map((s) => [s * COLUMN_X, z]));
    const arches = new THREE.InstancedMesh(archGeometry(STEP), wall, bays.length);
    bays.forEach(([x, z], i) => arches.setMatrixAt(i, m.makeTranslation(x, 0, z)));
    for (const mesh of [columns, arches]) {
      mesh.computeBoundingSphere();
      add(mesh);
    }
    add(new THREE.Mesh(shellGeometry(zs), wall));
    const front = new THREE.Mesh(facadeGeometry(), facade);
    front.castShadow = true;
    group.add(front);
    // motif de 1,8 m porté à 2 m : dalles de 1/3 m, un joint au droit de chaque colonne
    const ground = new THREE.Mesh(groundGeometry(-GROUND.halfWidth, GROUND.halfWidth, GROUND.zNear, GROUND.zFar, 2), floor);
    ground.receiveShadow = true;
    group.add(ground);
    return { group, trees: gardenTrees() };
  }, [wall, facade, plaster, floor]);

  // <primitive> n'est pas libéré par R3F ; les matières le sont par useSurface
  useEffect(
    () => () =>
      group.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (!mesh.isMesh) return;
        mesh.geometry.dispose();
        if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
      }),
    [group],
  );

  return (
    <PedestalMaterialContext value={pedestal}>
      <Daylight
        sky={SKIES.galerie}
        sunAzimuthDeg={55}
        sunColor="#fff0d8"
        sunIntensity={7}
        skyIntensity={0.95}
        ground="#6b6156"
        cameraAt={cameraAt}
        bounds={BOUNDS}
      />
      <primitive object={group} />
      <FarTrees trees={trees} />
      {children}
    </PedestalMaterialContext>
  );
}
