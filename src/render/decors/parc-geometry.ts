/* =====================================================================
   Géométries du parc : arbres proches (tronc et branches en volume,
   emplacement des rameaux), rameau feuillu, feuille tombée. En mètres.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { random } from './random';

const CROWN_BASE = 2.75; // rien d'autre que le tronc en dessous
const TWIG_SIZE = 1.3;

/** Branche effilée le long d'une courbe ; coordonnées de texture en mètres. */
function limb(points: THREE.Vector3[], r0: number, r1: number, sides: number): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  const rings = Math.max(4, Math.round(curve.getLength() * 3));
  const g = new THREE.TubeGeometry(curve, rings, 1, sides);
  const pos = g.getAttribute('position'), uv = g.getAttribute('uv');
  const p = new THREE.Vector3(), c = new THREE.Vector3(), length = curve.getLength();
  for (let i = 0; i <= rings; i++) {
    curve.getPointAt(i / rings, c);
    const r = r0 + (r1 - r0) * (i / rings);
    for (let j = 0; j <= sides; j++) {
      const k = i * (sides + 1) + j;
      p.fromBufferAttribute(pos, k).sub(c).multiplyScalar(r).add(c);
      pos.setXYZ(k, p.x, p.y, p.z);
      uv.setXY(k, (j / sides) * Math.max(1, Math.round(2 * Math.PI * r0 * 1.5)) * 0.5, (i / rings) * length * 0.5);
    }
  }
  return g;
}

/**
 * Arbre de 7 à 9 m : tronc au centre, charpentières puis branches au-dessus de CROWN_BASE. `leaves` donne la
 * place de chaque rameau, son axe y tourné vers l'extérieur du houppier.
 */
export function treeGeometry(seed: number): { wood: THREE.BufferGeometry; leaves: THREE.Matrix4[] } {
  const rnd = random(seed * 7919 + 13);
  for (let i = 0; i < 5; i++) rnd(); // les premiers tirages de graines voisines se ressemblent
  const parts: THREE.BufferGeometry[] = [];
  const leaves: THREE.Matrix4[] = [];
  const center = new THREE.Vector3(0, 5, 0);
  const up = new THREE.Vector3(0, 1, 0);

  const twig = (at: THREE.Vector3): void => {
    const p = at.clone();
    p.y = Math.max(p.y, CROWN_BASE + 0.15);
    const out = p.clone().sub(center).normalize().addScaledVector(up, 0.35);
    out.x += 0.8 * (rnd() - 0.5);
    out.z += 0.8 * (rnd() - 0.5);
    const q = new THREE.Quaternion().setFromUnitVectors(up, out.normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(up, rnd() * Math.PI * 2));
    const s = TWIG_SIZE * (0.7 + 0.5 * rnd());
    leaves.push(new THREE.Matrix4().compose(p, q, new THREE.Vector3(s, s, s)));
  };

  const lean = (): number => 0.12 * (rnd() - 0.5);
  const fork = new THREE.Vector3(lean(), 3 + 0.3 * rnd(), lean());
  const top = new THREE.Vector3(fork.x + 0.5 * (rnd() - 0.5), 6 + 0.7 * rnd(), fork.z + 0.5 * (rnd() - 0.5));
  // pied évasé, puis fût jusqu'à la cime
  parts.push(limb([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0.25, 0), new THREE.Vector3(0, 0.6, 0)], 0.3, 0.215, 14));
  parts.push(limb([new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(lean(), 1.8, lean()), fork, top], 0.225, 0.04, 14));

  const boughs = 13;
  for (let b = 0; b < boughs; b++) {
    const t = b / (boughs - 1);
    const start = fork.clone().lerp(top, 0.8 * t);
    const a = b * 2.4 + 0.5 * rnd();
    const reach = (2.4 - 1.2 * t) * (0.8 + 0.35 * rnd());
    const rise = 0.75 + 0.7 * rnd();
    const dir = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const end = start.clone().addScaledVector(dir, reach).addScaledVector(up, rise);
    const mid = start.clone().addScaledVector(dir, reach * 0.5).addScaledVector(up, rise * 0.3);
    parts.push(limb([start, mid, end], 0.095 - 0.045 * t, 0.018, 8));
    const along = new THREE.CatmullRomCurve3([start, mid, end]);
    for (let k = 0; k < 5; k++) {
      const from = along.getPointAt(0.3 + 0.17 * k);
      const a2 = a + (k % 2 ? 1 : -1) * (0.6 + 0.6 * rnd());
      const to = from.clone().add(new THREE.Vector3(Math.cos(a2), 0.35 + 0.7 * rnd(), Math.sin(a2)).multiplyScalar(0.5 + 0.45 * rnd()));
      parts.push(limb([from, from.clone().lerp(to, 0.5).addScaledVector(up, -0.05), to], 0.026, 0.008, 5));
      twig(to);
      twig(from.clone().lerp(to, 0.45));
    }
    twig(end);
    twig(along.getPointAt(0.75));
  }
  for (let k = 0; k < 8; k++) {
    twig(top.clone().add(new THREE.Vector3(1.3 * (rnd() - 0.5), 0.5 * (rnd() - 0.4), 1.3 * (rnd() - 0.5))));
  }
  const wood = mergeGeometries(parts)!;
  parts.forEach((g) => g.dispose());
  return { wood, leaves };
}

/** Rameau : trois plans croisés, base au centre. Normales tournées vers l'extérieur, pour une lumière douce. */
export function twigGeometry(): THREE.BufferGeometry {
  const planes = [0, 1, 2].map((k) =>
    new THREE.PlaneGeometry(1, 1).translate(0, 0.12, 0).rotateX(k === 2 ? Math.PI / 2 : 0).rotateY((k * Math.PI) / 2));
  const g = mergeGeometries(planes)!;
  planes.forEach((p) => p.dispose());
  const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    n.fromBufferAttribute(pos, i).multiplyScalar(0.8).add(new THREE.Vector3(0, 0.6, 0)).normalize();
    nor.setXYZ(i, n.x, n.y, n.z);
  }
  return g;
}

/** Feuille tombée, d'un mètre de long (mise à l'échelle par exemplaire), légèrement enroulée. */
export function fallenLeafGeometry(): THREE.BufferGeometry {
  const outline = new THREE.Shape();
  outline.moveTo(-0.5, 0);
  outline.quadraticCurveTo(-0.15, 0.42, 0.5, 0);
  outline.quadraticCurveTo(-0.15, -0.42, -0.5, 0);
  const g = new THREE.ShapeGeometry(outline, 5).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position');
  for (let i = 0; i < p.count; i++) p.setY(i, 0.5 * p.getX(i) ** 2 + 1.1 * p.getZ(i) ** 2);
  g.computeVertexNormals();
  return g;
}
