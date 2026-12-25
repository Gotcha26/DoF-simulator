import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, test, vi } from 'vitest';
import { derive } from '../../core/nettete';
import { CAMERAS, lensesForCamera } from '../../data/gear';
import { I18nProvider, LOCALES, useI18n } from '../../i18n';
import { NBSP, makeFormat } from '../../i18n/format';
import * as support from '../../render/support';
import { initialState, selectInput } from '../../state/store';
import { NettetePanel } from './NettetePanel';

// three.js et WebGL sont absents de jsdom : la vue 3D est remplacée
// Un bouton par scène : il simule le clic dans l'image (distance renvoyée : 9 m depuis l'appareil de la scène)
vi.mock('../../render/SceneView', () => ({
  default: (props: { onPickFocus?: (d: number) => void; zone?: unknown; look?: { exposure: number } }) => (
    <button data-zone={JSON.stringify(props.zone ?? null)} data-exposure={String(props.look?.exposure)} onClick={() => props.onPickFocus?.(9)}>
      pick-scene
    </button>
  ),
}));
// Détection de WebGL : jsdom n'a pas de getContext (avertissement sur la console) ; le cadre affiche son message
vi.mock('../../render/support', () => ({ webglAvailable: vi.fn(() => false) }));

const fr = LOCALES.find((l) => l.id === 'fr')!;
const t = (k: keyof typeof fr.strings): string => fr.strings[k];
const s = fr.sentences(makeFormat(fr.tag, 'metric'));
// Testing Library compare le texte du DOM normalisé (espaces insécables → espaces) à la chaîne attendue telle quelle
const norm = (x: string): string => x.replace(/\s+/g, ' ');

// Bouton de test pour passer en impérial (le vrai sélecteur d'unités appartient à l'en-tête)
function Imperial() {
  const { setUnits } = useI18n();
  return <button onClick={() => setUnits('imperial')}>impérial</button>;
}

function monter() {
  render(
    <I18nProvider>
      <Imperial />
      <NettetePanel />
    </I18nProvider>,
  );
  return userEvent.setup();
}

// La disposition se mesure sur #root : un #root factice et un ResizeObserver qui annonce d'emblée la largeur voulue.
// Renvoie la fonction qui remet tout en place.
function racineDeLargeur(largeur: number): () => void {
  const racine = document.createElement('div');
  racine.id = 'root';
  document.body.appendChild(racine);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private cb: (entries: { contentRect: { width: number } }[]) => void) {}
      observe() {
        this.cb([{ contentRect: { width: largeur } }]);
      }
      disconnect() {}
    },
  );
  return () => {
    racine.remove();
    vi.unstubAllGlobals();
  };
}

const cartes = (col: 'a' | 'b') => screen.getByRole('group', { name: t(col === 'a' ? 'nettete.cards.a' : 'nettete.cards.b') });
const reglages = (col: 'a' | 'b') =>
  screen.getByRole('group', { name: t(col === 'a' ? 'nettete.controls.a' : 'nettete.controls.b') });
// Valeur d'une carte : le <dd> qui suit son intitulé
const valeur = (col: 'a' | 'b', key: Parameters<typeof t>[0]) =>
  within(cartes(col)).getByText(t(key)).nextElementSibling?.textContent ?? '';
const curseur = (col: 'a' | 'b', key: 'nettete.focal' | 'nettete.aperture') =>
  within(reglages(col)).getByRole('slider', { name: t(key) });

// Ancien état par défaut, désormais à construire : mode équivalent, B sur capteur APS-C (A reste plein format)
const etatEquivApsc = { ...initialState, mode: 'equiv' as const, b: { ...initialState.b, sensorId: 'apsc' } };
async function passerEnEquivApsc(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'equiv');
  await user.selectOptions(within(reglages('b')).getByRole('combobox', { name: t('gear.sensor') }), 'apsc');
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

test("cartes dans l'ordre proche, profondeur, lointaine, hyperfocale ; écart avec A pour B seulement", () => {
  monter();
  for (const col of ['a', 'b'] as const) {
    const intitules = Array.from(cartes(col).querySelectorAll('dt')).map((dt) => dt.textContent);
    expect(intitules).toEqual([
      t('nettete.card.near'),
      t('nettete.card.extent'),
      t('nettete.card.far'),
      t('nettete.card.hyper'),
      ...(col === 'b' ? [t('nettete.card.exposureB')] : []),
    ]);
  }
});

