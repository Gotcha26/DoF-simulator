[← Retour au LISEZMOI](../LISEZMOI.md)

# Crédits et licences

Code du simulateur : licence MIT, voir [LICENSE](../LICENSE).

- **Base de boîtiers et d’objectifs** (`src/data/gear.ts`) : issue de
  [jherr/depth-of-field](https://github.com/jherr/depth-of-field),
  © Jack Herrington, licence MIT (avis reproduit dans [LICENSE](../LICENSE)).
- **Calculs d’exposition** (`src/core/exposure.ts`) : portés de
  `lighting.ts` de [jherr/depth-of-field](https://github.com/jherr/depth-of-field),
  © Jack Herrington, licence MIT (même avis, reproduit dans [LICENSE](../LICENSE)).
- **Infinite, 3D Head Scan**, Lee Perry-Smith
  ([triplegangers.com](https://triplegangers.com)), via le
  [dépôt three.js](https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/LeePerrySmith) :
  licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/),
  attribution obligatoire.
- [George Washington Bust (NPG.70.4)](https://sketchfab.com/3d-models/george-washington-bust-23630d35f855409e9c00c810b1416c71),
  Smithsonian Institution (National Portrait Gallery) : licence CC0, fichier
  servi tel quel (socle d’origine et textures compris). Washington représenté
  en empereur romain : copie en marbre vers 1819, attribuée à Massimiliano
  Ravenna, d’après l’original de Giuseppe Ceracchi (1792). Sujet « Buste à
  l’antique (Ceracchi) ».
- [George Washington (NPG.78.1), Jean-Antoine Houdon](https://3d.si.edu/object/3d/george-washington:ff28cb3a-ad00-43b3-a928-fa61ab0a288f),
  plâtre vers 1786, Smithsonian Institution (National Portrait Gallery) :
  licence CC0, fichier servi tel quel (piédouche d’origine et textures
  compris). Sujet « Buste de Washington (Houdon) ».
- "Photogrammetry Headscan - Jon Tojek - 2022" (https://skfb.ly/owxt7) by
  tojek_vfx is licensed under Creative Commons Attribution
  (http://creativecommons.org/licenses/by/4.0/). Licence
  [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), attribution
  obligatoire ; textures converties de PNG en JPEG par
  `scripts/prepare-portrait.mjs`.
- "Bust of a rhetorician" (https://skfb.ly/6rxZ8) by Geoffrey Marchal is
  licensed under CC Attribution-NonCommercial-ShareAlike
  (http://creativecommons.org/licenses/by-nc-sa/4.0/). Licence
  [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) :
  attribution obligatoire, **pas d’usage commercial**, et toute version
  modifiée doit être diffusée sous la même licence. Le fichier préparé par
  `scripts/prepare-rheteur.mjs` est une version modifiée (textures réduites de
  8192 à 4096 px, rugosité et spéculaire regroupées) : il reste sous
  CC BY-NC-SA 4.0. Buste en marbre d’un rhéteur, Smyrne, vers 200-235,
  musée du Cinquantenaire (Bruxelles). Sujet « Buste de rhéteur ».
- Modèles, textures et ciels [Poly Haven](https://polyhaven.com), licence CC0 :
  [Marble Bust 01](https://polyhaven.com/a/marble_bust_01) (Rico Cilliers),
  [Chess Set](https://polyhaven.com/a/chess_set) (Riley Queen),
  [Street Lamp 01](https://polyhaven.com/a/street_lamp_01) (Josh Dean),
  et, pour les décors :
  [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) (Greg Zaal, Jarod Guest),
  [Qwantani Sunset (Pure Sky)](https://polyhaven.com/a/qwantani_sunset_puresky) (Greg Zaal, Jarod Guest),
  [Marble 01](https://polyhaven.com/a/marble_01) (Rob Tuytel),
  [Concrete Pavement 02](https://polyhaven.com/a/concrete_pavement_02) (Charlotte Baglioni),
  [White Plaster 02](https://polyhaven.com/a/white_plaster_02) (Rob Tuytel),
  [Gravel Floor 02](https://polyhaven.com/a/gravel_floor_02) (Jenelle van Heerden, Dimitrios Savva),
  [Forest Leaves 02](https://polyhaven.com/a/forest_leaves_02) (Rob Tuytel),
  [Bark Brown 02](https://polyhaven.com/a/bark_brown_02) (Rob Tuytel),
  [Painted Wooden Bench](https://polyhaven.com/a/painted_wooden_bench) (Kirill Sannikov),
  et trois arbres de l’onglet Vitesse, cités ci-dessous (Jacaranda Tree, Island
  Tree 02, Tree Small 02).
- **Onglet Vitesse** : This work is based on "Cafe Racer"
  (https://sketchfab.com/3d-models/cafe-racer-c02dec85ac0541b8ab6dd56098706b50)
  by Milin Andrei (https://sketchfab.com/milinam2002) licensed under CC-BY-4.0
  (http://creativecommons.org/licenses/by/4.0/) ; attribution obligatoire.
  Pilote : "Biker"
  (https://sketchfab.com/3d-models/biker-1594447c9f2d4b618dd59fd3272b6db6)
  by Idris.Abass (https://sketchfab.com/Idris.Abass), **à traiter comme
  [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/) : pas
  d’usage commercial**. Il est publié en CC BY 4.0 sur Sketchfab, mais ses
  pièces portent les noms propres aux avatars Ready Player Me (`Wolf3D_*`), que
  leur [documentation](http://web.archive.org/web/20240912032757/https://docs.readyplayer.me/ready-player-me/support/terms-of-use)
  plaçait sous CC BY-NC 4.0 ; leurs
  [conditions générales](http://web.archive.org/web/20240912220120/https://readyplayer.me/terms)
  étaient plus strictes encore (usage personnel et non commercial). À remplacer
  si le site devenait commercial. Moto et pilote modifiés par `scripts/prepare-moto.mjs` : roues séparées, pilote
  mis en selle et ganté, textures converties en JPEG. Décor
  [Poly Haven](https://polyhaven.com), licence CC0 :
  [Kloofendal 48d Partly Cloudy (Pure Sky)](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) (Greg Zaal, Jarod Guest),
  [Jacaranda Tree](https://polyhaven.com/a/jacaranda_tree) (Rob Tuytel, Rico Cilliers),
  [Island Tree 02](https://polyhaven.com/a/island_tree_02) (Rob Tuytel, Rico Cilliers),
  [Tree Small 02](https://polyhaven.com/a/tree_small_02) (Rico Cilliers),
  [Fir Tree 01](https://polyhaven.com/a/fir_tree_01) (Rob Tuytel, Rico Cilliers),
  [Grass Medium 01](https://polyhaven.com/a/grass_medium_01) (Rob Tuytel, Rico Cilliers),
  [Grass Medium 02](https://polyhaven.com/a/grass_medium_02) (Rico Cilliers),
  [Asphalt 02](https://polyhaven.com/a/asphalt_02) (Rob Tuytel),
  [Leafy Grass](https://polyhaven.com/a/leafy_grass) (Charlotte Baglioni).
- **Onglet Programme** (`public/tyrol/`) : police
  [Caveat](https://fonts.google.com/specimen/Caveat) (Impallari Type), licence
  [SIL OFL 1.1](https://openfontlicense.org) ; sons sous
  [licence Pixabay](https://pixabay.com/service/license-summary/) (mention non
  obligatoire) : [Camera shutter](https://pixabay.com/sound-effects/camera-shutter-474252/)
  (MagiaZ), et un extrait de [Red fox screeching](https://pixabay.com/sound-effects/red-fox-screeching-64051/)
  (craig.cerinocraigsays sur Freesound, via freesound_community).

Ces crédits sont aussi affichés en bas de l’application.
