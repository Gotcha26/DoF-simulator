/* =====================================================================
   Onglet Vitesse — rendu 3D du viseur : trois routes de campagne à 5, 15
   et 50 m, une moto sur chacune. Mêmes positions, même projection et même
   principe de flou que le dessin 2D (ui/vitesse/draw.ts), qui reste le
   repli quand la 3D n'est pas disponible.

   L'appareil ne bouge pas : le décor est rendu une fois par focale (image
   + profondeur). Ensuite, chaque image ne rend que les motos. Pour une
   pose, chaque moto est accumulée à part, en lumière linéaire : couleur et
   couverture moyennes sur le temps de pose, posées ensuite sur le décor.

   Arbres et herbe sont des images détourées de modèles 3D (Poly Haven),
   pré-rendues sous ce ciel et ce soleil : l'appareil étant fixe, elles lui
   font toujours face.

   Repère : mètres, appareil en (0, CAM_H, 0), regard vers −z.
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { MOTO_LEN, ROADS, SENSOR, type VitesseDerived } from '../core/vitesse';
import { CAM_H, motoX, type LoopParams } from '../ui/vitesse/draw';
import { exposureTimes } from './speed-samples';

const A = 'assets/vitesse/';
const MOTO_URL = 'assets/models/moto/moto.glb';

const SUN_DIR = new THREE.Vector3(0.43, 0.745, 0.51).normalize(); // celui du ciel, derrière l'épaule droite
const SUN_COLOR = '#fff1dc';
const SUN = 5;
const EXPOSURE = 1.5;
const WHEEL_R = 0.337; // m
const ROAD_W = [2.9, 3.4, 4.2]; // m : largeur de chaque route
const STATIC_PASSES = 16; // rendus décalés du décor : lissage des bords et transparence du feuillage
const MAX_SAMPLES = [160, 120, 80]; // images d'une pose, par moto (la plus lointaine est minuscule)

export interface SpeedRenderer {
  /** Image à l'instant tSec (moyenne sur `expose` secondes si > 0), copiée dans le canevas du viseur */
  render(view: CanvasRenderingContext2D, der: VitesseDerived, lp: LoopParams, tSec: number, expose: number): void;
  dispose(): void;
}

// --- Hasard reproductible : le décor est le même à chaque visite ---
function random(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const hash = (i: number, j: number): number => {
  const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return v - Math.floor(v);
};
/** Bruit lisse entre 0 et 1 */
function noise(x: number, y: number): number {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const fbm = (x: number, y: number): number => 0.55 * noise(x, y) + 0.3 * noise(2.1 * x + 7, 2.1 * y) + 0.15 * noise(4.3 * x, 4.3 * y + 3);
const smooth = (a: number, b: number, x: number): number => THREE.MathUtils.smoothstep(x, a, b);

/** Hauteur du terrain à la profondeur d (m) : plat jusqu'après la dernière route, collines, puis relief lointain */
function height(x: number, d: number): number {
  const near = smooth(75, 260, d) * (2 + 7 * fbm(x / 170 + 3, d / 170));
  const hills = smooth(260, 1500, d) * (25 + 125 * fbm(x / 620 + 11, d / 900));
  const far = smooth(2200, 5200, d) * (150 + 520 * fbm(x / 1700 + 5.3, d / 2600));
  return near + hills + far;
}

// --- Décor ---
const load = {
  texture: async (file: string, srgb = true, repeat = false): Promise<THREE.Texture> => {
    const t = await new THREE.TextureLoader().loadAsync(A + file);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 16;
    return t;
  },
  env: async (): Promise<THREE.DataTexture> => {
    const loader = new HDRLoader();
    loader.setDataType(THREE.FloatType);
    const t = await loader.loadAsync(`${A}ciel-env.hdr`);
    // Sous l'horizon, le panorama reflète le ciel : remplacé par l'herbe et la route, pour les reflets des motos
    const { data, width, height: h } = t.image as { data: Float32Array; width: number; height: number };
    for (let j = h / 2; j < h; j++) {
      const k = smooth(h / 2, h / 2 + 5, j);
      for (let i = 0; i < width; i++) {
        const p = 4 * (j * width + i);
        [0.13, 0.135, 0.085].forEach((c, a) => { data[p + a] += (c - data[p + a]) * k; });
      }
    }
    t.mapping = THREE.EquirectangularReflectionMapping;
    t.needsUpdate = true;
    return t;
  },
};

interface Instance { x: number; y: number; d: number; h: number; flip: boolean; tint: THREE.Color }

/** Images détourées face à l'appareil : posées sur leur bord inférieur, de hauteur h */
function sprites(map: THREE.Texture, list: Instance[]): THREE.InstancedMesh {
  const img = map.image as { width: number; height: number };
  const geometry = new THREE.PlaneGeometry(img.width / img.height, 1).translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide }), list.length);
  const m = new THREE.Matrix4();
  list.forEach((s, i) => {
    m.makeScale(s.flip ? -s.h : s.h, s.h, 1).setPosition(s.x, s.y, -s.d);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, s.tint);
  });
  mesh.frustumCulled = false;
  return mesh;
}

