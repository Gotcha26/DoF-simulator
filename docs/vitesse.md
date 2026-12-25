[← Retour au LISEZMOI](../LISEZMOI.md)

# Onglet Vitesse

**[Ouvrir en ligne](https://gotcha26.github.io/DoF-simulator/#vitesse)**

![Onglet Vitesse, interface en anglais](images/vitesse.jpg)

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
