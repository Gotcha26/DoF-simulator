// Prépare la moto et son pilote pour l'onglet Vitesse, à partir de deux archives glTF téléchargées à
// la main sur Sketchfab :
//   npm run assets:moto -- <cafe_racer.zip> <biker.zip>
// - « Cafe Racer » de Milin Andrei (milinam2002), CC BY 4.0 ;
// - « Biker » d'Idris.Abass, publié en CC BY 4.0, mais très probablement un avatar Ready Player Me
//   (pièces nommées Wolf3D_*) : à traiter en CC BY-NC 4.0, pas d'usage commercial (voir docs/credits.md).
// Écrit public/assets/models/moto/moto.glb et les deux licences à côté. Relancer le script réécrit les
// mêmes fichiers.
//
// Repère du fichier produit : mètres, avant de la moto vers +x, sol en y = 0, milieu de la longueur en
// x = 0, plan de symétrie en z = 0. Nœuds : « chassis », « pilote », « roue_av » et « roue_ar » (ces
// deux-là ont leur origine sur l'axe de la roue : il suffit de les tourner autour de z).
//
// Le modèle de moto est d'un seul bloc : ses pièces (composantes connexes du maillage) sont réparties
// entre châssis et roues d'après leur position. Le pilote, articulé et debout les bras écartés, est
// assis par cinématique inverse (mains au guidon, pieds aux repose-pieds) puis figé dans cette pose.
import { mkdir, mkdtemp, copyFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Document, NodeIO } from '@gltf-transform/core';
import sharp from 'sharp';
import { Bone, Matrix4, Quaternion, Vector3 } from 'three';
import { extract, megaoctets, modelDir } from './sketchfab.mjs';

const USAGE =
  'Usage : npm run assets:moto -- <cafe_racer.zip> <biker.zip>\n' +
  'Archives : « Cafe Racer » (https://sketchfab.com/3d-models/cafe-racer-c02dec85ac0541b8ab6dd56098706b50)\n' +
  'et « Biker » (https://sketchfab.com/3d-models/biker-1594447c9f2d4b618dd59fd3272b6db6), au format glTF.';

const v = (x, y, z) => new Vector3(x, y, z);

// --- Moto (coordonnées du fichier d'origine, en mètres) ---
const MID_Z = -0.115; // plan de symétrie
const WHEELS = [
  { name: 'roue_av', x: 1.069, y: 0.337 },
  { name: 'roue_ar', x: -0.454, y: 0.337 },
];
const WHEEL_R = 0.36; // une pièce de roue tient dans ce rayon

/** La pièce tourne-t-elle avec cette roue ? Pneu, jante, rayons, moyeu, disque ; ni étrier ni fourche. */
function turns(c, w) {
  if (c.radius(w) > WHEEL_R) return false;
  const off = Math.hypot((c.min[0] + c.max[0]) / 2 - w.x, (c.min[1] + c.max[1]) / 2 - w.y);
  const centred = off < 0.02 && c.radius(w) > 0.05 && c.max[2] - c.min[2] < 0.16;
  const between = c.min[2] > -0.187 && c.max[2] < -0.048; // entre les bras de fourche
  return centred || between;
}

/** Primitives d'un nœud en coordonnées du monde : { position, normal, uv, index } */
function worldPrimitive(prim, matrix) {
  const m = new Matrix4().fromArray(matrix);
  const n = new Matrix4().copy(m).invert().transpose();
  const P = prim.getAttribute('POSITION').getArray(), N = prim.getAttribute('NORMAL').getArray();
  const position = new Float32Array(P.length), normal = new Float32Array(N.length);
  const p = v(0, 0, 0);
  for (let i = 0; i < P.length; i += 3) {
    p.fromArray(P, i).applyMatrix4(m).toArray(position, i);
    p.fromArray(N, i).transformDirection(n).toArray(normal, i);
  }
  return { position, normal, uv: Float32Array.from(prim.getAttribute('TEXCOORD_0').getArray()), index: prim.getIndices().getArray() };
}