const roadEdges = ROADS.map((d, i) => ({ near: d - ROAD_W[i] / 2, far: d + ROAD_W[i] / 2 }));

function grassInstances(): Instance[][] {
  const rnd = random(11), out: Instance[][] = [[], [], [], []];
  const last = roadEdges[2];
  for (let d = 2.1; d < 190; d += 0.1 + 0.026 * d) {
    const road = roadEdges.find((r) => d > r.near - 0.04 && d < r.far + 0.04);
    if (road) { d = road.far + 0.05; }
    // Accotements ras, prés plus hauts ; devant la dernière route, l'herbe ne doit pas cacher les roues
    const verge = Math.min(...roadEdges.map((r) => Math.min(Math.abs(d - r.near), Math.abs(d - r.far))));
    const cap = d < last.near ? CAM_H * (1 - d / 50) + 0.05 : 1;
    const reach = d * 0.8 + 2;
    for (let x = -reach - rnd(); x < reach; ) {
      const patch = fbm(x / 6 + 40, d / 9);
      const wild = verge > 1.1 && patch + 0.25 * (rnd() - 0.5) > 0.53;
      const h = (verge < 0.9 ? 0.65 : 1) * Math.min(cap, wild ? 0.34 + 0.22 * rnd() : (0.14 + 0.09 * rnd()) * (1 + Math.min(1, d / 60)));
      const k = wild ? 2 + Math.floor(rnd() * 2) : Math.floor(rnd() * 2);
      const light = 0.85 + 0.35 * patch + 0.15 * rnd();
      out[k].push({
        x, y: height(x, d) - 0.01, d: d + 0.08 * rnd(), h, flip: rnd() < 0.5,
        tint: new THREE.Color(light * (1.0 + 0.25 * patch), light * 1.05, light * 0.72),
      });
      x += h * (wild ? 2.4 : 8) * (0.75 + 0.3 * rnd());
    }
  }
  return out;
}

