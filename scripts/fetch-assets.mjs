// Télécharge les modèles et l'environnement du prototype dans public/assets/.
// Sources : Poly Haven (CC0), dépôt three.js (tête Lee Perry-Smith, CC BY 3.0)
// et Smithsonian Institution (buste de Washington, CC0).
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

async function exists(path) {
  try {
    return (await stat(path)).size > 0;
  } catch {
    return false;
  }
}

async function download(url, dest) {
  if (await exists(dest)) return;
  const res = await fetch(url, { headers: UA });
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  await mkdir(dirname(dest), { recursive: true });
  await writeFile(dest, Buffer.from(await res.arrayBuffer()));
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

// Buste de George Washington (Smithsonian, CC0) : servi tel quel, sans aucune modification
await download(WASHINGTON_URL, join(ROOT, 'models', 'washington', 'gw_bust-150k-4096.glb'));
console.log('Ressources prêtes.');
