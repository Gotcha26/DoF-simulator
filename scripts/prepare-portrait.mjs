// Prépare le portrait scanné « Photogrammetry Headscan - Jon Tojek - 2022 » (tojek_vfx, CC BY 4.0,
// https://skfb.ly/owxt7) à partir de l'archive glTF téléchargée à la main sur Sketchfab :
//   npm run assets:portrait -- <chemin de l'archive .zip>
// Écrit public/assets/models/portrait/portrait.glb (un seul fichier, textures 4k converties en JPEG)
// et la licence à côté. Relancer le script réécrit les mêmes fichiers.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import sharp from 'sharp';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'models', 'portrait');
// Qualité JPEG : textures 4096² gardées, ≈ 14,7 Mo servis (plafond : 15 Mo), dont 9,1 Mo de normales en 4:4:4
const JPEG_QUALITY = 95;
const EXPECTED = ['scene.gltf', 'scene.bin', 'license.txt'];
const USAGE =
  'Usage : npm run assets:portrait -- <archive.zip>\n' +
  'Archive : modèle « Photogrammetry Headscan - Jon Tojek - 2022 » (https://skfb.ly/owxt7),\n' +
  'téléchargé sur Sketchfab au format glTF.';

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

/** Message d'échec d'un outil : sa sortie d'erreur si elle existe, sinon l'erreur de lancement. */
function failure(tool, e) {
  const stderr = e.stderr?.toString().trim();
  return `  ${tool} : ${stderr || e.message}`;
}

/**
 * Décompresse le zip avec tar (bsdtar, livré avec Windows et macOS), sinon unzip.
 * Sous Windows, lancer depuis PowerShell ou cmd : le tar de Git Bash (GNU tar) ne lit pas les zip.
 */
function extract(zip, dest) {
  try {
    execFileSync('tar', ['-xf', zip, '-C', dest], { stdio: 'pipe' });
  } catch (eTar) {
    try {
      execFileSync('unzip', ['-q', zip, '-d', dest], { stdio: 'pipe' });
    } catch (eUnzip) {
      throw new Error(
        `Impossible de décompresser ${zip} (ni tar ni unzip n'y arrivent) :\n` +
          `${failure('tar', eTar)}\n${failure('unzip', eUnzip)}`,
      );
    }
  }
}

async function prepare(zip, work) {
  extract(zip, work);
  const missing = [];
  for (const f of EXPECTED) if (!(await exists(join(work, f)))) missing.push(f);
  if (missing.length) {
    throw new Error(
      `Archive inattendue : ${missing.join(', ')} absent(s) à sa racine.\n` +
        'Attendu : export glTF de Sketchfab (scene.gltf, scene.bin, textures/, license.txt).',
    );
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  let doc;
  try {
    doc = await io.read(join(work, 'scene.gltf'));
  } catch (e) {
    throw new Error(`Lecture de scene.gltf impossible (texture ou tampon manquant ?) : ${e.message}`);
  }
  const textures = doc.getRoot().listTextures();
  if (!textures.length) throw new Error('Archive inattendue : scene.gltf ne référence aucune texture.');
  // Cartes de normales : pas de sous-échantillonnage 4:2:0 (il moyennerait deux composantes de la
  // normale sur 2 × 2 pixels) ; les autres textures gardent le réglage par défaut
  const normals = new Set(doc.getRoot().listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
  for (const t of textures) {
    if (t.getMimeType() !== 'image/png') continue;
    const options = { quality: JPEG_QUALITY, mozjpeg: true };
    if (normals.has(t)) options.chromaSubsampling = '4:4:4';
    const jpeg = await sharp(t.getImage()).jpeg(options).toBuffer();
    const { width, height } = await sharp(jpeg).metadata();
    t.setImage(new Uint8Array(jpeg));
    t.setMimeType('image/jpeg');
    t.setURI(t.getURI().replace(/\.png$/i, '.jpg'));
    const note = options.chromaSubsampling ? ' (normales, 4:4:4)' : '';
    console.log(`  ${t.getURI()} : ${width}×${height}, ${(jpeg.length / 1e6).toFixed(1)} Mo${note}`);
  }

  await mkdir(OUT, { recursive: true });
  const dest = join(OUT, 'portrait.glb');
  // writeBinary : un seul .glb (io.write choisirait le format d'après l'extension du fichier temporaire)
  await writeFile(`${dest}.tmp`, await io.writeBinary(doc));
  await rename(`${dest}.tmp`, dest);
  await copyFile(join(work, 'license.txt'), join(OUT, 'license.txt'));
  console.log(`ok ${dest} (${((await stat(dest)).size / 1e6).toFixed(1)} Mo)`);
}

const zip = process.argv[2];
if (!zip) {
  console.error(USAGE);
  process.exitCode = 1;
} else if (!(await exists(zip))) {
  console.error(`Archive introuvable : ${zip}\n\n${USAGE}`);
  process.exitCode = 1;
} else {
  const work = await mkdtemp(join(tmpdir(), 'dof-portrait-'));
  try {
    await prepare(resolve(zip), work);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