function treeInstances(): Instance[][] {
  const rnd = random(5), out: Instance[][] = [[], [], [], [], [], [], []];
  const SIZE = [15, 8, 8.5, 9, 8, 19, 16]; // m : hauteur moyenne de chaque image
  // sink : part de la hauteur enterrée, pour un feuillage qui descend jusqu’au sol (haies, taillis)
  const add = (k: number, x: number, d: number, scale = 1, sink = 0): void => {
    const light = 0.95 + 0.35 * rnd();
    const h = SIZE[k] * scale * (0.75 + 0.5 * rnd());
    out[k].push({
      x, y: height(x, d) - 0.25 - sink * h, d, h, flip: rnd() < 0.5,
      tint: new THREE.Color(light * 1.12, light * 1.08, light * 0.8),
    });
  };
  // Arbres isolés et bosquets au bord du pré
  for (const [k, x, d] of [[0, -39, 92], [1, 13, 84], [2, 21, 88], [0, 58, 118], [4, -9, 105], [3, -14, 101], [1, -68, 97], [2, 88, 122]]) add(k, x, d);
  // Haies : lignes d'arbres serrés
  for (const [d0, slope, gap] of [[150, 0.05, 5], [235, -0.09, 6], [340, 0.06, 7]]) {
    for (let x = -d0 * 0.95; x < d0 * 0.95; x += gap * (0.5 + rnd())) {
      if (noise(x / 38 + d0, d0) > 0.3) add(rnd() < 0.12 ? 5 + Math.floor(rnd() * 2) : Math.floor(rnd() * 5), x, d0 + slope * x + 6 * rnd(), 0.9);
      if (noise(x / 30 + d0, 3) > 0.22) add(1 + Math.floor(rnd() * 2), x + gap * rnd(), d0 + slope * x - 1 - 3 * rnd(), 0.75, 0.42);
    }
  }
  // Forêts sur les collines, de plus en plus denses
  for (let i = 0; i < 16000; i++) {
    const d = 420 + 2000 * Math.pow(rnd(), 1.25), x = (rnd() * 2 - 1) * d * 0.85;
    if (fbm(x / 210 + 20, d / 330 + 4) < 0.45) continue;
    const fir = noise(x / 330 + 9, d / 330) > 0.48;
    add(fir ? 5 + Math.floor(rnd() * 2) : Math.floor(rnd() * 5), x, d, fir ? 1 : 1.15, fir ? 0.12 : 0.3);
  }
  return out;
}

/** Terrain en éventail devant l'appareil, plus fin de près ; teinte des prés par sommet */
function terrain(map: THREE.Texture): THREE.Mesh {
  const NX = 160, ND = 260, position: number[] = [], uv: number[] = [], color: number[] = [], index: number[] = [];
  for (let j = 0; j <= ND; j++) {
    const d = 1.2 * Math.pow(7000 / 1.2, j / ND);
    for (let i = 0; i <= NX; i++) {
      const x = (i / NX * 2 - 1) * (d * 0.9 + 3);
      position.push(x, height(x, d), -d);
      uv.push(x / 2.2, d / 2.2);
      const field = fbm(x / 120 + 2, d / 160), n = 0.75 + 0.5 * fbm(x / 9, d / 14);
      const dry = 0.55 * smooth(0.5, 0.66, field) * smooth(130, 420, d); // prés plus secs au loin
      const wood = 0.85 * smooth(1100, 2600, d); // relief lointain boisé
      const c = [n * (0.5 + 0.6 * dry), n * (0.8 + 0.25 * dry), n * (0.25 + 0.14 * dry)];
      color.push(...c.map((v, a) => v + ([0.1, 0.17, 0.12][a] * n - v) * wood));
    }
  }
  for (let j = 0; j < ND; j++) for (let i = 0; i < NX; i++) {
    const a = j * (NX + 1) + i, b = a + NX + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 1, envMapIntensity: 0.8 }));
}

