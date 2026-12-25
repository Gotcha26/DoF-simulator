[← Retour au LISEZMOI](../LISEZMOI.md)

# Onglet Netteté

**[Ouvrir en ligne](https://gotcha26.github.io/DoF-simulator/#nettete)**

![Onglet Netteté, interface en anglais](images/nettete.jpg)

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
  tête scannée, échiquier) sur son piédestal, dans l’un de deux
  décors entièrement en 3D : galerie de sculptures de jour, parc en automne au
  couchant. Colonnes, arbres, bancs et lampadaires s’y suivent par paires tous
  les 4 m, de 2 à 74 m derrière le sujet, et servent de repères de distance. Le flou d’arrière-plan
  est **physique** : le rayon de flou de chaque pixel est calculé à partir de
  la formule du cercle de confusion, pas d’un réglage artistique. Un clic dans
  l’image fait la mise au point à cet endroit ; à la souris, une loupe
  suit le pointeur : un second rendu agrandi avec le flou exact, et non un simple
  agrandissement des pixels de l’image. En bas de page, on choisit son
  grossissement (× 3, × 5 ou × 10) et on peut y masquer la zone nette. Pour que
  la limite se voie, la loupe exagère la différence : elle raffermit ce qui est
  dans la zone nette et ajoute du flou, progressivement, à ce qui en sort.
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

## Exposition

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

## Viseur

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

## Cas d’usage

Chaque carte de chiffres peut porter une étiquette de cas d’usage (Portrait,
Paysage, Rue, Macro, Sport), déduite de la focale équivalente, de
l’ouverture et de la distance de mise au point. Elle est absente quand aucun
cas n’est net.

Le cercle de confusion vaut diagonale du capteur / 1 500 (tirage 20 × 30 cm vu
à 25 cm). L’ouverture équivalente vaut pour la profondeur de champ, pas pour
l’exposition.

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
- Les ressources 3D (modèles, textures et ciels), versionnées dans le dépôt, pèsent
  environ 109 Mo : chaque visiteur ne télécharge que les sujets et les
  décors affichés (≈ 13 à 40 Mo pour un sujet et un décor de l’onglet
  Netteté).

Le placement et l’ergonomie du viseur restent à décider à l’usage, sur la version réelle.
