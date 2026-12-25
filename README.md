[Read the FR version 🇫🇷](LISEZMOI.md)

# DoF-simulator

**Three photography simulators, in your browser, to see what a setting changes.**
Aperture, focal length, sensor, shutter speed: move a slider and the picture
responds. Nothing to install.

## [Try it online](https://gotcha26.github.io/DoF-simulator/)

---

## Sharpness: compare two cameras

Two cameras side by side, a 3D scene for each, and a background blur computed
from optics, not painted by eye.

[![Two cameras compared on the same bust](docs/images/nettete.jpg)](https://gotcha26.github.io/DoF-simulator/#nettete)

[Open](https://gotcha26.github.io/DoF-simulator/#nettete) · [Learn more](docs/nettete.md) (in French)

## Program: learn P, A, S and M

A camera in a Tyrolean meadow: set it up, shoot, then examine your prints with
the magnifier.

[![Viewfinder on the Tyrolean meadow at golden hour](docs/images/programme.jpg)](https://gotcha26.github.io/DoF-simulator/#programme)

[Open](https://gotcha26.github.io/DoF-simulator/#programme) · [Learn more](docs/programme.md) (in French)

## Speed: freeze or streak

Three motorcycles at the same speed, at three distances. Which one will come out
sharp?

[![Three motorcycles photographed at 1/500 s](docs/images/vitesse.jpg)](https://gotcha26.github.io/DoF-simulator/#vitesse)

[Open](https://gotcha26.github.io/DoF-simulator/#vitesse) · [Learn more](docs/vitesse.md) (in French)

---

## Also included

- Interface in English or French (pick it in the header), metric or imperial
  units.
- Projector mode, to prepare a class exactly as the room will see it.
- Three standalone pages to support a course, in French:
  [the moving glass of water](https://gotcha26.github.io/DoF-simulator/annexes/animation-verre-d-eau.html),
  [the aperture simulator](https://gotcha26.github.io/DoF-simulator/annexes/simulateur-diaphragme.html),
  [the exposure table](https://gotcha26.github.io/DoF-simulator/annexes/tableau-exposition.html).

## Run it locally

With a recent Node.js:

```sh
npm install
npm run dev      # http://127.0.0.1:8911
```

Tests, 3D assets, publishing, iframe embedding and adding a language: see
[Development and publishing](docs/developpement.md) (in French).

## Credits and license

Code under the [MIT license](LICENSE). Models, textures and sounds keep their own
licenses, some of which **forbid commercial use**:
[full credits](docs/credits.md) (in French).