/** Composantes connexes (sommets confondus réunis), avec leur boîte et leurs triangles */
function components({ position, index }) {
  const ids = new Map(), parent = [], weld = new Int32Array(position.length / 3);
  for (let i = 0; i < weld.length; i++) {
    const k = [0, 1, 2].map((a) => Math.round(position[3 * i + a] * 1e5)).join();
    if (!ids.has(k)) { ids.set(k, parent.length); parent.push(parent.length); }
    weld[i] = ids.get(k);
  }
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  for (let i = 0; i < index.length; i += 3) {
    const a = find(weld[index[i]]);
    parent[find(weld[index[i + 1]])] = a;
    parent[find(weld[index[i + 2]])] = a;
  }
  const out = new Map();
  for (let i = 0; i < index.length; i += 3) {
    const r = find(weld[index[i]]);
    let c = out.get(r);
    if (!c) {
      out.set(r, c = {
        triangles: [], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity],
        radius(w) { return Math.max(...this.triangles.map((j) => Math.hypot(position[3 * j] - w.x, position[3 * j + 1] - w.y))); },
      });
    }
    for (let j = i; j < i + 3; j++) {
      c.triangles.push(index[j]);
      for (let a = 0; a < 3; a++) {
        const x = position[3 * index[j] + a];
        c.min[a] = Math.min(c.min[a], x); c.max[a] = Math.max(c.max[a], x);
      }
    }
  }
  return [...out.values()];
}

/** Sous-maillage : seulement les triangles donnés, sommets renumérotés, origine déplacée */
function subset(g, triangles, origin) {
  const map = new Map(), index = new Uint32Array(triangles.length);
  triangles.forEach((j, i) => { if (!map.has(j)) map.set(j, map.size); index[i] = map.get(j); });
  const position = new Float32Array(map.size * 3), normal = new Float32Array(map.size * 3), uv = new Float32Array(map.size * 2);
  for (const [j, i] of map) {
    for (let a = 0; a < 3; a++) {
      position[3 * i + a] = g.position[3 * j + a] - origin.getComponent(a);
      normal[3 * i + a] = g.normal[3 * j + a];
    }
    uv[2 * i] = g.uv[2 * j]; uv[2 * i + 1] = g.uv[2 * j + 1];
  }
  return { position, normal, uv, index };
}

// --- Pilote : pose (mêmes coordonnées que la moto ; « side » = +1 à sa droite, côté appareil) ---
const POSE = {
  hips: v(-0.08, 0.945, MID_Z),
  hipsLean: 0.3, // rad : bassin, puis chaque vertèbre
  spineLean: [0.12, 0.12, 0.1],
  headLift: 0.68, // rad : la tête se redresse vers la route
  grip: (side) => v(0.65, 1.165, MID_Z + side * 0.375),
  wrist: (side) => v(-0.08, 0.04, -side * 0.005), // du guidon au poignet
  elbow: (side) => v(-0.25, -0.45, side * 0.75),
  ankle: (side) => v(0.06, 0.445, MID_Z + side * 0.225),
  knee: (side) => v(1, 0.45, side * 0.22),
  curl: [0.95, 1.25, 0.8], // rad : flexion des trois phalanges
};
const SKIP = /Eye|Teeth/; // cachés par le casque
const X = v(1, 0, 0), Y = v(0, 1, 0), Z = v(0, 0, 1);

const worldPos = (b) => new Vector3().setFromMatrixPosition(b.matrixWorld);
const worldQuat = (b) => new Quaternion().setFromRotationMatrix(new Matrix4().extractRotation(b.matrixWorld));

