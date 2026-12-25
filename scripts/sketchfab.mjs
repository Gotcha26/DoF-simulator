// Outils communs aux scripts de préparation des modèles téléchargés à la main sur Sketchfab
// (archive .zip au format glTF) : décompression, lecture, écriture d'un seul .glb et de la licence.
import { execFileSync } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rename, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

/** Dossier des modèles servis : public/assets/models/<id>/ */
export const modelDir = (id) =>
  join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets', 'models', id);

export const megaoctets = (n) => `${(n / 1e6).toFixed(1)} Mo`;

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
export function extract(zip, dest) {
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

/**
 * Prépare un modèle Sketchfab : lit l'archive donnée en argument, vérifie qu'elle contient les
 * fichiers `expected` à sa racine, laisse `transform(doc)` modifier le document glTF, puis écrit
 * public/assets/models/<id>/<id>.glb (un seul fichier) et la licence à côté. Relancer le script
 * réécrit les mêmes fichiers.
 */
export async function prepareSketchfab({ id, usage, expected, transform }) {
  const zip = process.argv[2];
  if (!zip) {
    console.error(usage);
    process.exitCode = 1;
    return;
  }
  if (!(await exists(zip))) {
    console.error(`Archive introuvable : ${zip}\n\n${usage}`);
    process.exitCode = 1;
    return;
  }
  const work = await mkdtemp(join(tmpdir(), `dof-${id}-`));
  try {
    extract(resolve(zip), work);
    const missing = [];
    for (const f of expected) if (!(await exists(join(work, f)))) missing.push(f);
    if (missing.length) {
      throw new Error(
        `Archive inattendue : ${missing.join(', ')} absent(s) à sa racine.\n` +
          `Attendu : export glTF de Sketchfab (${expected.join(', ')}, textures/).`,
      );
    }

    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    let doc;
    try {
      doc = await io.read(join(work, 'scene.gltf'));
    } catch (e) {
      throw new Error(`Lecture de scene.gltf impossible (texture ou tampon manquant ?) : ${e.message}`);
    }
    if (!doc.getRoot().listTextures().length) {
      throw new Error('Archive inattendue : scene.gltf ne référence aucune texture.');
    }
    await transform(doc);

    const out = modelDir(id);
    await mkdir(out, { recursive: true });
    const dest = join(out, `${id}.glb`);
    // writeBinary : un seul .glb (io.write choisirait le format d'après l'extension du fichier temporaire)
    await writeFile(`${dest}.tmp`, await io.writeBinary(doc));
    await rename(`${dest}.tmp`, dest);
    await copyFile(join(work, 'license.txt'), join(out, 'license.txt'));
    console.log(`ok ${dest} (${megaoctets((await stat(dest)).size)})`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
