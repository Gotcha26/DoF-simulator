# Simulateur photo — un pré au Tyrol

Simulateur pédagogique des réglages de base : focale, ouverture, vitesse, ISO, correction d'exposition, balance des blancs, mise au point.
Pur HTML/CSS/JavaScript : il n'y a ni dépendance, ni compilation, ni PHP nécessaire.

## Lancer

- Double-cliquer sur `index.html`, ou
- le copier tel quel sur un serveur (EasyPHP, O2Switch) : le dossier entier `tyrol/` suffit.

Langue et unités : français et métrique par défaut ; `index.html?lang=en&units=imperial` l'ouvre en anglais, en pieds et en miles. Dans l'application, l'en-tête les transmet au simulateur (message `{ apg: 'locale', lang, units }`), qui se ré-affiche sans recharger, tirages compris.

La police manuscrite des polaroïds (Caveat, licence SIL OFL 1.1) est fournie dans `fonts/` (deux fichiers `.woff2`, sous-ensembles latin et latin étendu) : le simulateur n'appelle aucun serveur externe et fonctionne hors ligne. Une police cursive du système prend le relais si le fichier manque.

## Scène

| Plan | Sujet | Distance | Sert à montrer |
|------|-------|----------|----------------|
| 1er | Fillette blonde en dirndl, moulin à vent qui tourne (2,2 tr/s) | 5 m | vitesse (figer / filer), profondeur de champ |
| 2e | Tracteur rouge qui monte le pré, sapins, chalet | 85–100 m | focale (angle de champ), suivi AF |
| 1er (bis) | Renard roux, avec le préréglage Crépuscule (rejoué à chaque retour sur Crépuscule) : 4 s après le choix, il entre par la gauche derrière la fillette, s'assoit, crie 2 fois, traverse vers la droite, s'assoit, crie 2 fois et repart. L'image est calée sur la bande son `audio/renard.mp3` | 20 m | sujet imprévu : réactivité, vitesse à la volée |
| Fond | Deux chaînes de montagnes enneigées | 5,5 et 11,5 km | perspective atmosphérique, flou d'arrière-plan |

## Ce qui est simulé

- **Focale** : projection perspective réelle sur un capteur 24 × 36 mm (14 → 600 mm).
- **Ouverture** : profondeur de champ calculée (cercle de confusion 0,03 mm), scène découpée en 15 tranches de distance, chacune floutée selon son propre cercle de flou.
- **Vitesse** : la fillette, le moulin et le tracteur sont rendus plusieurs fois pendant la pose (jusqu'à 40 sous-images) puis moyennés. À main levée, le flou de bougé suit la règle « 1/focale ».
- **Lumière naturelle** (`js/light.js`) : la position du soleil est calculée pour le Tyrol (47,3° N) vers le 21 juin, en heure d'été. La caméra regarde vers le nord (le haut de la boussole) : soleil de face à l'aube et au crépuscule, latéral le matin et en fin d'après-midi, dans le dos et zénithal à midi. L'heure (4 h 30 → 22 h 30) et la couverture nuageuse (0–100 %) se règlent librement, ou via cinq préréglages.
  - De la hauteur du soleil et des nuages découlent l'IL de la scène (≈ 15 en plein soleil, ≈ 7,5 à l'heure bleue), la température de couleur (3 300 K au coucher, 8 000 K et plus à l'heure bleue, 6 500 K par temps couvert) et la saturation.
  - Ciel : dégradé selon l'heure, halo et disque solaire, nuages plus nombreux et colorés selon l'heure.
  - Ombres portées de la fillette (silhouette avec bras et moulin), du tracteur (qui la suit), des sapins et du chalet. Leur direction et leur longueur (1/tan de la hauteur du soleil) sont réelles, leur densité baisse quand le ciel se couvre ou que le soleil touche l'horizon. S'y ajoutent les ombres des nuages sur le pré et les montagnes.
  - Relief : faces des montagnes à l'ombre, rougeoiement des sommets au couchant, côté éclairé des sapins.
  - Premier plan (`js/shading.js`) : le pré s'assombrit quand le soleil baisse (jusqu'à environ 1,8 IL au crépuscule, sous la luminosité du ciel) et chaque volume a un côté au soleil et un côté éclairé par le ciel et le renvoi du pré. Soleil couché, la lumière ne vient plus que du haut. La couleur d'ensemble reste l'affaire de la balance des blancs ; seules les faces s'en écartent (plus chaudes au soleil, plus froides à l'ombre). Quand le soleil est dans le dos du photographe (midi), les faces éclairées gardent leur pleine couleur : seuls les côtés à l'ombre et les ombres portées foncent. En plein jour, ces ombres sont volontairement adoucies pour garder les sujets lisibles, et davantage encore sur la fillette (`DOUCEUR_FILLETTE`, `js/scene.js`). Quand le soleil est haut et le ciel dégagé, le premier plan reçoit en plus 0,4 IL (`ZENITH_EV`, `js/light.js`).
