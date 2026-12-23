'use strict';
/* =====================================================================
   Langue et unités : tables FR / EN, formateurs, sources du réglage.
   - Dans l'application, la coque envoie { apg: 'locale', lang, units }
     depuis la page parente, au chargement puis à chaque changement.
   - Ouvert seul : ?lang=en&units=imperial dans l'adresse.
   Défauts : français, métrique (pas de détection de la langue du navigateur).
   ===================================================================== */
window.SIM = window.SIM || {};
(function (SIM) {
  const LANGS = ['fr', 'en'], UNITS = ['metric', 'imperial'];
  const LOCALE_TAG = { fr: 'fr-FR', en: 'en-US' };
  const M_PAR_PIED = 0.3048, M_PAR_MILLE = 1609.344;

  // Tables : chaque langue rédige ses phrases ; « {nom} » est remplacé par vars.nom
  const TABLES = { fr: {}, en: {} };
  const add = (fr, en) => { Object.assign(TABLES.fr, fr); Object.assign(TABLES.en, en); };

  add({ 'page.title': 'Simulateur photo — Pré tyrolien' }, { 'page.title': 'Photo simulator — Tyrolean meadow' });

  // --- Page (index.html) ---------------------------------------------
  add({
    'head.title': 'Simulateur photo <span>· un pré au Tyrol</span>',
    'head.help': "Réglez la focale, l'ouverture, la vitesse, la sensibilité, la correction d'exposition et la balance des blancs, puis déclenchez. <kbd>Espace</kbd> déclenche · glisser dans le viseur recadre · un clic dans le viseur fait la mise au point.",
    'camera.label': 'Appareil photo',
    'evf.label': 'Viseur électronique',
    'evf.stab': 'Prise en main',
    'modes.label': "Mode d'exposition",
    'mode.P': "Programme : l'appareil choisit ouverture et vitesse",
    'mode.A': "Priorité ouverture : vous choisissez l'ouverture, l'appareil la vitesse",
    'mode.S': "Priorité vitesse : vous choisissez la vitesse, l'appareil l'ouverture",
    'mode.M': "Manuel : vous choisissez tout, la cellule indique l'écart",
    'shutter.title': 'Déclencher (Espace)',
    'shutter.label': 'Déclencher',
    'aerial.title': 'Vue aérienne de la scène',
    'aerial.cone': "champ couvert par l'objectif",
    'aerial.dof': 'zone de netteté',
    'aerial.focus': 'plan de mise au point',
    'aerial.scale.metric': 'Distances en échelle logarithmique : 1 m, 10 m, 100 m, 1 km, 10 km.',
    'aerial.scale.imperial': 'Distances en échelle logarithmique : 3 ft, 30 ft, 300 ft, 1 mi, 5 mi.',
    'scene.title': 'Scène',
    'scene.light': 'Lumière',
    'scene.hour': 'Heure',
    'scene.hourAria': 'Heure de la journée',
    'scene.cover': 'Nuages',
    'scene.coverAria': 'Couverture nuageuse',
    'scene.aim': 'Viser',
    'gear.title': 'Matériel',
    'gear.isoMin': 'ISO mini',
    'gear.isoMax': 'ISO maxi',
    'gear.to': 'à',
    'gear.aperture': 'Ouverture',
    'gear.apMin': 'Ouverture mini (la plus ouverte)',
    'gear.apMax': 'Ouverture maxi (la plus fermée)',
    'gear.shutter': 'Vitesse',
    'gear.shMin': 'Vitesse la plus lente',
    'gear.shMax': 'Vitesse la plus rapide',
    'gear.support': 'Tenue',
    'analysis.title': 'Ce que la photo va montrer',
    'prints.label': 'Planche des tirages',
    'prints.title': 'Planche des tirages <small>— cliquer sur un tirage pour le revoir</small>',
    'prints.empty': "Aucune photo pour l'instant. Déclenchez !",
    'loupe.alt': 'Photo simulée',
    'loupe.out': 'Dézoomer',
    'loupe.in': 'Zoomer',
    'loupe.one': "Taille réelle : 1 pixel de la photo = 1 pixel de l'écran",
    'loupe.fit': 'Ajuster à la fenêtre',
    'loupe.notes': 'Lecture de la photo',
    'loupe.hint': '🔍 Molette ou double-clic sur la photo pour zoomer, glisser pour se déplacer : flou et grain se jugent à 100 % et au-delà.',
    'nav.prevTitle': 'Photo plus récente (flèche gauche)',
    'nav.prev': 'Photo plus récente',
    'nav.nextTitle': 'Photo plus ancienne (flèche droite)',
    'nav.next': 'Photo plus ancienne',
    'loupe.close': 'Ranger sur la planche',
    'loupe.download': 'Télécharger',
  }, {
    'head.title': 'Photo simulator <span>· a Tyrolean meadow</span>',
    'head.help': 'Set the focal length, aperture, shutter speed, ISO, exposure compensation and white balance, then press the shutter. <kbd>Space</kbd> fires · drag in the viewfinder to reframe · click in the viewfinder to focus.',
    'camera.label': 'Camera',
    'evf.label': 'Electronic viewfinder',
    'evf.stab': 'Support',
    'modes.label': 'Exposure mode',
    'mode.P': 'Program: the camera sets aperture and shutter speed',
    'mode.A': 'Aperture priority: you set the aperture, the camera sets the shutter speed',
    'mode.S': 'Shutter priority: you set the shutter speed, the camera sets the aperture',
    'mode.M': 'Manual: you set everything, the meter shows the offset',
    'shutter.title': 'Release the shutter (Space)',
    'shutter.label': 'Shoot',
    'aerial.title': 'Aerial view of the scene',
    'aerial.cone': 'field of view',
    'aerial.dof': 'depth of field',
    'aerial.focus': 'focus plane',
    'aerial.scale.metric': 'Distances on a logarithmic scale: 1 m, 10 m, 100 m, 1 km, 10 km.',
    'aerial.scale.imperial': 'Distances on a logarithmic scale: 3 ft, 30 ft, 300 ft, 1 mi, 5 mi.',
    'scene.title': 'Scene',
    'scene.light': 'Light',
    'scene.hour': 'Time',
    'scene.hourAria': 'Time of day',
    'scene.cover': 'Clouds',
    'scene.coverAria': 'Cloud cover',
    'scene.aim': 'Aim at',
    'gear.title': 'Gear',
    'gear.isoMin': 'Minimum ISO',
    'gear.isoMax': 'Maximum ISO',
    'gear.to': 'to',
    'gear.aperture': 'Aperture',
    'gear.apMin': 'Widest aperture',
    'gear.apMax': 'Narrowest aperture',
    'gear.shutter': 'Shutter',
    'gear.shMin': 'Slowest shutter speed',
    'gear.shMax': 'Fastest shutter speed',
    'gear.support': 'Support',
    'analysis.title': 'What the photo will show',
    'prints.label': 'Contact sheet',
    'prints.title': 'Contact sheet <small>— click a print to view it again</small>',
    'prints.empty': 'No photos yet. Go ahead and shoot!',
    'loupe.alt': 'Simulated photo',
    'loupe.out': 'Zoom out',
    'loupe.in': 'Zoom in',
    'loupe.one': 'Actual size: 1 photo pixel = 1 screen pixel',
    'loupe.fit': 'Fit to window',
    'loupe.notes': 'Reading the photo',
    'loupe.hint': '🔍 Scroll or double-click the photo to zoom, drag to pan: judge blur and noise at 100% and beyond.',
    'nav.prevTitle': 'Newer photo (left arrow)',
    'nav.prev': 'Newer photo',
    'nav.nextTitle': 'Older photo (right arrow)',
    'nav.next': 'Older photo',
    'loupe.close': 'Back to the contact sheet',
    'loupe.download': 'Download',
  });

  // --- Lecture de la photo (js/analysis.js) ---------------------------------
  add({
    'an.full': '100 %',
    'an.seen.girl': 'la fillette',
    'an.seen.tractor': 'le tracteur ({pct} % de la largeur)',
    'an.seen.peaks': 'les sommets',
    'an.kind.wide': 'Grand-angle',
    'an.kind.std': 'Focale standard',
    'an.kind.tele': 'Téléobjectif',
    'an.frame.title': '{kind} {f} mm — champ horizontal {hf}°',
    'an.frame.seen': 'Dans le cadre : {list}.',
    'an.frame.none': 'Ni la fillette, ni le tracteur, ni les sommets dans le cadre.',
    'an.sharp': 'net',
    'an.soft': 'légèrement flou',
    'an.blur': 'flou',
    'an.focus.title': 'Mise au point à {s} — f/{ap}',
    'an.focus.text': 'Zone nette de {near} à {far}. Fillette : {g} · tracteur : {tr} · montagnes : {m}.',
    'an.mill.0': 'figé net',
    'an.mill.1': 'légèrement filé',
    'an.mill.2': 'filé, les pales se brouillent',
    'an.mill.3': 'transformé en disque coloré',
    'an.tr.0': 'net',
    'an.tr.1': 'un peu filé',
    'an.tr.2': 'filé',
    'an.motion.title': 'Vitesse {sh} — le moulin tourne de {rot}° pendant la pose',
    'an.motion.text': 'Moulin à vent : {mw}. Tracteur : {tr} (déplacement ≈ {px} px).',
    'an.hand.title': 'À main levée : vitesse de sécurité ≈ 1/{f} s',
    'an.hand.ok': 'Pas de flou de bougé à craindre.',
    'an.hand.shake': "Flou de bougé sur toute l'image (≈ {px} px). Monter en ISO, ouvrir le diaphragme ou passer sur trépied.",
    'an.tripod.title': 'Sur trépied',
    'an.tripod.text': "Aucun bougé de l'appareil, même en pose longue. Les sujets qui bougent, eux, restent flous.",
    'an.blue': 'Heure bleue : soleil couché',
    'an.night': 'Nuit tombante',
    'an.dusk.text': "Soleil {deg}° sous l'horizon : plus d'ombres portées, lumière douce et froide ({K} K), poses longues à prévoir.",
    'an.overcast': 'Ciel couvert : lumière diffuse, ombres presque effacées, couleurs ternes.',
    'an.shadow': 'Ombre de la fillette ≈ {len}.',
    'an.shadow.low': 'Ombre de la fillette ≈ {len} : soleil bas, ombres longues et lumière chaude.',
    'an.sun.title': 'Soleil à {el}° au {dir} — {side}',
    'sun.zenith.short': 'lumière zénithale',
    'sun.zenith.long': "Soleil haut : ombres courtes et dures, orbites des yeux dans l'ombre, peu de modelé. La pire heure pour le portrait.",
    'sun.back.short': 'contre-jour',
    'sun.back.long': "Le soleil est face à l'objectif : sujets assombris, presque en silhouette ; gare au voile et aux reflets.",
    'sun.side.short': 'lumière latérale ({side})',
    'sun.side.long': 'Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre.',
    'sun.front.short': 'lumière frontale',
    'sun.front.long': 'Le soleil est dans votre dos : sujets bien éclairés, couleurs franches, ombres qui fuient vers le fond.',
    'sun.right': 'droite',
    'sun.left': 'gauche',
    'compass.N': 'N', 'compass.NE': 'NE', 'compass.E': 'E', 'compass.SE': 'SE',
    'compass.S': 'S', 'compass.SO': 'SO', 'compass.O': 'O', 'compass.NO': 'NO',
    'an.settings': 'IL {ev} de la scène{nd} · f/{ap} · {sh} · ISO {iso}',
    'an.settings.nd': ' · filtre {label} (−{n} IL)',
    'an.oor': "L'appareil est en butée : il ne peut pas compenser. ",
    'an.comp.title': "Correction d'exposition {c} IL",
    'an.comp.brighter': 'Image volontairement plus claire que ce que propose la cellule. {settings}.',
    'an.comp.darker': 'Image volontairement plus sombre que ce que propose la cellule. {settings}.',
    'an.exp.ok': 'Exposition correcte',
    'an.over.title': 'Surexposée de +{x} IL',
    'an.over.text': "Le ciel et les fleurs blanches risquent d'être « brûlés ». {oor}{settings}.",
    'an.under.title': 'Sous-exposée de −{x} IL',
    'an.under.text': 'Les ombres se bouchent et le bruit ressort. {oor}{settings}.',
    'an.noise.title': 'Bruit {word} — ISO {iso}{auto}',
    'an.noise.auto': ' (auto)',
    'an.noise.text': "Le capteur a reçu {light} de la lumière d'une photo bien exposée à 100 ISO : ≈ {n} photons pour un gris moyen, rapport signal/bruit ≈ {snr} : 1.",
    'an.noise.under': " Image sous-exposée : moins de photons, et le bruit ressort d'autant plus dans une image sombre.",
    'an.noise.iso': " L'ISO ne crée pas le bruit : il amplifie un signal faible, avec son bruit.",
    'noise.w0': 'imperceptible',
    'noise.w1': 'discret',
    'noise.w2': 'visible',
    'noise.w3': 'marqué',
    'an.wb.neutral': 'Couleurs neutres',
    'an.wb.cool': 'Dominante bleue (froide)',
    'an.wb.warm': 'Dominante orangée (chaude)',
    'an.wb.text': 'Lumière à {Ts} K, balance des blancs réglée à {Tw} K{auto}.',
    'an.wb.auto': " (automatique, qui garde un peu d'ambiance)",
  }, {
    'an.full': '100%',
    'an.seen.girl': 'the girl',
    'an.seen.tractor': 'the tractor ({pct}% of the width)',
    'an.seen.peaks': 'the peaks',
    'an.kind.wide': 'Wide-angle',
    'an.kind.std': 'Standard lens',
    'an.kind.tele': 'Telephoto',
    'an.frame.title': '{kind} {f} mm — {hf}° horizontal field of view',
    'an.frame.seen': 'In the frame: {list}.',
    'an.frame.none': 'Neither the girl, the tractor nor the peaks are in the frame.',
    'an.sharp': 'sharp',
    'an.soft': 'slightly soft',
    'an.blur': 'blurred',
    'an.focus.title': 'Focused at {s} — f/{ap}',
    'an.focus.text': 'Depth of field from {near} to {far}. Girl: {g} · tractor: {tr} · mountains: {m}.',
    'an.mill.0': 'frozen sharp',
    'an.mill.1': 'slightly blurred',
    'an.mill.2': 'blurred, the blades smear',
    'an.mill.3': 'turned into a colored disc',
    'an.tr.0': 'sharp',
    'an.tr.1': 'slightly blurred',
    'an.tr.2': 'motion-blurred',
    'an.motion.title': 'Shutter speed {sh} — the pinwheel turns {rot}° during the exposure',
    'an.motion.text': 'Pinwheel: {mw}. Tractor: {tr} (moves ≈ {px} px).',
    'an.hand.title': 'Handheld: safe shutter speed ≈ 1/{f} s',
    'an.hand.ok': 'No camera shake to worry about.',
    'an.hand.shake': 'Camera shake across the whole frame (≈ {px} px). Raise the ISO, open up the aperture or use a tripod.',
    'an.tripod.title': 'On a tripod',
    'an.tripod.text': 'No camera shake, even in a long exposure. Moving subjects still blur.',
    'an.blue': 'Blue hour: the sun has set',
    'an.night': 'Nightfall',
    'an.dusk.text': 'Sun {deg}° below the horizon: no more cast shadows, soft, cool light ({K} K), expect long exposures.',
    'an.overcast': 'Overcast sky: diffuse light, shadows almost gone, dull colors.',
    'an.shadow': 'The girl’s shadow ≈ {len}.',
    'an.shadow.low': 'The girl’s shadow ≈ {len}: low sun, long shadows and warm light.',
    'an.sun.title': 'Sun at {el}° in the {dir} — {side}',
    'sun.zenith.short': 'overhead light',
    'sun.zenith.long': 'High sun: short, harsh shadows, eye sockets in shadow, little modeling. The worst time of day for portraits.',
    'sun.back.short': 'backlight',
    'sun.back.long': 'The sun is facing the lens: subjects darkened, almost silhouetted; watch out for flare and veiling glare.',
    'sun.side.short': 'side light ({side})',
    'sun.side.long': 'Side light: it sculpts shapes and stretches shadows across the frame.',
    'sun.front.short': 'front light',
    'sun.front.long': 'The sun is behind you: subjects well lit, vivid colors, shadows falling away toward the background.',
    'sun.right': 'right',
    'sun.left': 'left',
    'compass.N': 'N', 'compass.NE': 'NE', 'compass.E': 'E', 'compass.SE': 'SE',
    'compass.S': 'S', 'compass.SO': 'SW', 'compass.O': 'W', 'compass.NO': 'NW',
    'an.settings': 'Scene EV {ev}{nd} · f/{ap} · {sh} · ISO {iso}',
    'an.settings.nd': ' · {label} filter (−{n} EV)',
    'an.oor': 'The camera has hit its limit: it cannot compensate. ',
    'an.comp.title': 'Exposure compensation {c} EV',
    'an.comp.brighter': 'Image deliberately brighter than the meter suggests. {settings}.',
    'an.comp.darker': 'Image deliberately darker than the meter suggests. {settings}.',
    'an.exp.ok': 'Correct exposure',
    'an.over.title': 'Overexposed by +{x} EV',
    'an.over.text': 'The sky and the white flowers may be blown out. {oor}{settings}.',
    'an.under.title': 'Underexposed by −{x} EV',
    'an.under.text': 'The shadows block up and noise shows. {oor}{settings}.',
    'an.noise.title': 'Noise: {word} — ISO {iso}{auto}',
    'an.noise.auto': ' (auto)',
    'an.noise.text': 'The sensor received {light} of the light of a well-exposed shot at ISO 100: ≈ {n} photons for a mid-gray, signal-to-noise ratio ≈ {snr}:1.',
    'an.noise.under': ' Underexposed image: fewer photons, and noise shows all the more in a dark image.',
    'an.noise.iso': ' ISO does not create noise: it amplifies a weak signal, noise included.',
    'noise.w0': 'imperceptible',
    'noise.w1': 'slight',
    'noise.w2': 'visible',
    'noise.w3': 'heavy',
    'an.wb.neutral': 'Neutral colors',
    'an.wb.cool': 'Blue (cool) cast',
    'an.wb.warm': 'Orange (warm) cast',
    'an.wb.text': 'Light at {Ts} K, white balance set to {Tw} K{auto}.',
    'an.wb.auto': ' (auto, which keeps a little of the mood)',
  });

  // --- Interface (js/ui.js) --------------------------------------------------
  add({
    'pct': '{n} %',
    'dial.focal': 'Focale',
    'dial.ap': 'Ouverture',
    'dial.sh': 'Vitesse',
    'dial.iso': 'Sensibilité',
    'dial.comp': 'Correction expo',
    'dial.compVal': '{c} IL',
    'dial.wb': 'Balance des blancs',
    'dial.nd': 'Filtre ND',
    'dial.focus': 'Mise au point',
    'dial.minus': 'moins',
    'dial.plus': 'plus',
    'dial.kelvin': 'Température de couleur',
    'kind.wide': 'grand-angle',
    'kind.std': 'standard',
    'kind.tele': 'téléobjectif',
    'sub.focal': 'Champ {deg}° · {kind}',
    'sub.ap': 'Zone nette : {near} → {far}',
    'mill.s0': 'figé',
    'mill.s1': 'légèrement filé',
    'mill.s2': 'filé',
    'mill.s3': 'disque flou',
    'sub.sh': 'Moulin : {state} ({rot}° pendant la pose)',
    'sub.iso': 'Bruit : {word} · lumière captée {light}{auto}',
    'sub.isoAuto': ' · ISO auto',
    'sub.comp.off': 'Sans effet en M : lire la cellule',
    'sub.comp.zero': 'Exposition proposée par la cellule',
    'sub.comp.plus': 'Image volontairement plus claire',
    'sub.comp.minus': 'Image volontairement plus sombre',
    'wb.jour': 'Lumière du jour',
    'wb.nuageux': 'Nuageux',
    'wb.ombre': 'Ombre',
    'wb.tungstene': 'Tungstène',
    'wb.fluo': 'Fluorescent',
    'wb.flash': 'Flash',
    'sub.wb': 'Lumière {Ts} K · réglage {Tw} K',
    'nd.on': '{label} · −{n} IL',
    'nd.none': 'Aucun',
    'sub.nd.on': 'Lumière divisée par {x}',
    'sub.nd.off': 'Pour poser plus long ou ouvrir en plein soleil',
    'focus.hint': 'Ou cliquer dans le viseur',
    'focus.mfAria': 'Distance de mise au point',
    'focus.girl': 'Fillette',
    'focus.girlTitle': 'Autofocus sur le visage de la fillette',
    'focus.tractor': 'Tracteur',
    'focus.tractorTitle': 'Autofocus continu : suit le tracteur',
    'focus.infTitle': "Mise au point sur l'infini (montagnes)",
    'focus.manual': 'Manuel',
    'focus.manualTitle': 'Mise au point manuelle à la bague',
    'af.girl': 'AF · visage',
    'af.tractor': 'AF-C · suivi',
    'af.inf': 'Infini',
    'af.manual': 'MF',
    'af.point': 'AF · point touché',
    'light.matin': 'Matin',
    'light.midi': 'Plein soleil',
    'light.couvert': 'Couvert',
    'light.dore': 'Fin de journée',
    'light.crepuscule': 'Crépuscule',
    'light.title': '{hour} · nuages {pct} %',
    'sunline.set': 'Soleil couché ({el}°) · IL {ev} · {K} K',
    'sunline.up': 'Soleil à {el}° au {dir}, {side} · IL {ev} · {K} K',
    'aim.scene': 'Ensemble',
    'aim.girl': 'Fillette',
    'aim.tractor': 'Tracteur',
    'aim.mountains': 'Montagnes',
    'support.hand': 'À main levée',
    'support.tripod': 'Trépied',
    'evf.focus': 'MAP {d}',
    'aerial.you': 'vous',
    'aerial.girl': 'fillette',
    'aerial.tractor': 'tracteur',
    'aerial.chalet': 'chalet',
    'aerial.sun': 'soleil {el}°',
    'aerial.sunset': 'soleil couché',
    'aerial.line': 'Champ {deg}° · zone nette {near} → {far}',
    'blackout': 'Pose de {sh}{fast}…',
    'blackout.fast': ' (accélérée)',
    'loupe.fitLbl': 'Ajusté',
    'print.alt': 'Tirage',
    'print.del': 'Retirer ce tirage',
  }, {
    'pct': '{n}%',
    'dial.focal': 'Focal length',
    'dial.ap': 'Aperture',
    'dial.sh': 'Shutter speed',
    'dial.iso': 'ISO',
    'dial.comp': 'Exposure comp.',
    'dial.compVal': '{c} EV',
    'dial.wb': 'White balance',
    'dial.nd': 'ND filter',
    'dial.focus': 'Focus',
    'dial.minus': 'less',
    'dial.plus': 'more',
    'dial.kelvin': 'Color temperature',
    'kind.wide': 'wide-angle',
    'kind.std': 'standard',
    'kind.tele': 'telephoto',
    'sub.focal': 'Field of view {deg}° · {kind}',
    'sub.ap': 'Depth of field: {near} → {far}',
    'mill.s0': 'frozen',
    'mill.s1': 'slightly blurred',
    'mill.s2': 'blurred',
    'mill.s3': 'blurred disc',
    'sub.sh': 'Pinwheel: {state} ({rot}° during the exposure)',
    'sub.iso': 'Noise: {word} · light captured {light}{auto}',
    'sub.isoAuto': ' · auto ISO',
    'sub.comp.off': 'No effect in M: read the meter',
    'sub.comp.zero': 'Exposure suggested by the meter',
    'sub.comp.plus': 'Image deliberately brighter',
    'sub.comp.minus': 'Image deliberately darker',
    'wb.jour': 'Daylight',
    'wb.nuageux': 'Cloudy',
    'wb.ombre': 'Shade',
    'wb.tungstene': 'Tungsten',
    'wb.fluo': 'Fluorescent',
    'wb.flash': 'Flash',
    'sub.wb': 'Light {Ts} K · set to {Tw} K',
    'nd.on': '{label} · −{n} EV',
    'nd.none': 'None',
    'sub.nd.on': 'Light divided by {x}',
    'sub.nd.off': 'For longer exposures, or a wide aperture in full sun',
    'focus.hint': 'Or click in the viewfinder',
    'focus.mfAria': 'Focus distance',
    'focus.girl': 'Girl',
    'focus.girlTitle': 'Autofocus on the girl’s face',
    'focus.tractor': 'Tractor',
    'focus.tractorTitle': 'Continuous autofocus: tracks the tractor',
    'focus.infTitle': 'Focus at infinity (mountains)',
    'focus.manual': 'Manual',
    'focus.manualTitle': 'Manual focus with the focus ring',
    'af.girl': 'AF · face',
    'af.tractor': 'AF-C · tracking',
    'af.inf': 'Infinity',
    'af.manual': 'MF',
    'af.point': 'AF · touched point',
    'light.matin': 'Morning',
    'light.midi': 'Full sun',
    'light.couvert': 'Overcast',
    'light.dore': 'Golden hour',
    'light.crepuscule': 'Dusk',
    'light.title': '{hour} · {pct}% cloud cover',
    'sunline.set': 'Sun has set ({el}°) · EV {ev} · {K} K',
    'sunline.up': 'Sun at {el}° in the {dir}, {side} · EV {ev} · {K} K',
    'aim.scene': 'Whole scene',
    'aim.girl': 'Girl',
    'aim.tractor': 'Tractor',
    'aim.mountains': 'Mountains',
    'support.hand': 'Handheld',
    'support.tripod': 'Tripod',
    'evf.focus': 'FOCUS {d}',
    'aerial.you': 'you',
    'aerial.girl': 'girl',
    'aerial.tractor': 'tractor',
    'aerial.chalet': 'chalet',
    'aerial.sun': 'sun {el}°',
    'aerial.sunset': 'sun down',
    'aerial.line': 'Field of view {deg}° · DoF {near} → {far}',
    'blackout': 'Exposing {sh}{fast}…',
    'blackout.fast': ' (sped up)',
    'loupe.fitLbl': 'Fit',
    'print.alt': 'Print',
    'print.del': 'Remove this print',
  });

  let lang = 'fr', units = 'metric';
  const subs = [];

  function t(key, vars) {
    let s = TABLES[lang][key];
    if (s === undefined) s = TABLES.fr[key];
    if (s === undefined) return key;
    return vars ? s.replace(/\{(\w+)\}/g, (all, k) => (k in vars ? String(vars[k]) : all)) : s;
  }

  // Nombre à d décimales fixes, séparateur décimal de la langue
  const num = (x, d = 1) => { const s = x.toFixed(d); return lang === 'fr' ? s.replace('.', ',') : s; };
  const int = n => Math.round(n).toLocaleString(LOCALE_TAG[lang]);
  // Libellés du moteur écrits à la française (« 5,6 », « 0,8" »)
  const dec = label => (lang === 'fr' ? label : String(label).replace(/,/g, '.'));

  function dist(m) {
    if (!isFinite(m) || m > 1e4) return '∞';
    if (units === 'imperial') {
      const ft = m / M_PAR_PIED;
      // Unité choisie sur la valeur arrondie : 0,99 ft → « 1.0 ft » et non « 12 in », 999,6 ft → « 0.2 mi »
      if (Math.round(ft * 12) < 12) return Math.round(ft * 12) + ' in';
      if (Math.round(ft * 10) < 100) return num(ft, 1) + ' ft';
      if (Math.round(ft) < 1000) return Math.round(ft) + ' ft';
      return num(m / M_PAR_MILLE, 1) + ' mi';
    }
    if (m >= 1000) return num(m / 1000, 1) + ' km';
    if (m >= 10) return Math.round(m) + ' m';
    return num(m, 1) + ' m';
  }

  function hour(h) {
    const m = Math.round(h * 60), H = Math.floor(m / 60) % 24, mm = String(m % 60).padStart(2, '0');
    if (lang === 'fr') return `${H} h ${mm}`;
    return `${H % 12 === 0 ? 12 : H % 12}:${mm} ${H < 12 ? 'am' : 'pm'}`;
  }

  // Textes de la page : data-i18n (texte), data-i18n-html, data-i18n-title, data-i18n-aria-label, data-i18n-alt
  function applyStatic(root = document) {
    if (!root || !root.querySelectorAll) return;
    // Une clé déclinée par unités (« clé.metric », « clé.imperial ») prend la variante courante
    const k = key => (TABLES.fr[key + '.' + units] !== undefined ? key + '.' + units : key);
    root.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(k(el.dataset.i18n)); });
    root.querySelectorAll('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    for (const [attr, data] of [['title', 'i18nTitle'], ['aria-label', 'i18nAriaLabel'], ['alt', 'i18nAlt']]) {
      root.querySelectorAll(`[data-${attr === 'aria-label' ? 'i18n-aria-label' : 'i18n-' + attr}]`)
        .forEach(el => el.setAttribute(attr, t(el.dataset[data])));
    }
  }

  function apply() {
    document.documentElement.lang = lang;
    document.title = t('page.title');
    applyStatic(document);
  }

  function set(p) {
    if (!p || typeof p !== 'object') return;
    let changed = false;
    if (LANGS.includes(p.lang) && p.lang !== lang) { lang = p.lang; changed = true; }
    if (UNITS.includes(p.units) && p.units !== units) { units = p.units; changed = true; }
    if (!changed) return;
    apply();
    subs.forEach(fn => fn());
  }

  SIM.i18n = {
    get lang() { return lang; },
    get units() { return units; },
    set, onChange: fn => { subs.push(fn); }, t, num, int, dec, dist, hour, TABLES, applyStatic,
  };

  // Réglage initial : adresse, sinon défauts
  try {
    const q = new URLSearchParams(location.search);
    set({ lang: q.get('lang'), units: q.get('units') });
  } catch (e) { /* adresse illisible : défauts */ }

  // Réglage par la coque : seulement depuis la page parente
  window.addEventListener('message', e => {
    if (window.parent === window || e.source !== window.parent) return;
    const d = e.data;
    if (d && typeof d === 'object' && d.apg === 'locale') set(d);
  });
})(window.SIM);
