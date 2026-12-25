[← Retour au LISEZMOI](../LISEZMOI.md)

# Développement et publication

## Lancer le projet

Prérequis : Node.js récent (développé avec Node 24 et npm 11).

```sh
npm install
npm run dev      # serveur de développement sur http://127.0.0.1:8911
```

Les ressources 3D (modèles, textures, ciels et licences de leurs auteurs,
≈ 109 Mo, portrait compris) sont **versionnées dans le dépôt**, qui en est la
seule source de vérité : un clone suffit. Git ne touche pas à leurs octets
(`.gitattributes`). Les commandes ci-dessous ne servent qu’à les reconstruire
ou à les mettre à jour, avant de committer le résultat.

### Mettre à jour les ressources 3D

`npm run assets` télécharge les modèles et ciels publics (Poly Haven,
three.js, Smithsonian, ≈ 56 Mo) dans `public/assets/` ; il ne retélécharge pas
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
[Crédits et licences](credits.md)).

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
Netteté charge environ 13 à 40 Mo selon le sujet et le décor, davantage si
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

Seuls le français et l’anglais sont fournis à ce jour.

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
