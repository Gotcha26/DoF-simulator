# DoF-simulator

Simulateur de profondeur de champ et de flou de bougé, pour comprendre ce que
change un capteur, une focale, une ouverture ou un temps de pose. Les chiffres
viennent de formules optiques testées ; l’image 3D les montre.

Interface en français, unités métriques ou impériales, thème clair ou sombre.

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

  Un bouton intervertit A et B.
- **Cartes de chiffres** pour chaque colonne : limite proche, limite
  lointaine, profondeur de champ, hyperfocale ; badge « Diffraction » quand
  l’ouverture commence à adoucir l’image sur ce capteur.
- **Schéma de profil** (SVG, échelle logarithmique) : la zone nette de A et de
  B selon la distance, avec l’hyperfocale ; on y déplace la mise au point.
- **Scène 3D en temps réel** pour A et pour B : un sujet (buste en marbre,
  tête scannée, échiquier) dans une allée de lampadaires, sur deux décors
  (place pavée de nuit, grande place au petit matin). Le flou d’arrière-plan
  est **physique** : le rayon de flou de chaque pixel est calculé à partir de
  la formule du cercle de confusion, pas d’un réglage artistique. Un clic dans
  l’image fait la mise au point à cet endroit ; à la souris, une loupe × 3
  suit le pointeur.
- **Phrases de lecture** sous chaque scène et une phrase de comparaison A/B
  (par exemple : « À cadrage égal, A et B ont la même profondeur de
  champ… »).
- **Préréglages rapides**, appliqués à A : smartphone, APS-C 35 mm f/1,8,
  plein format 50 mm f/1,8, portrait 85 mm f/1,8, paysage 24 mm f/8 à
  l’hyperfocale, téléobjectif 200 mm f/2,8.

Sous 800 px de large, une seule scène est affichée, avec une bascule A/B.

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
npm run assets   # télécharge les modèles 3D et les panoramas (≈ 60 Mo) dans public/assets/
npm run dev      # serveur de développement sur http://127.0.0.1:8911
```

`npm run assets` ne retélécharge pas les fichiers déjà présents. Le dossier
`public/assets/` n’est pas versionné.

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
unités (clé `dof-units`) ; sans choix enregistré, le thème suit la préférence
du système.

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
- Le premier chargement de la scène télécharge environ 60 Mo de modèles et
  de panoramas.

## Structure du projet

```
src/core/     formules pures (optique, netteté, vitesse, capteurs, préréglages), sans DOM ni React
src/data/     base de boîtiers et d’objectifs (gear.ts, de jherr/depth-of-field)
src/render/   scène three.js (React Three Fiber) et effet de flou de profondeur de champ
src/state/    état de l’écran Netteté (reducer)
src/ui/       composants React : coque, Netteté, schéma de profil, Vitesse
src/i18n/     textes, phrases de lecture et formatage des nombres et des unités
scripts/      téléchargement des ressources 3D
```

Les formules optiques reprennent celles du simulateur précédent de l’auteur,
sans réécriture ; des cas de référence figés (`src/core/optics.cases.ts`)
vérifient qu’elles donnent les mêmes résultats.

## Crédits et licences

Code du simulateur : licence MIT, voir [LICENSE](LICENSE).

- **Base de boîtiers et d’objectifs** (`src/data/gear.ts`) : issue de
  [jherr/depth-of-field](https://github.com/jherr/depth-of-field),
  © Jack Herrington, licence MIT (avis reproduit dans [LICENSE](LICENSE)).
- **Infinite, 3D Head Scan**, Lee Perry-Smith
  ([triplegangers.com](https://triplegangers.com)), via le
  [dépôt three.js](https://github.com/mrdoob/three.js/tree/r187/examples/models/gltf/LeePerrySmith) :
  licence [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/),
  attribution obligatoire.
- Modèles et panoramas [Poly Haven](https://polyhaven.com), licence CC0 :
  [Marble Bust 01](https://polyhaven.com/a/marble_bust_01) (Rico Cilliers),
  [Chess Set](https://polyhaven.com/a/chess_set) (Riley Queen),
  [Street Lamp 01](https://polyhaven.com/a/street_lamp_01) (Josh Dean),
  [St. Peters Square Night](https://polyhaven.com/a/st_peters_square_night) (Andreas Mischok),
  [Piazza San Marco](https://polyhaven.com/a/piazza_san_marco) (Greg Zaal).

Ces crédits sont aussi affichés en bas de l’application.

## Étape 2

Prévu pour la suite : viseur, éclairage, exposition, vidéo, filtres, et
d’autres langues que le français.