test('mode équivalent : les curseurs de B sont désactivés', async () => {
  const user = monter();
  await passerEnEquivApsc(user);
  expect(screen.getByRole('combobox', { name: t('nettete.mode.label') })).toHaveValue('equiv');
  expect(curseur('b', 'nettete.focal')).toBeDisabled();
  expect(curseur('b', 'nettete.aperture')).toBeDisabled();
  expect(curseur('a', 'nettete.focal')).toBeEnabled();
});

test('mode libre : les curseurs de B sont actifs', async () => {
  const user = monter();
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'libre');
  expect(curseur('b', 'nettete.focal')).toBeEnabled();
  expect(curseur('b', 'nettete.aperture')).toBeEnabled();
});

test('« Régler sur l\'hyperfocale » : la limite lointaine de A devient ∞', async () => {
  const user = monter();
  expect(valeur('a', 'nettete.card.far')).not.toBe('∞');
  await user.click(within(reglages('a')).getByRole('button', { name: t('nettete.hyperfocal') }));
  expect(valeur('a', 'nettete.card.far')).toBe('∞');
  expect(valeur('a', 'nettete.card.extent')).toBe('∞');
});

test('un préréglage change la focale affichée de A', async () => {
  const user = monter();
  expect(curseur('a', 'nettete.focal')).toHaveAttribute('aria-valuetext', `50${NBSP}mm`);
  await user.click(screen.getByRole('button', { name: t('preset.tele') }));
  expect(curseur('a', 'nettete.focal')).toHaveAttribute('aria-valuetext', `200${NBSP}mm`);
});

test('passage en impérial : les cartes affichent des ft', async () => {
  const user = monter();
  expect(valeur('a', 'nettete.card.near')).toMatch(/m$/);
  await user.click(screen.getByRole('button', { name: 'impérial' }));
  expect(valeur('a', 'nettete.card.near')).toMatch(/ft$/);
  expect(valeur('b', 'nettete.card.hyper')).toMatch(/ft$/);
});

test('badge de diffraction à f/22 sur plein format', () => {
  monter();
  expect(within(cartes('a')).queryByText(t('nettete.badge.diffraction'))).not.toBeInTheDocument();
  // A sans objectif : les crans partent de f/1 ; f/22 = 2^(27/6)
  fireEvent.change(curseur('a', 'nettete.aperture'), { target: { value: '27' } });
  expect(curseur('a', 'nettete.aperture')).toHaveAttribute('aria-valuetext', 'f/22');
  expect(within(cartes('a')).getByText(t('nettete.badge.diffraction'))).toBeInTheDocument();
});

test('ouverture équivalente sous f/1 : avertissement belowF1', async () => {
  const user = monter();
  await passerEnEquivApsc(user);
  // A plein format à f/1,4 : B (APS-C, mode équivalent) devrait ouvrir à f/0,92
  fireEvent.change(curseur('a', 'nettete.aperture'), { target: { value: '3' } });
  const r = derive(selectInput({ ...etatEquivApsc, a: { ...etatEquivApsc.a, N: Math.pow(2, 3 / 6) } }));
  expect(r.b.belowF1).toBe(true);
  expect(within(cartes('b')).getByText(norm(s.belowF1(r.b.N)))).toBeInTheDocument();
  expect(within(cartes('a')).queryByText(norm(s.belowF1(r.a.N)))).not.toBeInTheDocument();
});

test('capteur personnalisé : deux champs largeur/hauteur, bornés', async () => {
  const user = monter();
  const g = within(reglages('a'));
  expect(g.queryByRole('spinbutton')).not.toBeInTheDocument();
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.sensor') }), 'custom');
  const w = g.getByRole('spinbutton', { name: t('gear.customW') });
  const h = g.getByRole('spinbutton', { name: t('gear.customH') });
  for (const el of [w, h]) {
    expect(el).toHaveAttribute('min', '1');
    expect(el).toHaveAttribute('max', '100');
    expect(el).toHaveAttribute('step', '0.1');
  }
  expect(w).toHaveValue(36);
  fireEvent.change(w, { target: { value: '500' } });
  fireEvent.blur(w);
  expect(w).toHaveValue(100);
  fireEvent.change(h, { target: { value: '0' } });
  fireEvent.blur(h);
  expect(h).toHaveValue(1);
  fireEvent.change(h, { target: { value: '15.6' } });
  expect(h).toHaveValue(15.6);
});