/** Route : bitume usé, bords irréguliers, lignes de rive */
function road(i: number, map: THREE.Texture, normalMap: THREE.Texture): THREE.Mesh {
  const d = ROADS[i], w = ROAD_W[i], len = 2 * (d * 0.8 + 6), TILE = 2.6;
  const g = new THREE.PlaneGeometry(len, w, 1, 1).rotateX(-Math.PI / 2).translate(0, 0.012, -d);
  const p = g.getAttribute('position'), uv = g.getAttribute('uv');
  for (let k = 0; k < p.count; k++) uv.setXY(k, p.getX(k) / TILE + i * 0.37, -p.getZ(k) / TILE);
  const m = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.93, envMapIntensity: 0.8, color: '#b9b4ad' });
  m.onBeforeCompile = (s) => {
    s.uniforms.uRoad = { value: new THREE.Vector2(d, w / 2) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoad;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoad = vec2(position.x, -position.z);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vRoad;\nuniform vec2 uRoad;')
      .replace('#include <map_fragment>', /* glsl */ `#include <map_fragment>
        float grain = diffuseColor.g;
        float across = abs(vRoad.y - uRoad.x);
        // traces de roulement, un peu plus claires et polies
        diffuseColor.rgb *= 0.92 + 0.16 * smoothstep(0.55, 0.0, abs(across - 0.0));
        // ligne de rive usée
        float line = smoothstep(0.065, 0.05, abs(across - uRoad.y + 0.24));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.61, 0.57), line * smoothstep(0.0, 0.1, grain) * 0.9);
        // poussière et terre vers le bord
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.17, 0.14, 0.085), smoothstep(uRoad.y - 0.17, uRoad.y, across) * 0.8);`);
  };
  return new THREE.Mesh(g, m);
}

/** Balise de bord de route (blanche, bandeau rouge) : un repère net derrière les motos */
function marker(x: number, d: number): THREE.Group {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: '#d9d8d2', roughness: 0.6 });
  const red = new THREE.MeshStandardMaterial({ color: '#8e1a14', roughness: 0.45 });
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.9, 24).translate(0, 0.45, 0), white));
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.0595, 0.0615, 0.12, 24).translate(0, 0.72, 0), red));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(0.055, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.4, 1).translate(0, 0.9, 0), white));
  g.position.set(x, 0, -d);
  return g;
}

