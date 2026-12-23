import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import i18n_js from '../../../public/tyrol/js/i18n.js?raw';
import index_html from '../../../public/tyrol/index.html?raw';

/* Dictionnaire du simulateur « Un pré au Tyrol » : script classique (IIFE sur window.SIM),
   rechargé avant chaque test pour repartir de son état initial. */
interface Dico {
  lang: string;
  units: string;
  set(p: { lang?: string; units?: string }): void;
  onChange(fn: () => void): void;
  t(key: string, vars?: Record<string, string | number>): string;
  num(x: number, d?: number): string;
  int(n: number): string;
  dec(label: string): string;
  dist(m: number): string;
  hour(h: number): string;
  TABLES: { fr: Record<string, string>; en: Record<string, string> };
  applyStatic(root?: ParentNode): void;
}

type Fenetre = { eval: (s: string) => void; SIM?: { i18n: Dico } };
const w = window as unknown as Fenetre;

function charger(): Dico {
  w.SIM = undefined;
  w.eval(i18n_js);
  return w.SIM!.i18n;
}

let I: Dico;
beforeEach(() => {
  history.replaceState(null, '', '/');
  I = charger();
});
afterEach(() => {
  vi.restoreAllMocks();
  history.replaceState(null, '', '/');
});

test('par défaut : français, métrique', () => {
  expect([I.lang, I.units]).toEqual(['fr', 'metric']);
});

test('dist métrique, forme actuelle du Tyrol', () => {
  I.set({ lang: 'fr', units: 'metric' });
  expect([0.4, 5, 12.4, 250, 1234, 2e4, Infinity].map(I.dist)).toEqual([
    '0,4 m', '5,0 m', '12 m', '250 m', '1,2 km', '∞', '∞',
  ]);
});

test('dist impérial', () => {
  I.set({ lang: 'en', units: 'imperial' });
  expect([0.2, 1.37, 12.4, 250, 1000, 5800, 2e4].map(I.dist)).toEqual([
    '8 in', '4.5 ft', '41 ft', '820 ft', '0.6 mi', '3.6 mi', '∞',
  ]);
});

test('dist impérial : l’unité se choisit sur la valeur arrondie (pas de « 12 in », « 10.0 ft », « 1000 ft »)', () => {
  I.set({ lang: 'en', units: 'imperial' });
  const ft = (x: number) => x * 0.3048;
  expect([ft(0.99), ft(0.94), ft(9.96), ft(9.94), ft(999.6), ft(999.4)].map(I.dist)).toEqual([
    '1.0 ft', '11 in', '10 ft', '9.9 ft', '0.2 mi', '999 ft',
  ]);
});

test('num, int, dec selon la langue', () => {
  I.set({ lang: 'fr' });
  expect([I.num(15, 1), I.num(39.6, 0), I.int(12345), I.dec('5,6')]).toEqual(['15,0', '40', '12\u202f345', '5,6']);
  I.set({ lang: 'en' });
  expect([I.num(15, 1), I.num(39.6, 0), I.int(12345), I.dec('5,6')]).toEqual(['15.0', '40', '12,345', '5.6']);
});

test('hour : forme actuelle en français, 12 h en anglais', () => {
  I.set({ lang: 'fr' });
  expect([7.5, 13.25, 21.55].map(I.hour)).toEqual(['7 h 30', '13 h 15', '21 h 33']);
  I.set({ lang: 'en' });
  expect([7.5, 13.25, 12, 0.5].map(I.hour)).toEqual(['7:30 am', '1:15 pm', '12:00 pm', '12:30 am']);
});

test('t : substitution, repli sur le français puis sur la clé', () => {
  I.TABLES.fr['test.vars'] = 'De {a} à {b}';
  I.TABLES.fr['test.frSeul'] = 'Seulement en français';
  I.set({ lang: 'en' });
  expect(I.t('test.vars', { a: 1, b: 'deux' })).toBe('De 1 à deux');
  expect(I.t('test.frSeul')).toBe('Seulement en français');
  expect(I.t('test.absente')).toBe('test.absente');
  delete I.TABLES.fr['test.vars'];
  delete I.TABLES.fr['test.frSeul'];
});

test('set : valeurs inconnues ignorées, abonnés notifiés seulement sur changement', () => {
  const fn = vi.fn();
  I.onChange(fn);
  I.set({ lang: 'de', units: 'parsecs' });
  expect([I.lang, I.units, fn.mock.calls.length]).toEqual(['fr', 'metric', 0]);
  I.set({ lang: 'fr' });
  expect(fn).not.toHaveBeenCalled();
  I.set({ lang: 'en' });
  expect(fn).toHaveBeenCalledTimes(1);
});

