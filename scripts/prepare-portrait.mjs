// Prépare le portrait scanné « Photogrammetry Headscan - Jon Tojek - 2022 » (tojek_vfx, CC BY 4.0,
// https://skfb.ly/owxt7) à partir de l'archive glTF téléchargée à la main sur Sketchfab :
//   npm run assets:portrait -- <chemin de l'archive .zip>
// Écrit public/assets/models/portrait/portrait.glb (un seul fichier, textures 4k converties en JPEG)
// et la licence à côté. Relancer le script réécrit les mêmes fichiers.
import sharp from 'sharp';
import { megaoctets, prepareSketchfab } from './sketchfab.mjs';

// Qualité JPEG : textures 4096² gardées, ≈ 14,7 Mo servis (plafond : 15 Mo), dont 9,1 Mo de normales en 4:4:4
const JPEG_QUALITY = 95;

await prepareSketchfab({
  id: 'portrait',
  usage:
    'Usage : npm run assets:portrait -- <archive.zip>\n' +
    'Archive : modèle « Photogrammetry Headscan - Jon Tojek - 2022 » (https://skfb.ly/owxt7),\n' +
    'téléchargé sur Sketchfab au format glTF.',
  expected: ['scene.gltf', 'scene.bin', 'license.txt'],
  async transform(doc) {
    // Cartes de normales : pas de sous-échantillonnage 4:2:0 (il moyennerait deux composantes de la
    // normale sur 2 × 2 pixels) ; les autres textures gardent le réglage par défaut
    const normals = new Set(doc.getRoot().listMaterials().map((m) => m.getNormalTexture()).filter(Boolean));
    for (const t of doc.getRoot().listTextures()) {
      if (t.getMimeType() !== 'image/png') continue;
      const options = { quality: JPEG_QUALITY, mozjpeg: true };
      if (normals.has(t)) options.chromaSubsampling = '4:4:4';
      const jpeg = await sharp(t.getImage()).jpeg(options).toBuffer();
      const { width, height } = await sharp(jpeg).metadata();
      t.setImage(new Uint8Array(jpeg));
      t.setMimeType('image/jpeg');
      t.setURI(t.getURI().replace(/\.png$/i, '.jpg'));
      const note = options.chromaSubsampling ? ' (normales, 4:4:4)' : '';
      console.log(`  ${t.getURI()} : ${width}×${height}, ${megaoctets(jpeg.length)}${note}`);
    }
  },
});
