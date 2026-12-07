// Télécharge les modèles et l'environnement du prototype dans public/assets/.
// Sources : Poly Haven (CC0), dépôt three.js (tête Lee Perry-Smith, CC BY 3.0)
// et Smithsonian Institution (bustes de Washington, CC0).
import { mkdir, writeFile, stat } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
const UA = { 'User-Agent': 'dof-prototype-fetch' };

// identifiant Poly Haven -> résolution des textures
const MODELS = {
  marble_bust_01: '2k',
  chess_set: '1k',
  street_lamp_01: '1k',
};
const HDRIS = { st_peters_square_night: '4k', piazza_san_marco: '4k' };
const THREE_BASE = 'https://raw.githubusercontent.com/mrdoob/three.js/r187/examples/models/gltf/LeePerrySmith/';
const THREE_FILES = [
  'LeePerrySmith.glb',
  'Map-COL.jpg',
  'Map-SPEC.jpg',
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
console.log('Ressources prêtes.');