test('set : langue et titre du document suivent', () => {
  I.set({ lang: 'en' });
  expect(document.documentElement.lang).toBe('en');
  expect(document.title).toBe(I.TABLES.en['page.title']);
  I.set({ lang: 'fr' });
  expect(document.documentElement.lang).toBe('fr');
  expect(document.title).toBe(I.TABLES.fr['page.title']);
});

function avecParent(): Window {
  const parent = {} as Window;
  vi.spyOn(window, 'parent', 'get').mockReturnValue(parent as Window & typeof globalThis);
  return parent;
}

test('message locale : appliqué depuis le parent, ignoré d’ailleurs', () => {
  const parent = avecParent();
  window.dispatchEvent(new MessageEvent('message', { data: { apg: 'locale', lang: 'en', units: 'imperial' }, source: null }));
  expect([I.lang, I.units]).toEqual(['fr', 'metric']);
  window.dispatchEvent(new MessageEvent('message', { data: { apg: 'locale', lang: 'en', units: 'imperial' }, source: parent as MessageEventSource }));
  expect([I.lang, I.units]).toEqual(['en', 'imperial']);
});

test('message locale partiel : seules les unités changent', () => {
  const parent = avecParent();
  window.dispatchEvent(new MessageEvent('message', { data: { apg: 'locale', units: 'imperial' }, source: parent as MessageEventSource }));
  expect([I.lang, I.units]).toEqual(['fr', 'imperial']);
});

test('message d’un autre contrat ou mal formé : ignoré sans erreur', () => {
  const parent = avecParent();
  for (const data of [null, 'texte', { apg: 'height', value: 3 }, { apg: 'locale', lang: 42 }]) {
    window.dispatchEvent(new MessageEvent('message', { data, source: parent as MessageEventSource }));
  }
  expect([I.lang, I.units]).toEqual(['fr', 'metric']);
});

test('paramètres d’adresse au chargement', () => {
  history.replaceState(null, '', '/?lang=en&units=imperial');
  I = charger();
  expect([I.lang, I.units]).toEqual(['en', 'imperial']);
});

test('paramètres d’adresse inconnus : défauts', () => {
  history.replaceState(null, '', '/?lang=xx&units=furlongs');
  I = charger();
  expect([I.lang, I.units]).toEqual(['fr', 'metric']);
});

// Corps de index.html sans ses scripts, injecté dans le document de test
function injecterPage(): void {
  const corps = /<body>([\s\S]*)<\/body>/.exec(index_html)![1].replace(/<script[\s\S]*?<\/script>/g, '');
  document.body.innerHTML = corps;
}

const MOTS_FR = /[àâçéèêëîïôûùœ]|\b(Scène|Lumière|Heure|Nuages|Viser|Matériel|Ouverture|Vitesse|Tenue|Déclencher|Planche|Ajusté|Télécharger|Programme|Manuel|Aucune|Appareil|Dézoomer|Zoomer|Photo plus|ISO mini|ISO maxi|vous|zone|champ|plan|mise au point|à)\b/;

test('index.html en anglais : plus aucun texte français', () => {
  injecterPage();
  I.set({ lang: 'en' });
  const textes: string[] = [];
  const marcheur = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = marcheur.nextNode(); n; n = marcheur.nextNode()) if (n.textContent!.trim()) textes.push(n.textContent!.trim());
  document.body.querySelectorAll('[title],[aria-label],[alt]').forEach((el) => {
    for (const a of ['title', 'aria-label', 'alt']) if (el.getAttribute(a)) textes.push(el.getAttribute(a)!);
  });
  expect(textes.filter((s) => MOTS_FR.test(s))).toEqual([]);
  document.body.innerHTML = '';
});

test('index.html : la légende d’échelle suit les unités', () => {
  injecterPage();
  I.set({ lang: 'en', units: 'imperial' });
  expect(document.getElementById('aerialScale')!.textContent).toBe(I.TABLES.en['aerial.scale.imperial']);
  I.set({ units: 'metric' });
  expect(document.getElementById('aerialScale')!.textContent).toBe(I.TABLES.en['aerial.scale.metric']);
  document.body.innerHTML = '';
});

test('index.html : retour au français, texte d’origine restitué', () => {
  injecterPage();
  const avant = document.body.innerHTML;
  I.set({ lang: 'en' });
  I.set({ lang: 'fr' });
  expect(document.body.innerHTML).toBe(avant);
  document.body.innerHTML = '';
});

test('tables FR et EN : mêmes clés', () => {
  expect(Object.keys(I.TABLES.en).sort()).toEqual(Object.keys(I.TABLES.fr).sort());
});

test('table EN : ni accent français ni « IL »', () => {
  for (const [k, v] of Object.entries(I.TABLES.en)) expect(v, k).not.toMatch(/[àâçéèêëîïôûùœ]|\bIL\b/i);
});