/** Applique une rotation exprimée dans le monde à un os */
function rotateWorld(bone, q) {
  const parent = worldQuat(bone.parent);
  bone.quaternion.premultiply(parent.clone().invert().multiply(q).multiply(parent));
  bone.updateMatrixWorld(true);
}
/** Oriente l'os a pour que b, son descendant, soit dans la direction de `target` */
function aim(a, b, target) {
  const from = worldPos(b).sub(worldPos(a)).normalize(), to = target.clone().sub(worldPos(a)).normalize();
  rotateWorld(a, new Quaternion().setFromUnitVectors(from, to));
}
/** Chaîne de deux os a-b-c : amène c sur `target`, articulation b poussée vers `pole` */
function twoBone(a, b, c, target, pole) {
  const A = worldPos(a), l1 = A.distanceTo(worldPos(b)), l2 = worldPos(b).distanceTo(worldPos(c));
  const dir = target.clone().sub(A), d = Math.min(dir.length(), (l1 + l2) * 0.999);
  dir.normalize();
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const side = pole.clone().addScaledVector(dir, -pole.dot(dir)).normalize();
  const joint = A.clone().addScaledVector(dir, along).addScaledVector(side, Math.sqrt(Math.max(0, l1 * l1 - along * along)));
  aim(a, b, joint);
  aim(b, c, A.clone().addScaledVector(dir, d));
}

function poseRider(doc) {
  const bones = new Map(); // nœud glTF → os
  const joints = new Map(); // nom sans suffixe → os
  const build = (node, parent) => {
    const b = new Bone();
    b.position.fromArray(node.getTranslation()); b.quaternion.fromArray(node.getRotation()); b.scale.fromArray(node.getScale());
    bones.set(node, b); joints.set(node.getName().replace(/_\d+$/, ''), b);
    parent?.add(b);
    node.listChildren().forEach((c) => build(c, b));
    return b;
  };
  const root = new Bone();
  doc.getRoot().listScenes()[0].listChildren().forEach((n) => build(n, root));
  root.updateMatrixWorld(true);
  const J = (n) => { const b = joints.get(n); if (!b) throw new Error(`Os absent du modèle « Biker » : ${n}`); return b; };

  // Pieds : orientation de repos, pour les reposer à plat dans le sens de la marche
  const turn = new Quaternion().setFromAxisAngle(Y, Math.PI / 2); // le modèle regarde +z, la moto va vers +x
  const flat = ['Left', 'Right'].map((s) => turn.clone().multiply(worldQuat(J(`${s}Foot`))));

  const lean = (b, a) => rotateWorld(b, new Quaternion().setFromAxisAngle(Z, -a));
  const hips = J('Hips');
  rotateWorld(hips, turn);
  hips.position.copy(POSE.hips).applyMatrix4(hips.parent.matrixWorld.clone().invert());
  hips.updateMatrixWorld(true);
  lean(hips, POSE.hipsLean);
  ['Spine', 'Spine1', 'Spine2'].forEach((n, i) => lean(J(n), POSE.spineLean[i]));
  lean(J('Neck'), -POSE.headLift * 0.4);
  lean(J('Head'), -POSE.headLift * 0.6);

  for (const [i, s] of ['Left', 'Right'].entries()) {
    const side = s === 'Right' ? 1 : -1;
    twoBone(J(`${s}UpLeg`), J(`${s}Leg`), J(`${s}Foot`), POSE.ankle(side), POSE.knee(side));
    const foot = J(`${s}Foot`);
    rotateWorld(foot, flat[i].clone().multiply(worldQuat(foot).invert()));

    const grip = POSE.grip(side);
    twoBone(J(`${s}Arm`), J(`${s}ForeArm`), J(`${s}Hand`), grip.clone().add(POSE.wrist(side)), POSE.elbow(side));
    // Main : doigts vers l'avant par-dessus la poignée, paume vers le bas
    const hand = J(`${s}Hand`);
    aim(hand, J(`${s}HandMiddle1`), worldPos(hand).add(v(0.9, -0.1, 0)));
    const across = worldPos(J(`${s}HandPinky1`)).sub(worldPos(J(`${s}HandIndex1`)));
    const forward = worldPos(J(`${s}HandMiddle1`)).sub(worldPos(hand)).normalize();
    across.addScaledVector(forward, -across.dot(forward)).normalize();
    const want = Z.clone().multiplyScalar(side).addScaledVector(forward, -side * forward.z).normalize(); // auriculaire vers l'extérieur
    rotateWorld(hand, new Quaternion().setFromAxisAngle(forward, Math.atan2(across.clone().cross(want).dot(forward), across.dot(want))));
    for (const f of ['Index', 'Middle', 'Ring', 'Pinky']) {
      POSE.curl.forEach((a, k) => lean(J(`${s}Hand${f}${k + 1}`), a));
    }
    rotateWorld(J(`${s}HandThumb1`), new Quaternion().setFromAxisAngle(Z, -0.7));
  }
  return bones;
}

