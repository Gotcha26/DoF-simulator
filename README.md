# DoF-simulator

Simulateurs photo : les programmes de l’appareil (P, A, S, M), la profondeur
de champ et le flou de bougé, pour comprendre ce que change un réglage, un
capteur, une focale, une ouverture ou un temps de pose. Les chiffres viennent
de formules optiques testées ; les images les montrent.

Interface en français ou en anglais, unités métriques ou impériales, thème
clair ou sombre (l’onglet Programme garde son propre thème
sombre).

## Ce que font les simulateurs

L’application a trois onglets : Programme, Netteté et Vitesse.

### Programme

Un appareil photo dans un pré au Tyrol : on jongle entre les programmes P, A,
S et M, on règle la focale, l’ouverture, la vitesse, l’ISO, la correction
d’exposition, la balance des blancs et les filtres ND, on choisit l’heure et
les nuages, puis on déclenche. Les tirages (bruit, flou de bougé, profondeur
de champ) s’alignent sur une planche et se revoient à la loupe.

Cet onglet est le simulateur « Pré au Tyrol », en HTML/CSS/JavaScript sans
compilation, affiché dans une iframe : ses styles, son thème sombre et son
raccourci Espace restent isolés du reste de l’application. Il suit la langue et les unités
choisies dans l’en-tête, sans recharger ni perdre ses tirages. Né dans le dépôt
[Gotcha26/photography-club](https://github.com/Gotcha26/photography-club), il
vit désormais ici : ses sources de référence sont dans `public/tyrol/`. Son
propre README (`public/tyrol/README.md`) détaille ce qu’il simule.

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
  profondeur de champ, limite lointaine, hyperfocale ; pour B, en plus,
  l’écart avec A (voir « Exposition ») ; badge « Diffraction » quand l’ouverture
  commence à adoucir l’image sur ce capteur.
- **Schéma de profil** (SVG, échelle logarithmique) : la zone nette de A et de
  B selon la distance, avec l’hyperfocale ; on y déplace la mise au point.
  Dans « Même cadrage, B recule », le sujet reste en place et c’est
  l’appareil B qui recule (ou avance) sur le schéma ; les limites et
  l’hyperfocale de B se lisent sur les graduations d’A, recul déduit.
- **Scène 3D en temps réel** pour A et pour B : un sujet (buste en marbre,
  tête scannée, échiquier) sur son piédestal, dans l’un de quatre décors. Deux
  sont une photo panoramique avec une allée de lampadaires en 3D (place pavée
  de nuit, grande place au petit matin) ; deux sont entièrement en 3D (galerie
  de sculptures de jour, parc en automne au couchant) : colonnes, arbres, bancs
  et lampadaires s’y suivent par paires tous les 4 m, de 2 à 74 m derrière le
  sujet, et servent de repères de distance. Le flou d’arrière-plan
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
sont au-dessus, la barre des modes, les préréglages et la comparaison en dessous. Sous
800 px de large, une seule scène est affichée, avec une bascule A/B.

#### Exposition

L’onglet montre la profondeur de champ ; l’exposition n’y est qu’un repère
secondaire, sans aucun réglage.

- **A est exposé automatiquement** d’après la lumière du décor : 1/125 s et
  ISO automatique (100 à 25 600) ; quand l’ISO bute, le temps de pose prend
  le relais.
- **B garde le temps de pose et l’ISO d’A.** La carte « Écart avec A » et le
  viseur de B donnent alors, en IL, la lumière que B reçoit en plus ou en
  moins qu’A, du seul fait de son ouverture **réelle** (jamais l’ouverture
  équivalente : elle vaut pour la profondeur de champ, pas pour l’exposition).
- **Les deux images ont la même luminosité**, celle d’A : l’œil juge le flou,
  pas l’exposition.
- La balance des blancs est automatique : la température de couleur du décor
  teinte légèrement l’image.
- Il n’y a ni grain d’ISO ni flou de bougé (le flou de bougé est l’objet de
  l’onglet Vitesse).

#### Viseur

Le bouton **Viseur** (au-dessus de la scène) superpose à chaque image un cadre
d’appareil. Le repère central est **vert** quand le sujet est dans la zone
nette de la colonne, **rouge** sinon (le texte « net » ou « flou » est
aussi lu aux lecteurs d’écran). La barre du bas indique la focale réelle,
l’ouverture réelle, le temps de pose, l’ISO et l’écart d’exposition (pour B,
la lumière reçue en plus ou en moins qu’A).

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

Le viseur est une scène 3D : trois routes de campagne, une moto et son pilote
sur chacune. Le flou n’est pas un effet ajouté : chaque moto est rendue
jusqu’à 160 fois, là où elle se trouve à chaque instant de la pose, et la photo
est la moyenne de ces images (les roues tournent, une pose longue efface la
moto). La mise au point est ignorée : seul le mouvement floute. La scène
(≈ 13 Mo) n’est chargée qu’à l’ouverture de l’onglet ; pendant ce temps, et
sur un ordinateur sans 3D (WebGL2), un dessin simplifié la remplace, avec les
mêmes positions et le même flou.

## Lancer le projet

Prérequis : Node.js récent (développé avec Node 24 et npm 11).

```sh
npm install
npm run dev      # serveur de développement sur http://127.0.0.1:8911
```

Les ressources 3D (modèles, textures, panoramas et licences de leurs auteurs,
≈ 160 Mo, portrait compris) sont **versionnées dans le dépôt**, qui en est la
seule source de vérité : un clone suffit. Git ne touche pas à leurs octets
(`.gitattributes`). Les commandes ci-dessous ne servent qu’à les reconstruire
ou à les mettre à jour, avant de committer le résultat.

### Mettre à jour les ressources 3D

`npm run assets` télécharge les modèles et panoramas publics (Poly Haven,
three.js, Smithsonian, ≈ 107 Mo) dans `public/assets/` ; il ne retélécharge pas
les fichiers déjà présents. Il convertit aussi en WebP les textures des décors
3D de l’onglet Netteté et dessine leurs rameaux (`public/assets/decors/`,
≈ 17 Mo). Le poids de chacun de ces décors (galerie ≈ 11 Mo, parc ≈ 13 Mo,
ressources partagées comprises) est limité à 15 Mo par un test.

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

La moto et le pilote de l’onglet Vitesse se préparent aussi à part, à partir
des archives glTF des modèles
[Cafe Racer](https://sketchfab.com/3d-models/cafe-racer-c02dec85ac0541b8ab6dd56098706b50)
et [Biker](https://sketchfab.com/3d-models/biker-1594447c9f2d4b618dd59fd3272b6db6) :

```sh
npm run assets:moto -- <cafe_racer.zip> <biker.zip>
```

Le script sépare les roues du châssis, assied le pilote (modèle articulé,
debout à l’origine) mains au guidon et pieds aux repose-pieds, et écrit
`public/assets/models/moto/moto.glb` (≈ 8 Mo), avec les deux licences.

Le décor de cet onglet (`public/assets/vitesse/`, ≈ 5 Mo) n’a pas de commande
de reconstruction : arbres et herbe sont des images détourées, pré-rendues une
fois pour toutes à partir de modèles Poly Haven sous le ciel de la scène.
Trois de ces arbres servent aussi de lointains aux décors 3D de l’onglet Netteté.

### Autres commandes

```sh
npm test            # tests (Vitest + jsdom)
npm run typecheck   # vérification TypeScript
npm run build       # version de production dans dist/
npx vite preview    # sert dist/ en local
```

La version construite utilise des chemins relatifs (`base: './'`) : le dossier
`dist/` peut être servi depuis n’importe quel sous-dossier.

## Publication

Les simulateurs sont publiés sur GitHub Pages :
**https://gotcha26.github.io/DoF-simulator/**

À chaque poussée sur `main`, l’action « Publication »
(`.github/workflows/deploy.yml`) contrôle les types, lance les tests,
construit l’application et la publie ; un échec bloque la publication. Elle
peut aussi être relancée à la main, sur la branche `main`, depuis l’onglet
Actions du dépôt.

Les fiches du club y renvoient par un simple lien, ouvert dans un nouvel
onglet, vers l’onglet voulu :

- Programme : https://gotcha26.github.io/DoF-simulator/#programme
- Netteté : https://gotcha26.github.io/DoF-simulator/#nettete
- Vitesse : https://gotcha26.github.io/DoF-simulator/#vitesse

Trois pages autonomes du cours (HTML/CSS/JavaScript sans compilation, hors de
l’application) sont publiées telles quelles depuis `public/annexes/` :

- Animation du verre d’eau : https://gotcha26.github.io/DoF-simulator/annexes/animation-verre-d-eau.html
- Simulateur d’ouverture : https://gotcha26.github.io/DoF-simulator/annexes/simulateur-diaphragme.html
- Tableau d’exposition : https://gotcha26.github.io/DoF-simulator/annexes/tableau-exposition.html

Le site demande une connexion (pas d’usage hors ligne). GitHub Pages fixe une
limite indicative de 100 Go de trafic par mois : une visite de l’onglet
Netteté charge environ 15 à 55 Mo selon le sujet et le décor, davantage si
l’on en essaie plusieurs.

## Intégration dans une page (iframe)

L’onglet affiché est porté par le hash de l’URL : `#programme`, `#nettete` ou
`#vitesse`. Un hash inconnu ou absent ouvre l’onglet Programme. Changer le hash
de l’iframe change d’onglet sans recharger la page.

> **Changement :** sans hash, l’application s’ouvrait auparavant sur l’onglet
> Netteté, elle s’ouvre désormais sur Programme. Une page qui l’intégrait sans
> hash doit ajouter `#nettete` à l’adresse pour retrouver l’ancien affichage.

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

## Mode vidéoprojecteur

Le bouton **Vidéoprojecteur** de l’en-tête limite la page à 1 280 px de large,
en colonne centrée, avec la disposition d’une fenêtre de cette largeur : c’est
ce que montre un vidéoprojecteur FHD réglé à 150 % (1 920 px physiques
÷ 1,5). Sur un écran 4K, il permet de préparer une présentation en voyant
ce que verra la salle. Désactivé par défaut ; le choix est mémorisé dans
`localStorage` (clé `dof-projecteur`).

Les dispositions (étroite, bureau, large) se décident sur la largeur de la page
et non sur celle de la fenêtre (requêtes de conteneur) ; leurs seuils sont dans
`src/ui/shell/breakpoints.ts` et dans les feuilles de style de chaque onglet.

## Langues

L’interface est en **français** par défaut (le navigateur n’est pas sondé).
L’**anglais** est disponible dans le sélecteur de langue de l’en-tête ; le
choix est mémorisé. Tous les textes visibles, les phrases de lecture et le
formatage des nombres suivent la langue.

Ajouter une langue tient en deux fichiers, une ligne d’enregistrement et une table pour le simulateur Programme :

1. copier `src/i18n/en/strings.ts` vers `src/i18n/<code>/strings.ts` et
   traduire les valeurs (les clés ne changent pas) ;
2. copier `src/i18n/en/sentences.ts` vers `src/i18n/<code>/sentences.ts` et
   traduire les phrases de lecture ;
3. déclarer la langue dans `LOCALES` (`src/i18n/index.tsx`) avec son code, son
   nom, son étiquette de locale (par exemple `de-DE`), ses textes et ses
   phrases ;
4. ajouter sa table au simulateur Programme, dans `public/tyrol/js/i18n.js`
   (chaque appel `add(fr, en)` y reçoit la langue en plus, et la langue
   rejoint `LANGS`).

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
  50 cm selon le sujet) ni plus loin que 40 m.
- Les ressources 3D (modèles et panoramas), versionnées dans le dépôt, pèsent
  environ 160 Mo : chaque visiteur ne télécharge que les sujets et les
  décors affichés (≈ 15 à 55 Mo pour un sujet et un décor de l’onglet
  Netteté).

## Structure du projet

```
src/core/     formules pures (optique, netteté, vitesse, capteurs, préréglages, exposition,
              cas d’usage), sans DOM ni React
src/data/     base de boîtiers et d’objectifs (gear.ts, de jherr/depth-of-field)
src/render/   scène three.js (React Three Fiber), effet de flou de profondeur de champ,
              décors de l’onglet Netteté (decors/ : un fichier par décor, repères dans layout.ts),
              scène de l’onglet Vitesse (speed-scene.ts, three.js seul),
              paramètres de rendu (params.ts : exposition et teinte), catalogue des décors et crédits
src/state/    état de l’écran Netteté (reducer)
src/ui/       composants React : coque, Programme (iframe), Netteté (dont le viseur),
              schéma de profil, Vitesse
public/tyrol/ simulateur « Pré au Tyrol » (onglet Programme)
public/annexes/ pages autonomes du cours du club (verre d’eau, ouverture, tableau d’exposition)
src/i18n/     langues (fr/ et en/ : textes et phrases de lecture), formatage des nombres et des unités
scripts/      téléchargement des ressources 3D, préparation du portrait scanné, du
              buste de rhéteur et de la moto (outils communs dans sketchfab.mjs)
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
  Galerie de sculptures et parc en automne :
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

## Hors périmètre

Ce que le simulateur ne fait pas encore :

- d’autres langues que le français et l’anglais (voir « Langues » pour en
  ajouter une) ;
- le placement et l’ergonomie du viseur, à décider à l’usage, sur la version
  réelle.