/** Ciel : bande de panorama de ±45° en azimut et de −3° à +33° en hauteur, dessinée derrière tout */
function skyMaterial(map: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, tanHalf: { value: new THREE.Vector2() }, jitter: { value: new THREE.Vector2() } },
    vertexShader: 'varying vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    fragmentShader: /* glsl */ `
      uniform sampler2D map; uniform vec2 tanHalf, jitter; varying vec2 vNdc;
      void main() {
        vec3 dir = normalize(vec3((vNdc + jitter) * tanHalf, -1.0));
        float az = degrees(atan(dir.x, -dir.z)), el = degrees(asin(dir.y));
        gl_FragColor = vec4(texture2D(map, vec2(0.5 + az / 90.0, (el + 3.0) / 36.0)).rgb * 1.6 * vec3(1.0, 1.04, 1.1), 1.0);
      }`,
    depthTest: false, depthWrite: false,
  });
}

// --- Passes plein écran ---
const QUAD_VERTEX = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

/** Copie `map` multipliée par `weight` ; fondu additif, ou « par-dessus » (couleurs prémultipliées) */
function copyMaterial(over: boolean): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, weight: { value: 1 } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: 'uniform sampler2D map; uniform float weight; varying vec2 vUv; void main() { gl_FragColor = texture2D(map, vUv) * weight; }',
    depthTest: false, depthWrite: false, transparent: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor, blendDst: over ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
    blendSrcAlpha: THREE.OneFactor, blendDstAlpha: over ? THREE.OneMinusSrcAlphaFactor : THREE.OneFactor,
  });
}

/** Développement : léger assombrissement des coins, tonalité, saturation */
function developMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { map: { value: null } },
    vertexShader: QUAD_VERTEX,
    fragmentShader: /* glsl */ `
      uniform sampler2D map; varying vec2 vUv;
      void main() {
        vec3 c = texture2D(map, vUv).rgb;
        vec2 q = (vUv - 0.5) * vec2(1.0, 0.667);
        c *= 1.0 - 0.55 * dot(q, q);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        float l = dot(gl_FragColor.rgb, vec3(0.2126, 0.7152, 0.0722));
        gl_FragColor.rgb = max(vec3(0.0), mix(vec3(l), gl_FragColor.rgb, 1.22));
        gl_FragColor.rgb = pow(gl_FragColor.rgb, vec3(1.3)) * 1.12;
        #include <colorspace_fragment>
      }`,
    depthTest: false, depthWrite: false,
  });
}

function disposeScene(scene: THREE.Scene): void {
  scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.dispose();
    if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose();
    for (const m of [mesh.material].flat()) {
      for (const v of Object.values(m)) if (v instanceof THREE.Texture) v.dispose();
      m.dispose();
    }
  });
}

/**
 * Charge la scène et prépare le rendu. `onLost` : le navigateur a repris le contexte 3D (le viseur
 * repasse au dessin 2D). Rejette si une ressource manque.
 */
export async function createSpeedRenderer(onLost: () => void): Promise<SpeedRenderer> {
  const tree = ['arbre-1', 'arbre-2', 'arbre-3', 'arbre-4', 'arbre-5', 'sapin-1', 'sapin-2'];
  const grass = ['herbe-1', 'herbe-2', 'herbe-3', 'herbe-4'];
  const [gltf, envMap, sky, tar, tarNormal, soil, ...cut] = await Promise.all([
    new GLTFLoader().loadAsync(MOTO_URL), load.env(), load.texture('ciel.jpg'),
    load.texture('bitume-couleur.jpg', true, true), load.texture('bitume-relief.jpg', false, true), load.texture('sol-couleur.jpg', true, true),
    ...[...tree, ...grass].map((n) => load.texture(`${n}.webp`)),
  ]);

  const gl = new THREE.WebGLRenderer({ antialias: false, alpha: false, powerPreference: 'high-performance' });
  gl.setPixelRatio(1);
  gl.toneMapping = THREE.AgXToneMapping;
  gl.toneMappingExposure = EXPOSURE;
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = THREE.PCFShadowMap;
  gl.autoClear = false;
  const lost = (e: Event): void => { e.preventDefault(); onLost(); };
  gl.domElement.addEventListener('webglcontextlost', lost);

  const pmrem = new THREE.PMREMGenerator(gl);
  const env = pmrem.fromEquirectangular(envMap);
  pmrem.dispose();
  envMap.dispose();

  // --- Décor (fixe) ---
  const world = new THREE.Scene();
  world.environment = env.texture;
  world.fog = new THREE.FogExp2(new THREE.Color(0.27, 0.37, 0.52), 1 / 4300);
  const sun = new THREE.DirectionalLight(SUN_COLOR, SUN);
  sun.position.copy(SUN_DIR);
  world.add(sun, terrain(soil), ...ROADS.map((_, i) => road(i, tar, tarNormal)));
  const cutouts = [...treeInstances(), ...grassInstances()].map((list, i) => sprites(cut[i], list));
  world.add(...cutouts);
  for (const [x, d] of [[-1.75, roadEdges[0].far + 0.35], [5.6, roadEdges[0].far + 0.35], [-6.4, roadEdges[1].far + 0.4], [4.4, roadEdges[1].far + 0.4], [15, roadEdges[1].far + 0.4], [-13, roadEdges[2].far + 0.5], [9, roadEdges[2].far + 0.5]]) {
    world.add(marker(x, d));
  }

  // --- Moto : immobile à l'origine, c'est l'appareil qui se déplace ; son ombre n'est calculée qu'une fois ---
  const stage = new THREE.Scene();
  stage.environment = env.texture;
  const lamp = new THREE.DirectionalLight(SUN_COLOR, SUN);
  lamp.position.copy(SUN_DIR).multiplyScalar(6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: 1, far: 12 });
  lamp.shadow.normalBias = 0.006;
  lamp.shadow.bias = -0.0006;
  lamp.shadow.radius = 2.5;
  stage.add(lamp, gltf.scene);
  const depth = { map: { value: null as THREE.Texture | null }, size: { value: new THREE.Vector2() } };
  /** Le matériau disparaît derrière le décor (herbe devant les roues) : profondeur du décor déjà rendu */
  const behindDecor = (m: THREE.Material, bias: number): void => {
    m.onBeforeCompile = (s) => {
      s.uniforms.uDecor = depth.map;
      s.uniforms.uSize = depth.size;
      s.fragmentShader = s.fragmentShader.replace('void main() {', `uniform sampler2D uDecor; uniform vec2 uSize;\nvoid main() {
        if (gl_FragCoord.z > texture2D(uDecor, gl_FragCoord.xy / uSize).r + ${bias.toFixed(7)}) discard;`);
    };
  };
  gltf.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = mesh.receiveShadow = true;
    const m = mesh.material as THREE.MeshStandardMaterial;
    for (const t of [m.map, m.normalMap, m.roughnessMap]) if (t) t.anisotropy = 8;
    behindDecor(m, 0);
  });
  // Au sol : ombre portée, et ombre de contact sous la moto
  const ground = new THREE.PlaneGeometry(7, 5).rotateX(-Math.PI / 2);
  const shadowMaterial = new THREE.ShadowMaterial({ opacity: 0.72 });
  const cast = new THREE.Mesh(ground, shadowMaterial);
  cast.position.y = 0.02;
  cast.receiveShadow = true;
  const contactMaterial = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 p; void main() { p = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `varying vec2 p;
      float spot(vec2 c, vec2 r) { vec2 q = (p - c) / r; return exp(-dot(q, q)); }
      void main() {
        float a = 0.4 * spot(vec2(0.0), vec2(0.75, 0.24)) + 0.75 * spot(vec2(0.76, 0.0), vec2(0.17, 0.08)) + 0.75 * spot(vec2(-0.76, 0.0), vec2(0.17, 0.08));
        gl_FragColor = vec4(0.0, 0.0, 0.0, min(a, 0.9));
      }`,
    transparent: true, depthWrite: false,
  });
  const contact = new THREE.Mesh(ground, contactMaterial);
  contact.position.y = 0.018;
  for (const m of [shadowMaterial, contactMaterial]) behindDecor(m, 0.00002);
  stage.add(contact, cast);
  gl.shadowMap.autoUpdate = false;
  gl.shadowMap.needsUpdate = true;
  const wheels = ['roue_av', 'roue_ar'].map((n) => gltf.scene.getObjectByName(n)!);

  // --- Cibles et passes ---
  const float = gl.extensions.has('EXT_color_buffer_float') && gl.extensions.has('EXT_float_blend') ? THREE.FloatType : THREE.HalfFloatType;
  const target = (o: THREE.RenderTargetOptions = {}): THREE.WebGLRenderTarget =>
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, ...o });
  const rough = target({ depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.FloatType) }); // un rendu du décor
  const decor = target({ type: float }); // décor lissé
  const moto = target({ depthBuffer: true, samples: 4 }); // une moto à un instant
  const streak = target({ type: float }); // une moto moyennée sur la pose
  const photo = target({ type: float });
  const targets = [rough, decor, moto, streak, photo];
  depth.map.value = rough.depthTexture;

  const skyQuad = new FullScreenQuad(skyMaterial(sky));
  const add = new FullScreenQuad(copyMaterial(false)), over = new FullScreenQuad(copyMaterial(true));
  const develop = new FullScreenQuad(developMaterial());
  const uniforms = (q: FullScreenQuad): Record<string, THREE.IUniform> => (q.material as THREE.ShaderMaterial).uniforms;
  const draw = (q: FullScreenQuad, map: THREE.Texture, to: THREE.WebGLRenderTarget | null, weight = 1): void => {
    uniforms(q).map.value = map;
    if (uniforms(q).weight) uniforms(q).weight.value = weight;
    gl.setRenderTarget(to);
    q.render(gl);
  };
  const clear = (t: THREE.WebGLRenderTarget): void => {
    gl.setRenderTarget(t);
    gl.setClearColor(0x000000, 0);
    gl.clear();
  };

  const camera = new THREE.PerspectiveCamera(30, 3 / 2, 0.8, 9000);
  let W = 0, H = 0, focal = 0;

  /** Décor : plusieurs rendus décalés d'une fraction de pixel ; chacun a son seuil de transparence */
  const renderDecor = (): void => {
    camera.position.set(0, CAM_H, 0);
    clear(decor);
    const tanV = SENSOR.h / 2 / focal;
    uniforms(skyQuad).tanHalf.value.set(tanV * W / H, tanV);
    for (let k = STATIC_PASSES - 1; k >= 0; k--) {
      // le dernier rendu n'est pas décalé : c'est sa profondeur que lisent les motos
      const jx = k ? (k * 0.7549) % 1 - 0.5 : 0, jy = k ? (k * 0.5698) % 1 - 0.5 : 0;
      camera.setViewOffset(W, H, jx, jy, W, H);
      uniforms(skyQuad).jitter.value.set(2 * jx / W, -2 * jy / H);
      for (const c of cutouts) (c.material as THREE.MeshBasicMaterial).alphaTest = 0.06 + 0.88 * (((k * 7) % STATIC_PASSES) + 0.5) / STATIC_PASSES;
      clear(rough);
      skyQuad.render(gl);
      gl.render(world, camera);
      draw(add, rough.texture, decor, 1 / STATIC_PASSES);
    }
    camera.clearViewOffset();
  };

  const renderMoto = (x: number, d: number): void => {
    camera.position.set(-x, CAM_H, d);
    for (const w of wheels) w.rotation.z = -x / WHEEL_R;
    clear(moto);
    gl.render(stage, camera);
  };

  return {
    render(view, der, lp, tSec, expose) {
      const w = view.canvas.width, h = view.canvas.height;
      const resized = w !== W || h !== H;
      if (resized) {
        W = w; H = h;
        gl.setSize(W, H, false);
        for (const t of targets) t.setSize(W, H);
        depth.size.value.set(W, H);
        camera.aspect = W / H;
      }
      if (resized || der.f !== focal) {
        focal = der.f;
        camera.fov = 2 * Math.atan(SENSOR.h / 2 / focal) * 180 / Math.PI;
        camera.updateProjectionMatrix();
        renderDecor();
      }
      clear(photo);
      draw(add, decor.texture, photo);
      for (let i = ROADS.length - 1; i >= 0; i--) { // de la plus lointaine à la plus proche
        const d = ROADS[i];
        const { times, weight } = exposureTimes({
          x: (t) => motoX(lp, i, t), speed: lp.speed, tSec, expose,
          pxPerM: focal * W / SENSOR.w / d,
          half: (d + 0.5) * SENSOR.w / 2 / focal + MOTO_LEN / 2 + 1.2, // 1,2 m : l'ombre dépasse
          max: MAX_SAMPLES[i],
        });
        if (!times.length) continue;
        if (weight === 1) {
          renderMoto(motoX(lp, i, times[0]), d);
          draw(over, moto.texture, photo);
          continue;
        }
        clear(streak);
        for (const t of times) {
          renderMoto(motoX(lp, i, t), d);
          draw(add, moto.texture, streak, weight);
        }
        draw(over, streak.texture, photo);
      }
      draw(develop, photo.texture, null);
      view.drawImage(gl.domElement, 0, 0);
    },
    dispose() {
      gl.domElement.removeEventListener('webglcontextlost', lost);
      disposeScene(world);
      disposeScene(stage);
      env.dispose();
      sky.dispose();
      for (const t of targets) { t.depthTexture?.dispose(); t.dispose(); }
      for (const q of [skyQuad, add, over, develop]) { (q.material as THREE.Material).dispose(); q.dispose(); }
      gl.dispose();
      gl.forceContextLoss();
    },
  };
}
