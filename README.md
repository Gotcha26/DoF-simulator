# DoF-simulator

Simulateur de profondeur de champ et de flou de bougé, pour comprendre ce que
change un capteur, une focale, une ouverture ou un temps de pose. Les chiffres
viennent de formules optiques testées ; l’image 3D les montre.

Interface en français ou en anglais, unités métriques ou impériales, thème
clair ou sombre.

## Ce que fait le simulateur

L’application a deux onglets.

### Netteté

Deux colonnes, **A** et **B**, comparées côte à côte.

- **Matériel** : pour chaque colonne, une marque, un boîtier et un objectif
  tirés d’une base d’environ cinquante boîtiers (Panasonic, Sony, Canon,
  Nikon, DJI, Insta360), ou un capteur choisi directement (du 1/2″ au moyen
  format 44 × 33), ou un capteur personnalisé saisi en millimètres.
- **Réglages** : focale et ouverture sur des curseurs gradués (crans au tiers
  de diaphragme), distance de mise au point commune, bouton « Régler sur
  l’hyperfocale ». Sans objectif, la focale se règle en équivalent 24 × 36.
- **Quatre façons de régler B** par rapport à A :
  - *Équivalent à A* : même cadrage et même profondeur de champ (focale et
    ouverture équivalentes) ;
  - *Même focale réelle qu’A* : même focale et même ouverture, le cadrage
    change avec le capteur ;
  - *Même cadrage, B recule* : mêmes réglages qu’A, B recule (ou avance)
    pour retrouver le cadrage d’A ;
  - *Libre* : B se règle indépendamment.

  Un bouton intervertit A et B. Au chargement : mise au point à 1 m, A plein
  format 24 × 36 à 50 mm f/2,8, B Micro 4/3, mode « Même cadrage, B recule ».
- **Cartes de chiffres** pour chaque colonne, dans cet ordre : limite proche,
  profondeur de champ, limite lointaine, hyperfocale, écart d’exposition ;
  badge « Diffraction » quand l’ouverture commence à adoucir l’image sur ce
  capteur.
- **Schéma de profil** (SVG, échelle logarithmique) : la zone nette de A et de
  B selon la distance, avec l’hyperfocale ; on y déplace la mise au point.
  Dans « Même cadrage, B recule », le sujet reste en place et c’est
  l’appareil B qui recule (ou avance) sur le schéma ; les limites et
  l’hyperfocale de B se lisent sur les graduations d’A, recul déduit.
- **Scène 3D en temps réel** pour A et pour B : un sujet (buste en marbre,
  tête scannée, échiquier) dans une allée de lampadaires, sur deux décors
  (place pavée de nuit, grande place au petit matin). Le flou d’arrière-plan
  est **physique** : le rayon de flou de chaque pixel est calculé à partir de
  la formule du cercle de confusion, pas d’un réglage artistique. Un clic dans
  l’image fait la mise au point à cet endroit ; à la souris, une loupe × 3
  suit le pointeur : un second rendu × 3 avec le flou exact, et non un simple
  agrandissement des pixels de l’image.
- **Phrases de lecture** sous chaque scène et une phrase de comparaison A/B
  (par exemple : « À cadrage égal, A et B ont la même profondeur de
  champ… »).
- **Préréglages rapides**, appliqués à A : smartphone, APS-C 35 mm f/1,8,
  plein format 50 mm f/1,8, portrait 85 mm f/1,8, paysage 24 mm f/8 à
  l’hyperfocale, téléobjectif 200 mm f/2,8.

À partir de 1 400 px de large, A et B occupent deux colonnes distinctes (scène, cartes,
réglages), chacune soulignée de sa couleur ; le schéma, la distance et les outils de scène
sont au-dessus, la barre des modes, les préréglages, la comparaison et les panneaux de
réalisme en dessous. Sous 800 px de large, une seule scène est affichée, avec une bascule A/B.

#### Réalisme : éclairage, exposition, filtres

Sous la page, trois panneaux repliables (fermés par défaut, donc une seule
ligne de titres de plus) règlent ce que « voit » l’appareil. Ils changent
l’image des deux scènes, pas les chiffres de netteté.