/** Maillages du pilote, figés dans la pose */
function bakeRider(doc) {
  const bones = poseRider(doc);
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin(), mesh = node.getMesh();
    if (!skin || !mesh) continue;
    const ibm = skin.getInverseBindMatrices().getArray();
    const mats = skin.listJoints().map((j, i) => bones.get(j).matrixWorld.clone().multiply(new Matrix4().fromArray(ibm, 16 * i)));
    for (const prim of mesh.listPrimitives()) {
      if (SKIP.test(prim.getMaterial().getName())) continue;
      const P = prim.getAttribute('POSITION'), N = prim.getAttribute('NORMAL');
      const JA = prim.getAttribute('JOINTS_0'), W = prim.getAttribute('WEIGHTS_0');
      const n = P.getCount(), position = new Float32Array(3 * n), normal = new Float32Array(3 * n);
      const m = new Matrix4(), e = [], j = [], w = [];
      for (let i = 0; i < n; i++) {
        JA.getElement(i, j); W.getElement(i, w);
        const sum = w[0] + w[1] + w[2] + w[3];
        m.elements.fill(0);
        for (let k = 0; k < 4; k++) if (w[k]) for (let q = 0; q < 16; q++) m.elements[q] += mats[j[k]].elements[q] * w[k] / sum;
        new Vector3().fromArray(P.getElement(i, e)).applyMatrix4(m).toArray(position, 3 * i);
        new Vector3().fromArray(N.getElement(i, e)).transformDirection(m).toArray(normal, 3 * i);
      }
      parts.push({
        geometry: { position, normal, uv: Float32Array.from(prim.getAttribute('TEXCOORD_0').getArray()), index: Uint32Array.from(prim.getIndices().getArray()) },
        material: prim.getMaterial(),
      });
    }
  }
  return parts;
}

