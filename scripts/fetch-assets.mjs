// Télécharge les modèles et l'environnement du prototype dans public/assets/.
// Sources : Poly Haven (CC0), dépôt three.js (tête Lee Perry-Smith, CC BY 3.0)
// et Smithsonian Institution (bustes de Washington, CC0).
// Les textures des décors 3D (public/assets/decors/) sont converties en WebP.
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
const UA = { 'User-Agent': 'dof-prototype-fetch' };

// identifiant Poly Haven -> résolution des textures
const MODELS = {
  marble_bust_01: '2k',
  chess_set: '1k',
  street_lamp_01: '1k',
  painted_wooden_bench: '1k',
};
const HDRIS = { st_peters_square_night: '4k', piazza_san_marco: '4k' };
const THREE_BASE = 'https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/models/gltf/LeePerrySmith/';
const THREE_FILES = [
  'LeePerrySmith.glb',
  'Map-COL.jpg',
  'Infinite-Level_02_Tangent_SmoothUV.jpg',
  'LeePerrySmith_License.txt',
];
const WASHINGTON_URL =
  'https://3d-api.si.edu/content/document/3d_package:d8c63fde-4ebc-11ea-b77f-2e728ce88125/resources/gw_bust-150k-4096.glb';
// Buste de George Washington par Houdon (NPG.78.1), plâtre vers 1786, avec la taille du fichier publié
const HOUDON_FILE = 'NPG_78_1-GeorgeWashington-150k-4096_std.glb';
const HOUDON_URL = `https://3d-api.si.edu/content/document/3d_package:ff28cb3a-ad00-43b3-a928-fa61ab0a288f/resources/${HOUDON_FILE}`;
const HOUDON_SIZE = 8_719_096;

async function exists(path) {
  try {
    return (await stat(path)).size > 0;
  } catch {
    return false;
  }
}

// expectedSize : taille attendue en octets ; un fichier d'une autre taille est refusé (ou retéléchargé)
async function download(url, dest, expectedSize) {
  if (await exists(dest)) {
    if (expectedSize === undefined || (await stat(dest)).size === expectedSize) return;
  }
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  const data = Buffer.from(await res.arrayBuffer());
  if (expectedSize !== undefined && data.length !== expectedSize) {
    throw new Error(`${url} : ${data.length} octets reçus, ${expectedSize} attendus`);
  }
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, data);
  console.log('ok', dest.slice(ROOT.length + 1));
}