- **Exposition** : l'écart à l'exposition juste est appliqué en lumière linéaire, avec écrêtage des hautes lumières.
- **Bruit (modèle photonique)** : un blanc bien exposé à 100 ISO apporte 20 000 photons au photosite. La lumière réellement captée dépend de la scène, du filtre ND, de l'ouverture et de la vitesse, mais pas de l'ISO. Le bruit de photons (√n) et le bruit de lecture (3 électrons) sont amplifiés avec le signal par le gain ISO. À ISO égal, une photo sous-exposée est donc plus bruitée qu'une photo bien exposée, et ce bruit se voit davantage dans ses tons sombres.
- **Loupe** : les photos prises sont calculées en 1920 × 1280. Dans le polaroïd agrandi, la molette ou un double-clic zooment (jusqu'à 400 %) et un glisser déplace l'image. Le bouton 1:1 affiche un pixel de la photo par pixel d'écran.
- **Modes P, A, S, M** et **ISO auto** : la cellule (échelle −3…+3 dans le viseur) montre l'écart en M et la correction demandée dans les autres modes ; elle clignote quand l'appareil est en butée.
- **Filtres ND** (ND2 → ND32000, soit 1 à 15 IL) : retirent de la lumière avant le capteur, pour poser longtemps (moulin en disque, tracteur effacé) ou ouvrir grand en plein soleil. Le filtre actif s'affiche dans le viseur et sur la légende du tirage.
- **Balance des blancs** : préréglages + température libre (2 500–10 000 K), comparée à la température de la lumière choisie.

## Dépannage : canevas noirs ou tronqués dans Firefox

Constaté une fois sous Firefox 157.0.1 (Windows 11, octobre 2026) : le viseur reste noir et la vue aérienne perd son relief, alors que les chiffres et les tableaux sont corrects. Le code n'est pas en cause : mêmes pages correctes dans Firefox 151 et dans Chromium, en local comme sur le serveur, fenêtre privée comprise.

Cause : un blocage du processus GPU de Firefox, qui reste dans cet état jusqu'à son redémarrage. `about:support` (section « Graphismes », « Journal des échecs ») y signale `DeviceReset … HUNG … WR_POST_UPDATE in GPU process` puis `Failed to play canvas event`.

Remède : **redémarrer complètement Firefox** (fermer toutes les fenêtres). Ici, désactiver l'accélération du canevas (`gfx.canvas.accelerated` à `false` dans `about:config`) puis la remettre à `true` avec un redémarrage a rétabli l'affichage, sans que la désactivation soit à garder. Si le défaut revient souvent, la désactiver (`false`, puis redémarrer) reste un repli ; mettre aussi à jour le pilote graphique.

## Fichiers

- `js/optics.js` : formules optiques pures (profondeur de champ, hyperfocale, cercle de flou, équivalence plein format, diffraction, flou de filé).
- `js/scene.js` : terrain, sujets et dessins (unités en mètres).
- `js/light.js` : position du soleil, IL et température de la lumière, couleurs du ciel et des nuages.
- `js/shading.js` : éclairage du premier plan (sol, volumes, ombres sous les formes) ; `INTENSITY` (1 = fidèle) permet d'accentuer l'effet.
- `js/engine.js` : caméra, exposition, profondeur de champ, flou de mouvement, développement.
- `js/i18n.js` : langue et unités, tables FR / EN, formats des nombres, des distances et des heures.
- `js/analysis.js` : faits d'une prise (figés au déclenchement) et leur rédaction (lecture de la photo, légende, nom de fichier).
- `js/ui.js` : molettes, viseur, vue aérienne, son du déclencheur (échantillon `audio/declencheur.mp3`, repli synthétisé), polaroïds.