// --- Écriture ---
const jpeg = async (texture, size, quality) =>
  new Uint8Array(await sharp(texture.getImage()).flatten({ background: '#000' }).resize(size, size, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer());

async function main() {
  const [bikeZip, riderZip] = process.argv.slice(2);
  if (!bikeZip || !riderZip) throw new Error(USAGE);
  const work = await mkdtemp(join(tmpdir(), 'dof-moto-'));
  try {
    const io = new NodeIO();
    const read = async (zip, name) => {
      const dir = join(work, name);
      await mkdir(dir);
      extract(resolve(zip), dir);
      return io.read(join(dir, 'scene.gltf'));
    };
    const bike = await read(bikeZip, 'bike'), rider = await read(riderZip, 'rider');

    const doc = new Document(), buffer = doc.createBuffer(), scene = doc.createScene('moto');
    const accessor = (array, type) => doc.createAccessor().setArray(array).setType(type).setBuffer(buffer);
    const primitive = (g, material) => doc.createPrimitive()
      .setAttribute('POSITION', accessor(g.position, 'VEC3')).setAttribute('NORMAL', accessor(g.normal, 'VEC3'))
      .setAttribute('TEXCOORD_0', accessor(g.uv, 'VEC2'))
      .setIndices(accessor(g.position.length / 3 < 65536 ? Uint16Array.from(g.index) : g.index, 'SCALAR')).setMaterial(material);
    /** Copie un matériau : textures réduites en JPEG, toujours opaque */
    const material = async (src, size) => {
      const m = doc.createMaterial(src.getName()).setBaseColorFactor(src.getBaseColorFactor())
        .setMetallicFactor(src.getMetallicFactor()).setRoughnessFactor(src.getRoughnessFactor()).setNormalScale(src.getNormalScale());
      for (const [get, set, q] of [['getBaseColorTexture', 'setBaseColorTexture', 90], ['getMetallicRoughnessTexture', 'setMetallicRoughnessTexture', 90], ['getNormalTexture', 'setNormalTexture', 92]]) {
        const t = src[get]();
        if (t) m[set](doc.createTexture(`${src.getName()}_${get.slice(3, -7)}`).setMimeType('image/jpeg').setImage(await jpeg(t, size, q)));
      }
      return m;
    };

    // Moto
    const nodes = bike.getRoot().listNodes().filter((n) => n.getMesh());
    const geometries = nodes.map((n) => worldPrimitive(n.getMesh().listPrimitives()[0], n.getWorldMatrix()));
    let minX = Infinity, maxX = -Infinity, minY = Infinity;
    for (const g of geometries) for (let i = 0; i < g.position.length; i += 3) {
      minX = Math.min(minX, g.position[i]); maxX = Math.max(maxX, g.position[i]); minY = Math.min(minY, g.position[i + 1]);
    }
    const origin = v((minX + maxX) / 2, minY, MID_Z);
    const bikeMaterial = await material(nodes[0].getMesh().listPrimitives()[0].getMaterial(), 2048);
    const meshes = new Map(['chassis', ...WHEELS.map((w) => w.name)].map((n) => [n, doc.createMesh(n)]));
    for (const g of geometries) {
      const split = new Map([...meshes.keys()].map((n) => [n, []]));
      for (const c of components(g)) {
        const list = split.get(WHEELS.find((w) => turns(c, w))?.name ?? 'chassis');
        for (const j of c.triangles) list.push(j);
      }
      for (const [name, triangles] of split) {
        if (!triangles.length) continue;
        const w = WHEELS.find((x) => x.name === name);
        meshes.get(name).addPrimitive(primitive(subset(g, triangles, w ? v(w.x, w.y, MID_Z) : origin), bikeMaterial));
        console.log(`  ${name} : ${triangles.length / 3} triangles`);
      }
    }
    for (const [name, mesh] of meshes) {
      const w = WHEELS.find((x) => x.name === name);
      scene.addChild(doc.createNode(name).setMesh(mesh).setTranslation(w ? [w.x - origin.x, w.y - origin.y, 0] : [0, 0, 0]));
    }

    // Pilote
    const riderMesh = doc.createMesh('pilote');
    for (const { geometry: g, material: src } of bakeRider(rider)) {
      for (let i = 0; i < g.position.length; i++) g.position[i] -= origin.getComponent(i % 3);
      const m = await material(src, 1024);
      if (src.getName() === 'Wolf3D_Body') m.setBaseColorFactor([0.03, 0.03, 0.035, 1]).setRoughnessFactor(0.6); // mains gantées
      riderMesh.addPrimitive(primitive(g, m));
    }
    scene.addChild(doc.createNode('pilote').setMesh(riderMesh));

    const out = modelDir('moto');
    await mkdir(out, { recursive: true });
    const dest = join(out, 'moto.glb');
    await writeFile(`${dest}.tmp`, await io.writeBinary(doc));
    await rename(`${dest}.tmp`, dest);
    await copyFile(join(work, 'bike', 'license.txt'), join(out, 'license-cafe-racer.txt'));
    await copyFile(join(work, 'rider', 'license.txt'), join(out, 'license-biker.txt'));
    console.log(`ok ${dest} (${megaoctets((await stat(dest)).size)})`);
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}

main().catch((e) => { console.error(e.message); process.exitCode = 1; });
