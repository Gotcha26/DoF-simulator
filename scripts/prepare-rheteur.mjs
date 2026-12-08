// Prépare le « Bust of a rhetorician » (Geoffrey Marchal, CC BY-NC-SA 4.0, https://skfb.ly/6rxZ8) à
// partir de l'archive glTF téléchargée à la main sur Sketchfab :
//   npm run assets:rheteur -- <chemin de l'archive .zip>
// Écrit public/assets/models/rheteur/rheteur.glb (un seul fichier) et la licence à côté. Relancer le
// script réécrit les mêmes fichiers. Le fichier produit est une version modifiée : il reste sous
// CC BY-NC-SA 4.0 (pas d'usage commercial, même licence pour toute redistribution).
//
// Géométrie gardée telle quelle (≈ 577 k triangles). Textures 8192² réduites à 4096² (en 8k, ≈ 1 Go
// de mémoire vidéo par canevas) :
// - couleur : JPEG qualité 95 (≈ 2,4 Mo) ;
// - rugosité et spéculaire regroupées dans une seule texture WebP sans perte (≈ 5 Mo) : RVB =
//   rugosité (canal G lu par three.js ; R inutilisé, B = métal multiplié par metallicFactor = 0), A =
//   intensité spéculaire (seul canal lu par KHR_materials_specular). Les deux cartes d'origine n'ont
//   qu'un canal utile chacune (R et B de metallicRoughness valent 255 partout, le gris du spéculaire
//   aussi) : une texture de moins à télécharger et en mémoire vidéo, aucune valeur modifiée hors
//   réduction. WebP est décodé par le navigateur (EXT_texture_webp), sans décodeur à charger.
import { EXTTextureWebP } from '@gltf-transform/extensions';
import sharp from 'sharp';
import { megaoctets, prepareSketchfab } from './sketchfab.mjs';

const SIZE = 4096;
const JPEG_QUALITY = 95;

/** Image 8192² réduite à SIZE² (sharp refuse par défaut les images de plus de 268 Mpx : 8192² passe). */
const reduced = (image) => sharp(image, { limitInputPixels: false }).resize(SIZE, SIZE, { kernel: 'lanczos3' });

await prepareSketchfab({
  id: 'rheteur',
  usage:
    'Usage : npm run assets:rheteur -- <archive.zip>\n' +
    'Archive : modèle « Bust of a rhetorician » de Geoffrey Marchal (https://skfb.ly/6rxZ8),\n' +
    'téléchargé sur Sketchfab au format glTF.',
  // le tampon de géométrie s'appelle bien « ene.bin » dans l'export Sketchfab de ce modèle
  expected: ['scene.gltf', 'ene.bin', 'license.txt'],
  async transform(doc) {
    const root = doc.getRoot();
    const [material, ...others] = root.listMaterials();
    const color = material?.getBaseColorTexture();
    const mr = material?.getMetallicRoughnessTexture();
    const specular = material?.getExtension('KHR_materials_specular');
    const spec = specular?.getSpecularTexture();
    if (others.length || !color || !mr || !spec || specular.getSpecularColorTexture()) {
      throw new Error(
        'Archive inattendue : un seul matériau attendu, avec textures de couleur, ' +
          'metallicRoughness et spéculaire (KHR_materials_specular).',
      );
    }

    const jpeg = await reduced(color.getImage()).jpeg({ quality: JPEG_QUALITY, mozjpeg: true }).toBuffer();
    color.setImage(new Uint8Array(jpeg)).setMimeType('image/jpeg').setURI('baseColor.jpg');
    console.log(`  baseColor.jpg : ${SIZE}×${SIZE}, ${megaoctets(jpeg.length)}`);

    // RVB = rugosité (gris), A = spéculaire
    const roughness = await reduced(mr.getImage()).extractChannel(1).raw().toBuffer();
    const intensity = await reduced(spec.getImage()).extractChannel('alpha').raw().toBuffer();
    const packed = Buffer.alloc(SIZE * SIZE * 4);
    for (let i = 0; i < SIZE * SIZE; i++) {
      packed[4 * i] = packed[4 * i + 1] = packed[4 * i + 2] = roughness[i];
      packed[4 * i + 3] = intensity[i];
    }
    // exact : garder la rugosité des pixels transparents (spéculaire nul), que WebP jetterait sinon
    const webp = await sharp(packed, { raw: { width: SIZE, height: SIZE, channels: 4 } })
      .webp({ lossless: true, exact: true })
      .toBuffer();
    mr.setImage(new Uint8Array(webp)).setMimeType('image/webp').setURI('roughnessSpecular.webp');
    specular.setSpecularTexture(mr);
    spec.dispose();
    doc.createExtension(EXTTextureWebP).setRequired(true);
    console.log(`  roughnessSpecular.webp : ${SIZE}×${SIZE}, ${megaoctets(webp.length)} (rugosité + spéculaire, sans perte)`);
  },
});
