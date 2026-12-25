[Consulter la version EN 🇬🇧](README.md)

# DoF-simulator

**Trois simulateurs photo, dans le navigateur, pour voir ce que change un réglage.**
Ouverture, focale, capteur, temps de pose : bougez un curseur, l’image répond.
Rien à installer.

## [Essayer en ligne](https://gotcha26.github.io/DoF-simulator/)

---

## Netteté : comparer deux appareils

Deux boîtiers côte à côte, une scène 3D pour chacun, et un flou d’arrière-plan
calculé par l’optique, pas dessiné au jugé.

[![Deux appareils comparés sur le même buste](docs/images/nettete.jpg)](https://gotcha26.github.io/DoF-simulator/#nettete)

[Ouvrir](https://gotcha26.github.io/DoF-simulator/#nettete) · [En savoir plus](docs/nettete.md)

## Programme : apprendre P, A, S et M

Un appareil photo dans un pré au Tyrol : réglez, déclenchez, puis relisez vos
tirages à la loupe.

[![Viseur sur le pré au Tyrol à l’heure dorée](docs/images/programme.jpg)](https://gotcha26.github.io/DoF-simulator/#programme)

[Ouvrir](https://gotcha26.github.io/DoF-simulator/#programme) · [En savoir plus](docs/programme.md)

## Vitesse : figer ou filer

Trois motos à la même vitesse, à trois distances. Laquelle sortira nette ?

[![Trois motos photographiées au 1/500 s](docs/images/vitesse.jpg)](https://gotcha26.github.io/DoF-simulator/#vitesse)

[Ouvrir](https://gotcha26.github.io/DoF-simulator/#vitesse) · [En savoir plus](docs/vitesse.md)

---

## En plus

- Interface en français ou en anglais, unités métriques ou impériales.
- Mode vidéoprojecteur, pour préparer un cours tel que la salle le verra.
- Trois pages autonomes pour accompagner un cours :
  [le verre d’eau en mouvement](https://gotcha26.github.io/DoF-simulator/annexes/animation-verre-d-eau.html),
  [le simulateur d’ouverture](https://gotcha26.github.io/DoF-simulator/annexes/simulateur-diaphragme.html),
  [le tableau d’exposition](https://gotcha26.github.io/DoF-simulator/annexes/tableau-exposition.html).

## Lancer en local

Avec un Node.js récent :

```sh
npm install
npm run dev      # http://127.0.0.1:8911
```

Tests, ressources 3D, publication, intégration en iframe et ajout d’une langue :
voir [Développement et publication](docs/developpement.md).

## Crédits et licence

Code sous [licence MIT](LICENSE). Les modèles, textures et sons gardent leur
propre licence, dont certaines **interdisent l’usage commercial** :
[détail des crédits](docs/credits.md).