test('choisir un boîtier restreint la liste des objectifs', async () => {
  const user = monter();
  const cam = CAMERAS.find((c) => c.id === 'dji-air3s')!;
  const g = within(reglages('a'));
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.brand') }), cam.brand);
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.camera') }), cam.id);
  const options = within(g.getByRole('combobox', { name: t('gear.lens') }))
    .getAllByRole('option')
    .map((o) => (o as HTMLOptionElement).value)
    .filter((v) => v !== '');
  expect(options).toEqual(lensesForCamera(cam).map((l) => l.id));
});

test('choisir un boîtier restreint la liste des objectifs (boîtier Sony à objectifs interchangeables)', async () => {
  const user = monter();
  const cam = CAMERAS.find((c) => c.id === 'sony-a7iv')!;
  const g = within(reglages('a'));
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.brand') }), cam.brand);
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.camera') }), cam.id);
  const options = within(g.getByRole('combobox', { name: t('gear.lens') }))
    .getAllByRole('option')
    .map((o) => (o as HTMLOptionElement).value)
    .filter((v) => v !== '');
  const attendus = lensesForCamera(cam).map((l) => l.id);
  expect(options).toEqual(attendus);
  // Monture E seulement : ni objectifs d'une autre marque de monture, ni objectifs intégrés de drone
  expect(attendus.length).toBeGreaterThan(5);
  expect(options.some((id) => id.startsWith('fx:'))).toBe(false);
});

test('curseur de distance : sans graduation 30 m ; en impérial, graduations à deux chiffres', async () => {
  const user = monter();
  const graduations = () =>
    [...screen.getByRole('slider', { name: t('nettete.dist') }).parentElement!.querySelectorAll('.nt-grad-tick')].map(
      (n) => norm(n.textContent ?? ''),
    );
  expect(graduations()).toEqual(['0,5 m', '1 m', '2 m', '5 m', '10 m', '∞']);
  await user.click(screen.getByRole('button', { name: 'impérial' }));
  expect(graduations()).toEqual(['1,6 ft', '3,3 ft', '6,6 ft', '16 ft', '33 ft', '∞']);
});

