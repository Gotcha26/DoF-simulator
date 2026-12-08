import { describe, expect, test } from 'vitest';
import { SENSORS } from '../core/sensors';
import { LOCALES } from './index';
import { strings as fr } from './fr/strings';
import type { StringKey } from './types';

const clesFr = Object.keys(fr).sort();

describe.each(LOCALES.map((l) => [l.id, l] as const))('langue %s', (_id, locale) => {
  test('mêmes clés que le français', () => {
    expect(Object.keys(locale.strings).sort()).toEqual(clesFr);
  });

  test('aucune valeur vide', () => {
    for (const [cle, valeur] of Object.entries(locale.strings)) {
      expect(valeur.trim(), cle).not.toBe('');
    }
  });

  test('plus de texte du réglage de température de couleur (onglet Netteté épuré)', () => {
    expect(locale.strings).not.toHaveProperty('unit.k');
  });

  test('chaque capteur a sa désignation (phrase)', () => {
    for (const id of [...Object.keys(SENSORS), 'custom']) {
      expect(locale.strings[`sensor.${id}.phrase` as StringKey], id).toBeTruthy();
    }
  });
});

test('le français et l’anglais sont proposés', () => {
  expect(LOCALES.map((l) => l.id)).toEqual(['fr', 'en']);
});