- **Éclairage** : luminosité de la scène (en IL, indice de lumination) et
  température de couleur (en K). Par défaut, ce sont les valeurs du décor
  choisi ; un bouton y revient. Changer de décor remet aussi ces valeurs à
  celles du décor.
- **Exposition** : mode photo ou vidéo (systèmes de cadence et cadences en
  vidéo, règle des 180 ° et avertissement de scintillement), temps de pose,
  sensibilité ISO et balance des blancs (auto, lumière du jour, nuageux,
  tungstène ou température manuelle). Temps de pose et ISO sont communs aux
  deux colonnes.
- **Filtres** : densité neutre (ND fixe ou variable), polarisant (−1,5 IL) et
  UV (sans effet). En vidéo, quand l’image reste surexposée même à l’ISO
  minimal, un ND est conseillé.

Convention : **l’exposition correcte est l’image de l’étape 1.** Quand une
colonne est correctement exposée, son image est celle qu’on voyait sans ces
réglages ; seul l’écart par rapport à l’exposition correcte la rend plus
sombre ou plus claire.

- **A est exposée automatiquement par défaut** : temps de pose et ISO sont
  sur « Auto » et suivent l’ouverture réelle de A. Le bouton « Exposer
  correctement » remet temps de pose et ISO en auto.
- **B montre son écart** par rapport à sa propre ouverture **réelle**, jamais
  l’ouverture équivalente : à temps de pose et ISO communs, une ouverture
  réelle plus petite donne une image plus sombre. L’écart (en IL, avec la
  mention « sous-exposé » ou « surexposé ») est affiché sur la carte de
  chaque colonne.
- Le rendu limite l’écart à ±5 IL ; au-delà, l’image ne s’assombrit ni ne
  s’éclaircit plus, mais l’écart affiché reste exact.
- La température de couleur de la scène, comparée à la balance des blancs,
  teinte l’image.
- Il n’y a ni grain d’ISO ni flou de bougé : le simulateur ne dessine pas ces
  effets (le flou de bougé est l’objet de l’onglet Vitesse).

#### Viseur

Le bouton **Viseur** (au-dessus de la scène) superpose à chaque image un cadre
d’appareil. Le repère central est **vert** quand le sujet est dans la zone
nette de la colonne, **rouge** sinon (le texte « net » ou « flou » est
aussi lu aux lecteurs d’écran). La barre du bas indique la focale réelle,
l’ouverture réelle, le temps de pose, l’ISO et l’écart d’exposition, plus la
cadence en vidéo.

Le bouton **Zone nette** (coupé par défaut) teinte légèrement en vert fluo,
dans chaque scène et dans la loupe, ce qui se trouve dans la zone nette de sa
colonne, et en trace les bords d’un liseré vert fluo, pixel par pixel, d’après
la distance de chaque point ; il ne change ni le flou ni l’exposition.

#### Cas d’usage

Chaque carte de chiffres peut porter une étiquette de cas d’usage (Portrait,
Paysage, Rue, Macro, Sport), déduite de la focale équivalente, de
l’ouverture et de la distance de mise au point. Elle est absente quand aucun
cas n’est net.

Le cercle de confusion vaut diagonale du capteur / 1 500 (tirage 20 × 30 cm vu
à 25 cm). L’ouverture équivalente vaut pour la profondeur de champ, pas pour
l’exposition.

### Vitesse

Un appareil plein format, mise au point à l’hyperfocale à f/8 ; trois motos
roulent à la même vitesse à 5 m, 15 m et 50 m. On règle la focale (24 à
400 mm), le temps de pose (1/4000 s à 1 s) et la vitesse des motos (10 à
130 km/h), puis on **déclenche** : le viseur montre la photo avec le flou de
filé de chaque moto. Une vue de dessus montre l’angle balayé pendant la pose,
et un tableau donne pour chaque moto le parcours, l’angle, le flou (en mm sur
le capteur et en % de la largeur d’image), le temps de traversée du champ et
un verdict (nette, légèrement filée, filée).

## Lancer le projet

Prérequis : Node.js récent (développé avec Node 24 et npm 11).

```sh
npm install
npm run assets   # télécharge les modèles 3D et les panoramas (≈ 89 Mo) dans public/assets/
npm run dev      # serveur de développement sur http://127.0.0.1:8911
```

