/* =====================================================================
   Catalogue de la scène 3D : sujets, décors et crédits des ressources.
   Données pures, sans three.js.
   ===================================================================== */
import type { StringKey } from '../i18n/types';
import type { DecorId, SubjectId } from '../state/store';

// minDist : distance de rendu la plus courte, en mètres (le sujet ne traverse pas l'appareil)
export const SUBJECTS: { id: SubjectId; labelKey: StringKey; minDist: number }[] = [
  { id: 'buste', labelKey: 'subject.buste', minDist: 0.5 },
  { id: 'tete', labelKey: 'subject.tete', minDist: 0.4 },
  { id: 'echiquier', labelKey: 'subject.echiquier', minDist: 0.5 },
  { id: 'washington', labelKey: 'subject.washington', minDist: 0.5 },
  { id: 'houdon', labelKey: 'subject.houdon', minDist: 0.4 },
  { id: 'portrait', labelKey: 'subject.portrait', minDist: 0.4 },
  { id: 'rheteur', labelKey: 'subject.rheteur', minDist: 0.5 },
];

// Au-delà, le sujet reste rendu à 40 m (fin de l'allée de lampadaires)
export const MAX_SUBJECT_DIST = 40;

/** Distance de rendu du sujet : bornée entre sa distance minimale et 40 m (∞ → 40 m, NaN → minimum). */
export function renderDistance(subject: SubjectId, subjectDist: number): number {
  const minDist = SUBJECTS.find((s) => s.id === subject)!.minDist;
  if (Number.isNaN(subjectDist)) return minDist;
  return Math.min(Math.max(subjectDist, minDist), MAX_SUBJECT_DIST);
}

interface DecorBase {
  ev: number; // éclairement de référence, EV à 100 ISO
  kelvin: number; // température de couleur de la lumière
  labelKey: StringKey;
}

/** Photo panoramique sur un dôme, avec l'allée de lampadaires. */
export interface PanoramaDecorDef extends DecorBase {
  kind: 'panorama';
  url: string;
  height: number; // hauteur de prise de vue du panorama, en mètres
  rotation: number; // orientation, en fractions de π
  lampLight: number; // intensité des lampadaires proches sur le sujet
}

/** Décor entièrement en 3D (un composant par décor, dossier decors/). */
export interface SceneDecorDef extends DecorBase {
  kind: 'scene';
}

export type Decor = PanoramaDecorDef | SceneDecorDef;

export const DECORS: Record<DecorId, Decor> = {
  place: {
    kind: 'panorama',
    url: 'assets/hdri/st_peters_square_night.hdr',
    height: 1.6,
    rotation: 0,
    lampLight: 30,
    ev: 4,
    kelvin: 3000,
    labelKey: 'decor.place',
  },
  jour: {
    kind: 'panorama',
    url: 'assets/hdri/piazza_san_marco.hdr',
    height: 1.6,
    rotation: 0.6,
    lampLight: 0,
    ev: 11,
    kelvin: 5200,
    labelKey: 'decor.jour',
  },
  galerie: { kind: 'scene', ev: 12, kelvin: 5200, labelKey: 'decor.galerie' },
  parc: { kind: 'scene', ev: 9, kelvin: 4000, labelKey: 'decor.parc' },
};