test('#root étroit (< 752 px) : scène, réglages de la colonne affichée, cartes, schéma, préréglages (ordre du DOM)', async () => {
  const restaurer = racineDeLargeur(700);
  try {
    const user = monter();
    const ordre = [
      screen.getByRole('combobox', { name: t('nettete.subject') }),
      reglages('a'),
      screen.getByRole('combobox', { name: t('nettete.mode.label') }),
      cartes('a'),
      screen.getByRole('slider', { name: t('diagram.subject') }),
      screen.getByRole('button', { name: t('preset.tele') }),
    ];
    for (let i = 1; i < ordre.length; i++) {
      expect(ordre[i - 1].compareDocumentPosition(ordre[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // Seuls les réglages de la colonne affichée ; la bascule montre ceux de B, la barre des modes avant eux
    expect(screen.queryByRole('group', { name: t('nettete.controls.b') })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: t('nettete.scene.b') }));
    expect(screen.queryByRole('group', { name: t('nettete.controls.a') })).not.toBeInTheDocument();
    const mode = screen.getByRole('combobox', { name: t('nettete.mode.label') });
    expect(mode.compareDocumentPosition(reglages('b')) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  } finally {
    restaurer();
  }
});

test('#root de 1 248 px (mode vidéoprojecteur) : disposition bureau, ni étroite ni large', () => {
  const restaurer = racineDeLargeur(1248);
  try {
    monter();
    const racine = document.querySelector('.nettete')!;
    expect(racine).not.toHaveClass('is-wide');
    expect(racine).not.toHaveClass('is-narrow');
    expect(document.querySelector('.nt-left')).toBeInTheDocument();
  } finally {
    restaurer();
  }
});

test.each([
  [751, 'is-narrow'],
  [752, null],
  [1351, null],
  [1352, 'is-wide'],
])('frontières des dispositions : #root de %i px → %s', (largeur, classe) => {
  const restaurer = racineDeLargeur(largeur);
  try {
    monter();
    const racine = document.querySelector('.nettete')!;
    for (const c of ['is-narrow', 'is-wide']) {
      if (c === classe) expect(racine).toHaveClass(c);
      else expect(racine).not.toHaveClass(c);
    }
  } finally {
    restaurer();
  }
});

test('sans #root : disposition bureau, aucune erreur', () => {
  monter();
  const racine = document.querySelector('.nettete')!;
  expect(racine).not.toHaveClass('is-wide');
  expect(racine).not.toHaveClass('is-narrow');
});

test('bureau : schéma, cartes et réglages dans la colonne gauche, avant les préréglages', () => {
  monter();
  const gauche = document.querySelector('.nt-left')!;
  const droite = document.querySelector('.nt-right')!;
  expect(gauche).toContainElement(cartes('a'));
  expect(gauche).toContainElement(reglages('b'));
  expect(gauche).toContainElement(screen.getByRole('button', { name: t('preset.tele') }));
  expect(droite).toContainElement(screen.getByRole('combobox', { name: t('nettete.subject') }));
  expect(document.querySelector('.nt-compare')!.parentElement).toBe(gauche.parentElement);
});

test('large (#root ≥ 1 352 px) : colonnes A et B séparées, communs avant, mode au-dessus de B, préréglages et comparaison après', () => {
  const restaurer = racineDeLargeur(1400);
  try {
    monter();
    const racine = document.querySelector('.nettete')!;
    expect(racine).toHaveClass('is-wide');
    const haut = document.querySelector('.nt-common-top')!;
    const colA = document.querySelector('.nt-col-a')!;
    const colB = document.querySelector('.nt-col-b')!;
    expect(colA).toContainElement(document.querySelector('.nt-scene-a') as HTMLElement);
    expect(colA).toContainElement(cartes('a'));
    expect(colA).toContainElement(reglages('a'));
    expect(colB).toContainElement(document.querySelector('.nt-scene-b') as HTMLElement);
    expect(colB).toContainElement(cartes('b'));
    expect(colB).toContainElement(reglages('b'));
    expect(colA).not.toContainElement(reglages('b'));
    expect(colB).not.toContainElement(cartes('a'));
    expect(haut).toContainElement(screen.getByRole('slider', { name: t('diagram.subject') }));
    // Outils de scène au-dessus de A, barre des modes au-dessus de B : une seule rangée partagée
    const outils = document.querySelector('.nt-scene-tools') as HTMLElement;
    expect(outils).toContainElement(screen.getByRole('combobox', { name: t('nettete.subject') }));
    expect(outils.parentElement).toBe(racine);
    const mode = screen.getByRole('combobox', { name: t('nettete.mode.label') });
    const apres = [screen.getByRole('button', { name: t('preset.tele') }), document.querySelector('.nt-compare')!];
    // La barre des modes est lue juste avant la colonne B, qu'elle surmonte
    const suite = [haut, outils, colA, mode, colB, ...apres];
    for (let i = 1; i < suite.length; i++) {
      expect(suite[i - 1].compareDocumentPosition(suite[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    for (const n of apres) expect(racine).toContainElement(n as HTMLElement);
    expect(colA).not.toContainElement(mode);
    expect(colB).not.toContainElement(mode);
  } finally {
    restaurer();
  }
});

test('objectif de B dépassé en mode équivalent : badge hors de portée', async () => {
  const user = monter();
  const cam = CAMERAS.find((c) => c.id === 'sony-a6700')!;
  const lens = lensesForCamera(cam).find((l) => l.name === 'E 16-55mm F2.8 G')!;
  const g = within(reglages('b'));
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'equiv');
  expect(within(cartes('b')).queryByText(t('nettete.badge.outOfLens'))).not.toBeInTheDocument();
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.brand') }), cam.brand);
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.camera') }), cam.id);
  await user.selectOptions(g.getByRole('combobox', { name: t('gear.lens') }), lens.id);
  // A plein format 50 mm f/1,8 : B (APS-C) devrait ouvrir à f/1,2, au-delà du f/2,8 de l'objectif
  expect(within(cartes('b')).getByText(t('nettete.badge.outOfLens'))).toBeInTheDocument();
  expect(within(cartes('a')).queryByText(t('nettete.badge.outOfLens'))).not.toBeInTheDocument();
  // Mode libre : B reprend ses propres réglages, bornés par l'objectif ; plus de badge
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'libre');
  expect(within(cartes('b')).queryByText(t('nettete.badge.outOfLens'))).not.toBeInTheDocument();
});

test('la phrase de lecture de A est celle de Sentences.read', () => {
  monter();
  const r = derive(selectInput(initialState));
  expect(screen.getByText(norm(s.read(r.a, r.b, initialState.mode)))).toBeInTheDocument();
  expect(norm(document.querySelector('.nt-compare')!.textContent ?? '')).toContain(norm(s.compare(r.a, r.b, initialState.mode)));
});

test('cartes : pas d’écart pour A, B à 0 IL en même cadrage, aucun badge d’exposition', () => {
  monter();
  expect(cartes('a').querySelectorAll('dt')).toHaveLength(4);
  expect(valeur('b', 'nettete.card.exposureB')).toBe(`0${NBSP}IL`);
  for (const col of ['a', 'b'] as const) expect(cartes(col).querySelector('.nt-badge')).toBeNull();
});

test('carte « Écart avec A » : B (APS-C, mode équivalent) reçoit l’écart d’ouverture réelle', async () => {
  const user = monter();
  await passerEnEquivApsc(user);
  const r = derive(selectInput(etatEquivApsc));
  expect(valeur('b', 'nettete.card.exposureB')).toBe(s.exposureDelta(2 * Math.log2(r.a.N / r.b.N)));
});

test('mode équivalent, B Micro 4/3 (f/1,4) : mêmes vitesse et ISO qu’A, B à +2 IL, même luminosité', async () => {
  vi.mocked(support.webglAvailable).mockReturnValue(true);
  try {
    const user = monter();
    await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'equiv');
    // galerie, IL 12 : A et B à 1/500 s et ISO 100 ; B, 2 IL plus ouvert, reçoit 2 IL de plus
    expect(valeur('b', 'nettete.card.exposureB')).toBe(`+2${NBSP}IL`);
    await user.click(screen.getByRole('button', { name: t('viewfinder.toggle') }));
    for (const id of ['A', 'B']) {
      const texte = norm(screen.getByRole('group', { name: `Viseur de ${id}` }).textContent ?? '');
      expect(texte).toContain(norm(`1/500${NBSP}s`));
      expect(texte).toContain(norm(`ISO${NBSP}100`));
    }
    const viseurA = screen.getByRole('group', { name: 'Viseur de A' });
    const viseurB = screen.getByRole('group', { name: 'Viseur de B' });
    expect(within(viseurA).getByRole('img', { name: `Indicateur d’exposition : 0${NBSP}IL` })).toBeInTheDocument();
    expect(within(viseurB).getByRole('img', { name: `Indicateur d’exposition : +2${NBSP}IL` })).toBeInTheDocument();
    const expositions = (await screen.findAllByText('pick-scene')).map((b) => b.getAttribute('data-exposure'));
    expect(expositions).toHaveLength(2);
    expect(expositions[1]).toBe(expositions[0]);
  } finally {
    vi.mocked(support.webglAvailable).mockReturnValue(false);
  }
});

test('passer du décor « galerie » à « parc » change l’ISO du viseur de A', async () => {
  const user = monter();
  await user.click(screen.getByRole('button', { name: t('viewfinder.toggle') }));
  const iso = () => (screen.getByRole('group', { name: 'Viseur de A' }).textContent ?? '').match(/ISO\s*\d+/)?.[0];
  const avant = iso();
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.decor') }), 'parc');
  expect(iso()).toBeDefined();
  expect(iso()).not.toBe(avant);
});

test('bouton Viseur : deux groupes « Viseur de A » et « Viseur de B » sur bureau', async () => {
  const user = monter();
  expect(screen.queryAllByRole('group', { name: /Viseur de/ })).toHaveLength(0);
  const bouton = screen.getByRole('button', { name: t('viewfinder.toggle') });
  expect(bouton).toHaveAttribute('aria-pressed', 'false');
  await user.click(bouton);
  expect(bouton).toHaveAttribute('aria-pressed', 'true');
  const groupes = screen.getAllByRole('group', { name: /Viseur de/ });
  expect(groupes.map((g) => g.getAttribute('aria-label'))).toEqual(['Viseur de A', 'Viseur de B']);
});

test('bouton Zone nette : coupé par défaut, bascule', async () => {
  const user = monter();
  const bouton = screen.getByRole('button', { name: t('zone.toggle') });
  expect(bouton).toHaveAttribute('aria-pressed', 'false');
  await user.click(bouton);
  expect(bouton).toHaveAttribute('aria-pressed', 'true');
});

test('Zone nette : chaque scène reçoit les limites de sa colonne', async () => {
  const spy = vi.spyOn(support, 'webglAvailable').mockReturnValue(true);
  try {
    const user = monter();
    const zones = async () => (await screen.findAllByText('pick-scene')).map((b) => b.getAttribute('data-zone'));
    expect(await zones()).toEqual(['null', 'null']);
    await user.click(screen.getByRole('button', { name: t('zone.toggle') }));
    const r = derive(selectInput(initialState));
    // JSON.stringify transforme Infinity en null
    const attendu = (c: { near: number; far: number }) => ({ near: c.near, far: Number.isFinite(c.far) ? c.far : null });
    const recues = (await zones()).map((z) => JSON.parse(z!));
    expect(recues).toEqual([attendu(r.a), attendu(r.b)]);
    expect(recues[0]).not.toEqual(recues[1]);
  } finally {
    spy.mockRestore();
  }
});

test('WebGL indisponible : le viseur est quand même rendu', async () => {
  const spy = vi.spyOn(support, 'webglAvailable').mockReturnValue(false);
  try {
    const user = monter();
    await user.click(screen.getByRole('button', { name: t('viewfinder.toggle') }));
    expect(screen.getAllByRole('group', { name: /Viseur de/ })).toHaveLength(2);
  } finally {
    spy.mockRestore();
  }
});

test('mode équivalent : la phrase de comparaison précise « pas pour l\'exposition »', async () => {
  const user = monter();
  await passerEnEquivApsc(user);
  expect(document.querySelector('.nt-compare')!.textContent).toContain('pas pour l\'exposition');
});

test('mode « même focale réelle », capteurs identiques : pas de phrase sur l\'exposition', async () => {
  const user = monter();
  await user.selectOptions(screen.getByRole('combobox', { name: t('nettete.mode.label') }), 'focal');
  await user.selectOptions(within(reglages('b')).getByRole('combobox', { name: t('gear.sensor') }), initialState.a.sensorId);
  expect(document.querySelector('.nt-compare')!.textContent).not.toContain('pas pour l\'exposition');
});

test("clic dans l'image de B : 9 m depuis B moins le recul de 1 m donnent 8 m pour A, le sujet restant à 1 m", async () => {
  vi.mocked(support.webglAvailable).mockReturnValue(true);
  try {
    const user = monter();
    const boutons = await screen.findAllByRole('button', { name: 'pick-scene' });
    expect(boutons).toHaveLength(2);
    await user.click(boutons[1]);
    const sortie = screen.getByRole('slider', { name: t('nettete.dist') }).parentElement!.querySelector('output')!;
    expect(norm(sortie.textContent ?? '')).toBe(norm(makeFormat(fr.tag, 'metric').fmtDist(8)));
    // le sujet est resté à 1 m : la scène de B est cadrée à 1 m × k
    expect(screen.getByRole('slider', { name: t('diagram.subject') })).toHaveAttribute(
      'aria-valuetext',
      makeFormat(fr.tag, 'metric').fmtDist(1),
    );
  } finally {
    vi.mocked(support.webglAvailable).mockReturnValue(false);
  }
});

test('préréglage « Portrait 85 mm » : étiquette Portrait sur A', async () => {
  const user = monter();
  await user.click(screen.getByRole('button', { name: t('preset.portrait') }));
  expect(within(cartes('a')).getByText(t('usecase.portrait'))).toBeInTheDocument();
});

test('aucun panneau de réalisme ni curseur de vitesse ou d’ISO dans l’onglet', () => {
  monter();
  expect(document.querySelector('details')).toBeNull();
  // B n'a plus que ses curseurs de focale et d'ouverture
  expect(within(reglages('b')).getAllByRole('slider')).toHaveLength(2);
});

test('réglages de la loupe : grossissement × 3 et zone nette cochée par défaut, mémorisés', async () => {
  localStorage.clear();
  const user = monter();
  const groupe = screen.getByRole('group', { name: t('loupe.zoom') });
  const bouton = (nom: string) => within(groupe).getByRole('button', { name: nom });
  expect(bouton('× 3')).toHaveAttribute('aria-pressed', 'true');
  const zone = screen.getByRole('checkbox', { name: t('loupe.zone') });
  expect(zone).toBeChecked();
  await user.click(bouton('× 10'));
  await user.click(zone);
  expect(bouton('× 10')).toHaveAttribute('aria-pressed', 'true');
  expect(bouton('× 3')).toHaveAttribute('aria-pressed', 'false');
  expect(zone).not.toBeChecked();
  expect(localStorage.getItem('dof-loupe-zoom')).toBe('10');
  expect(localStorage.getItem('dof-loupe-zone')).toBe('off');
  localStorage.clear();
});