`npm run assets` ne retélécharge pas les fichiers déjà présents. Le dossier
`public/assets/` n’est pas versionné.

Le sujet « Portrait scanné » se prépare à part, son modèle ne pouvant être
téléchargé que depuis un compte Sketchfab :

1. Sur la page du modèle
   [Photogrammetry Headscan - Jon Tojek - 2022](https://skfb.ly/owxt7),
   cliquer sur « Download 3D Model » et choisir le format **glTF** (archive
   `.zip` contenant `scene.gltf`, `scene.bin`, `textures/` et `license.txt`).
2. Lancer, sous Windows depuis PowerShell ou cmd (le script décompresse avec
   `tar`, qui lit les zip sous Windows et macOS ; celui de Git Bash ne les lit
   pas), ailleurs avec `tar` ou `unzip` installé :

   ```sh
   npm run assets:portrait -- <chemin de l’archive .zip>
   ```

Le script décompresse l’archive dans un dossier temporaire, convertit les
textures 4096 × 4096 en JPEG et écrit un seul fichier,
`public/assets/models/portrait/portrait.glb` (≈ 15 Mo), avec la licence à côté.
Il peut être relancé : il réécrit les mêmes fichiers. Sans cette étape, ce
sujet affiche « La scène n’a pas pu être chargée. » ; les autres ne sont pas
concernés.

Le sujet « Buste de rhéteur » se prépare de la même façon, à partir de
l’archive glTF du modèle
[Bust of a rhetorician](https://skfb.ly/6rxZ8) de Geoffrey Marchal (archive
`.zip` contenant `scene.gltf`, `ene.bin`, `textures/` et `license.txt`) :

```sh
npm run assets:rheteur -- <chemin de l’archive .zip>
```

Le script garde la géométrie telle quelle et réduit les textures de
8192 × 8192 à 4096 × 4096 (en 8k, environ 1 Go de mémoire vidéo par image
rendue) : la couleur en JPEG, la rugosité et l’intensité spéculaire
regroupées dans une seule texture WebP sans perte. Il écrit
`public/assets/models/rheteur/rheteur.glb` (≈ 25 Mo), avec la licence à
côté. Ce fichier modifié reste sous licence CC BY-NC-SA 4.0 (voir
« Crédits et licences »).

Autres commandes :

```sh
npm test            # tests (Vitest + jsdom)
npm run typecheck   # vérification TypeScript
npm run build       # version de production dans dist/
npx vite preview    # sert dist/ en local
```

La version construite utilise des chemins relatifs (`base: './'`) : le dossier
`dist/` peut être servi depuis n’importe quel sous-dossier.

## Intégration dans une page (iframe)

L’onglet affiché est porté par le hash de l’URL : `#nettete` ou `#vitesse`.
Un hash inconnu ou absent ouvre l’onglet Netteté. Changer le hash de l’iframe
change d’onglet sans recharger la page.

À chaque changement de taille du document, la page envoie sa hauteur à la
page parente :

```js
parent.postMessage({ apg: 'height', value: document.documentElement.scrollHeight }, '*');
```

Exemple côté page parente :

```html
<iframe id="dof" src="https://exemple.org/dof-simulator/#nettete" style="width: 100%; border: 0"></iframe>
<script>
  window.addEventListener('message', (e) => {
    if (e.data && e.data.apg === 'height') {
      document.getElementById('dof').style.height = e.data.value + 'px';
    }
  });
</script>
```

Le thème choisi est mémorisé dans `localStorage` (clé `dof-theme`), comme les
unités (clé `dof-units`) et la langue (clé `dof-locale`) ; sans choix
enregistré, le thème suit la préférence du système. Les réglages d’exposition
ne sont pas mémorisés.

## Langues

L’interface est en **français** par défaut (le navigateur n’est pas sondé).
L’**anglais** est disponible dans le sélecteur de langue de l’en-tête ; le
choix est mémorisé. Tous les textes visibles, les phrases de lecture et le
formatage des nombres suivent la langue.

Ajouter une langue tient en deux fichiers, plus une ligne d’enregistrement :

1. copier `src/i18n/en/strings.ts` vers `src/i18n/<code>/strings.ts` et
   traduire les valeurs (les clés ne changent pas) ;
2. copier `src/i18n/en/sentences.ts` vers `src/i18n/<code>/sentences.ts` et
   traduire les phrases de lecture ;
3. déclarer la langue dans `LOCALES` (`src/i18n/index.tsx`) avec son code, son
   nom, son étiquette de locale (par exemple `de-DE`), ses textes et ses
   phrases.

Le test de complétude `src/i18n/locales.test.ts` échoue si une langue
déclarée n’a pas exactement les mêmes clés que le français (il attend aussi
la liste exacte des langues : l’ajouter à ce test fait partie de la
démarche).

## Limites connues

- **WebGL 2 est requis pour la scène 3D.** Sans lui, un message remplace
  l’image ; les chiffres, les phrases et le schéma de profil restent exacts.
  C’est notamment le cas de Firefox quand l’accélération matérielle est
  bloquée.
- **Le flou d’arrière-plan est plafonné** à un rayon de 8 % de la hauteur
  d’image. Au-delà, les cartes de chiffres affichent le badge « Flou plafonné » : l’image
  montre moins de flou que la réalité, les chiffres restent exacts.
- Le sujet n’est jamais rendu plus près que sa distance minimale (40 à
  50 cm selon le sujet) ni plus loin que 40 m, la fin de l’allée de
  lampadaires.
- Les ressources 3D (modèles et panoramas) pèsent environ 129 Mo au total
  (89 Mo téléchargés par `npm run assets`, 15 Mo pour le portrait préparé,
  25 Mo pour le buste de rhéteur préparé).

## Structure du projet

```
src/core/     formules pures (optique, netteté, vitesse, capteurs, préréglages, exposition,
              cas d’usage), sans DOM ni React
src/data/     base de boîtiers et d’objectifs (gear.ts, de jherr/depth-of-field)
src/render/   scène three.js (React Three Fiber), effet de flou de profondeur de champ,
              paramètres de rendu (params.ts : exposition et teinte), catalogue des décors et crédits
src/state/    état de l’écran Netteté (reducer)
src/ui/       composants React : coque, Netteté (dont le viseur), panneaux de réalisme
              (realisme/), schéma de profil, Vitesse
src/i18n/     langues (fr/ et en/ : textes et phrases de lecture), formatage des nombres et des unités
scripts/      téléchargement des ressources 3D, préparation du portrait scanné et du
              buste de rhéteur (outils communs dans sketchfab.mjs)
```

Les formules optiques reprennent celles du simulateur précédent de l’auteur,
sans réécriture ; des cas de référence figés (`src/core/optics.cases.ts`)
vérifient qu’elles donnent les mêmes résultats.

## Crédits et licences

Code du simulateur : licence MIT, voir [LICENSE](LICENSE).

- **Base de boîtiers et d’objectifs** (`src/data/gear.ts`) : issue de
  [jherr/depth-of-field](https://github.com/jherr/depth-of-field),
  © Jack Herrington, licence MIT (avis reproduit dans [LICENSE](LICENSE)).
- **Calculs d’exposition** (`src/core/exposure.ts`) : portés de
  `lighting.ts` de [jherr/depth-of-field](https://github.com/jherr/depth-of-field),
  © Jack Herrington, licence MIT (même avis, reproduit dans [LICENSE](LICENSE)).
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
- Modèles et panoramas [Poly Haven](https://polyhaven.com), licence CC0 :
  [Marble Bust 01](https://polyhaven.com/a/marble_bust_01) (Rico Cilliers),
  [Chess Set](https://polyhaven.com/a/chess_set) (Riley Queen),
  [Street Lamp 01](https://polyhaven.com/a/street_lamp_01) (Josh Dean),
  [St. Peters Square Night](https://polyhaven.com/a/st_peters_square_night) (Andreas Mischok),
  [Piazza San Marco](https://polyhaven.com/a/piazza_san_marco) (Greg Zaal).

Ces crédits sont aussi affichés en bas de l’application.

## Hors périmètre

Ce que le simulateur ne fait pas encore :

- d’autres langues que le français et l’anglais (voir « Langues » pour en
  ajouter une) ;
- le placement et l’ergonomie des panneaux de réalisme et du viseur, à décider
  à l’usage, sur la version réelle.