async function files(id) {
  const res = await fetch(`https://api.polyhaven.com/files/${id}`, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} files/${id}`);
  return res.json();
}

for (const [id, res] of Object.entries(MODELS)) {
  const gltf = (await files(id)).gltf[res].gltf;
  const dir = join(ROOT, 'models', id);
  await download(gltf.url, join(dir, `${id}.gltf`));
  for (const [rel, inc] of Object.entries(gltf.include ?? {})) {
    await download(inc.url, join(dir, rel));
  }
}

for (const [id, res] of Object.entries(HDRIS)) {
  const hdr = (await files(id)).hdri[res].hdr;
  await download(hdr.url, join(ROOT, 'hdri', `${id}.hdr`));
}

for (const f of THREE_FILES) {
  await download(THREE_BASE + f, join(ROOT, 'models', 'lee_perry_smith', f));
}

// Bustes de George Washington (Smithsonian, CC0) : servis tels quels, sans aucune modification
await download(WASHINGTON_URL, join(ROOT, 'models', 'washington', 'gw_bust-150k-4096.glb'));
await download(HOUDON_URL, join(ROOT, 'models', 'houdon', HOUDON_FILE), HOUDON_SIZE);

// Décors 3D de l'onglet Netteté : [dossier, ressource, résolution, cartes]
const DECOR_SKIES = { galerie: 'kloofendal_48d_partly_cloudy_puresky', parc: 'qwantani_sunset_puresky' };
const DECOR_TEXTURES = [
  ['galerie', 'concrete_pavement_02', '2k', ['Diffuse', 'nor_gl', 'arm']],
  ['galerie', 'marble_01', '2k', ['Diffuse', 'nor_gl', 'arm']],
  ['galerie', 'white_plaster_02', '1k', ['Diffuse', 'nor_gl']],
  ['parc', 'gravel_floor_02', '1k', ['Diffuse', 'nor_gl', 'arm']],
  ['parc', 'forest_leaves_02', '1k', ['Diffuse', 'nor_gl']],
  ['parc', 'bark_brown_02', '1k', ['Diffuse', 'nor_gl']],
];
const WEBP = { quality: 85, effort: 5 };

async function buffer(url) {
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return Buffer.from(await res.arrayBuffer());
}

for (const [decor, id] of Object.entries(DECOR_SKIES)) {
  const dest = join(ROOT, 'decors', decor, 'ciel.hdr');
  if (!(await exists(dest))) await download((await files(id)).hdri['2k'].hdr.url, dest);
}
for (const [decor, id, res, maps] of DECOR_TEXTURES) {
  for (const map of maps) {
    const dest = join(ROOT, 'decors', decor, `${id}_${map.toLowerCase()}.webp`);
    if (await exists(dest)) continue;
    await mkdir(dirname(dest), { recursive: true });
    await sharp(await buffer((await files(id))[map][res].jpg.url)).webp(WEBP).toFile(dest);
    console.log('ok', dest.slice(ROOT.length + 1));
  }
}
// Rameau feuillu, dessiné : tiges et feuilles nervurées sur fond transparent, en gris clair.
// La couleur d'automne est donnée par le décor, arbre par arbre.
const twig = join(ROOT, 'decors', 'parc', 'feuilles.webp');
if (!(await exists(twig))) {
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const SIDE = 768, stems = [], leaves = [];
  const leaf = (x, y, deg, k) => {
    const g = Math.round(150 + 95 * rnd()), v = Math.round(g * 0.72), d = Math.round(g * 0.86);
    const veins = [0.25, 0.42, 0.59, 0.75].map((t) => `M${100 * t} 0L${100 * t + 17} ${-20 * (1.15 - t)}M${100 * t} 0L${100 * t + 17} ${20 * (1.15 - t)}`).join('');
    leaves.push(`<g transform="translate(${x} ${y}) rotate(${deg}) scale(${k} ${k * (0.75 + 0.35 * rnd())})">
      <path d="M0 0C18 -34 62 -36 104 0C62 36 18 34 0 0Z" fill="rgb(${g},${g},${g})"/>
      <path d="M0 0C18 34 62 36 104 0Z" fill="rgb(${d},${d},${d})"/>
      <path d="M-14 0L100 0${veins}" stroke="rgb(${v},${v},${v})" stroke-width="2" fill="none"/></g>`);
  };
  for (let k = 0; k < 9; k++) {
    const a = -Math.PI / 2 + (k - 4) * 0.42 + 0.2 * (rnd() - 0.5), len = SIDE * (0.36 + 0.14 * rnd());
    const [ox, oy] = [SIDE / 2, SIDE * 0.62];
    stems.push(`<path d="M${ox} ${oy}L${ox + len * Math.cos(a)} ${oy + len * Math.sin(a)}"/>`);
    for (let i = 2; i <= 10; i++) {
      const t = i / 10, side = i === 10 ? 0 : i % 2 ? 1 : -1;
      const deg = ((a + side * (0.6 + 0.6 * rnd())) * 180) / Math.PI;
      leaf(ox + len * t * Math.cos(a) * 0.82, oy + len * t * Math.sin(a) * 0.82, deg, 0.62 + 0.3 * rnd());
    }
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SIDE}" height="${SIDE}"><g stroke="#6b5a48" stroke-width="5">${stems.join('')}</g>${leaves.join('')}</svg>`;
  await sharp(Buffer.from(svg)).webp(WEBP).toFile(twig);
  console.log('ok', twig.slice(ROOT.length + 1));
}
console.log('Ressources prêtes.');