// Crédits des ressources ; la tête de Lee Perry-Smith (CC BY 3.0), le portrait de Jon Tojek
// (CC BY 4.0) et le buste de rhéteur de Geoffrey Marchal (CC BY-NC-SA 4.0) exigent une attribution,
// comme la moto de Milin Andrei (CC BY 4.0, onglet Vitesse) et le pilote publié par Idris.Abass :
// CC BY 4.0 sur Sketchfab, mais très probablement un avatar Ready Player Me, donc traité en
// CC BY-NC 4.0 (pas d'usage commercial) ; voir le README
// licenceUrl : texte de la licence, pour celles qui demandent un lien (CC BY)
// nameKey : fragment de prose traduisible placé avant `name` ; authorNoteKey : précision traduisible après `author`
export const CREDITS: {
  name: string;
  nameKey?: StringKey;
  author: string;
  authorNoteKey?: StringKey;
  licence: string;
  licenceUrl?: string;
  url: string;
  tab: 'programme' | 'nettete' | 'vitesse'; // onglet qui utilise la ressource : seul à la créditer
}[] = [
  {
    name: 'Marble Bust 01',
    author: 'Rico Cilliers (Poly Haven)',
    licence: 'CC0',
    url: 'https://polyhaven.com/a/marble_bust_01',
    tab: 'nettete',
  },
  {
    name: 'Infinite, 3D Head Scan',
    author: 'Lee Perry-Smith (triplegangers.com)',
    authorNoteKey: 'credits.viaThree',
    licence: 'CC BY 3.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/3.0/',
    url: 'https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/LeePerrySmith',
    tab: 'nettete',
  },
  {
    name: 'Chess Set',
    author: 'Riley Queen (Poly Haven)',
    licence: 'CC0',
    url: 'https://polyhaven.com/a/chess_set',
    tab: 'nettete',
  },
  {
    name: 'George Washington Bust (NPG.70.4)',
    author: 'Smithsonian Institution (National Portrait Gallery)',
    licence: 'CC0',
    url: 'https://sketchfab.com/3d-models/george-washington-bust-23630d35f855409e9c00c810b1416c71',
    tab: 'nettete',
  },
  {
    name: 'George Washington (NPG.78.1), Jean-Antoine Houdon',
    author: 'Smithsonian Institution (National Portrait Gallery)',
    licence: 'CC0',
    url: 'https://3d.si.edu/object/3d/george-washington:ff28cb3a-ad00-43b3-a928-fa61ab0a288f',
    tab: 'nettete',
  },
  {
    name: 'Photogrammetry Headscan - Jon Tojek - 2022',
    author: 'tojek_vfx (Jon Tojek)',
    // CC BY 4.0 : indiquer que le fichier diffusé est modifié
    authorNoteKey: 'credits.portraitModified',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    url: 'https://skfb.ly/owxt7',
    tab: 'nettete',
  },
  {
    name: 'Bust of a rhetorician',
    author: 'Geoffrey Marchal',
    // CC BY-NC-SA 4.0 : modification signalée, et la version modifiée reste sous la même licence
    authorNoteKey: 'credits.rheteurModified',
    licence: 'CC BY-NC-SA 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
    url: 'https://skfb.ly/6rxZ8',
    tab: 'nettete',
  },
  {
    name: 'Street Lamp 01',
    author: 'Josh Dean (Poly Haven)',
    licence: 'CC0',
    url: 'https://polyhaven.com/a/street_lamp_01',
    tab: 'nettete',
  },
  {
    name: 'St. Peters Square Night',
    author: 'Andreas Mischok (Poly Haven)',
    licence: 'CC0',
    url: 'https://polyhaven.com/a/st_peters_square_night',
    tab: 'nettete',
  },
  {
    name: 'Piazza San Marco',
    author: 'Greg Zaal (Poly Haven)',
    licence: 'CC0',
    url: 'https://polyhaven.com/a/piazza_san_marco',
    tab: 'nettete',
  },
  // Décors 3D : galerie et parc
  { name: 'Kloofendal 48d Partly Cloudy (Pure Sky)', author: 'Greg Zaal, Jarod Guest (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky', tab: 'nettete' },
  { name: 'Marble 01', author: 'Rob Tuytel (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/marble_01', tab: 'nettete' },
  { name: 'Concrete Pavement 02', author: 'Charlotte Baglioni (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/concrete_pavement_02', tab: 'nettete' },
  { name: 'White Plaster 02', author: 'Rob Tuytel (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/white_plaster_02', tab: 'nettete' },
  { name: 'Qwantani Sunset (Pure Sky)', author: 'Greg Zaal, Jarod Guest (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/qwantani_sunset_puresky', tab: 'nettete' },
  { name: 'Gravel Floor 02', author: 'Jenelle van Heerden, Dimitrios Savva (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/gravel_floor_02', tab: 'nettete' },
  { name: 'Forest Leaves 02', author: 'Rob Tuytel (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/forest_leaves_02', tab: 'nettete' },
  { name: 'Bark Brown 02', author: 'Rob Tuytel (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/bark_brown_02', tab: 'nettete' },
  { name: 'Painted Wooden Bench', author: 'Kirill Sannikov (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/painted_wooden_bench', tab: 'nettete' },
  { name: 'Jacaranda Tree', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/jacaranda_tree', tab: 'nettete' },
  { name: 'Island Tree 02', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/island_tree_02', tab: 'nettete' },
  { name: 'Tree Small 02', author: 'Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/tree_small_02', tab: 'nettete' },
  {
    name: '(src/data/gear.ts)',
    nameKey: 'credits.gearBase',
    author: 'Jack Herrington (jherr/depth-of-field)',
    licence: 'MIT',
    url: 'https://github.com/jherr/depth-of-field',
    tab: 'nettete',
  },
  // Onglet Programme (copie du « Pré au Tyrol ») : police des tirages et sons
  {
    name: 'Caveat',
    author: 'Impallari Type (Google Fonts)',
    licence: 'SIL OFL 1.1',
    licenceUrl: 'https://openfontlicense.org',
    url: 'https://fonts.google.com/specimen/Caveat',
    tab: 'programme',
  },
  {
    name: 'Camera shutter',
    author: 'MagiaZ (Pixabay)',
    licence: 'Pixabay',
    licenceUrl: 'https://pixabay.com/service/license-summary/',
    url: 'https://pixabay.com/sound-effects/camera-shutter-474252/',
    tab: 'programme',
  },
  {
    name: 'Red fox screeching',
    author: 'craig.cerinocraigsays (Freesound), via freesound_community (Pixabay)',
    authorNoteKey: 'credits.excerpt',
    licence: 'Pixabay',
    licenceUrl: 'https://pixabay.com/service/license-summary/',
    url: 'https://pixabay.com/sound-effects/red-fox-screeching-64051/',
    tab: 'programme',
  },
  // Onglet Vitesse : moto, pilote (modifiés : leurs licences demandent de le dire) et décor
  {
    name: 'Cafe Racer',
    author: 'Milin Andrei (milinam2002)',
    authorNoteKey: 'credits.motoModified',
    licence: 'CC BY 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
    url: 'https://sketchfab.com/3d-models/cafe-racer-c02dec85ac0541b8ab6dd56098706b50',
    tab: 'vitesse',
  },
  {
    name: 'Biker',
    author: 'Idris.Abass',
    authorNoteKey: 'credits.bikerModified',
    licence: 'CC BY-NC 4.0',
    licenceUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
    url: 'https://sketchfab.com/3d-models/biker-1594447c9f2d4b618dd59fd3272b6db6',
    tab: 'vitesse',
  },
  { name: 'Kloofendal 48d Partly Cloudy (Pure Sky)', author: 'Greg Zaal, Jarod Guest (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky', tab: 'vitesse' },
  { name: 'Jacaranda Tree', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/jacaranda_tree', tab: 'vitesse' },
  { name: 'Island Tree 02', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/island_tree_02', tab: 'vitesse' },
  { name: 'Tree Small 02', author: 'Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/tree_small_02', tab: 'vitesse' },
  { name: 'Fir Tree 01', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/fir_tree_01', tab: 'vitesse' },
  { name: 'Grass Medium 01', author: 'Rob Tuytel, Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/grass_medium_01', tab: 'vitesse' },
  { name: 'Grass Medium 02', author: 'Rico Cilliers (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/grass_medium_02', tab: 'vitesse' },
  { name: 'Asphalt 02', author: 'Rob Tuytel (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/asphalt_02', tab: 'vitesse' },
  { name: 'Leafy Grass', author: 'Charlotte Baglioni (Poly Haven)', licence: 'CC0', url: 'https://polyhaven.com/a/leafy_grass', tab: 'vitesse' },
];
