import { describe, expect, test } from 'vitest';
import { strings as en } from '../i18n/en/strings';
import { strings as fr } from '../i18n/fr/strings';
import { initialState } from '../state/store';
import { CREDITS, DECORS, MAX_SUBJECT_DIST, SUBJECTS, renderDistance } from './catalog';

describe('sujets détaillés', () => {
  test('Washington : sujet déclaré, libellé et crédit CC0', () => {
    const s = SUBJECTS.find((x) => x.id === 'washington');
    expect(s).toBeDefined();
    expect(s!.labelKey).toBe('subject.washington');
    expect(s!.minDist).toBeGreaterThanOrEqual(0.5);
    const c = CREDITS.find((x) => x.name === 'George Washington Bust (NPG.70.4)');
    expect(c).toBeDefined();
    expect(c!.licence).toBe('CC0');
    expect(c!.url).toBe('https://sketchfab.com/3d-models/george-washington-bust-23630d35f855409e9c00c810b1416c71');
  });

  test('Washington (Houdon) : sujet déclaré, libellé et crédit CC0', () => {
    const s = SUBJECTS.find((x) => x.id === 'houdon');
    expect(s).toBeDefined();
    expect(s!.labelKey).toBe('subject.houdon');
    expect(s!.minDist).toBeGreaterThanOrEqual(0.4);
    expect(fr['subject.houdon']).toBe('Buste de Washington (Houdon)');
    expect(en['subject.houdon']).toBe('Washington bust (Houdon)');
    expect(fr['subject.washington']).toBe('Buste à l\'antique (Ceracchi)');
    expect(en['subject.washington']).toBe('Antique-style bust (Ceracchi)');
    const c = CREDITS.find((x) => x.name === 'George Washington (NPG.78.1), Jean-Antoine Houdon');
    expect(c).toBeDefined();
    expect(c!.author).toBe('Smithsonian Institution (National Portrait Gallery)');
    expect(c!.licence).toBe('CC0');
    expect(c!.url).toBe('https://3d.si.edu/object/3d/george-washington:ff28cb3a-ad00-43b3-a928-fa61ab0a288f');
  });

  test('Portrait : sujet déclaré, libellé et crédit CC BY 4.0', () => {
    const s = SUBJECTS.find((x) => x.id === 'portrait');
    expect(s).toBeDefined();
    expect(s!.labelKey).toBe('subject.portrait');
    expect(s!.minDist).toBeGreaterThanOrEqual(0.4);
    const c = CREDITS.find((x) => x.name === 'Photogrammetry Headscan - Jon Tojek - 2022');
    expect(c).toBeDefined();
    expect(c!.licence).toBe('CC BY 4.0');
    expect(c!.licenceUrl).toBe('https://creativecommons.org/licenses/by/4.0/');
    expect(c!.url).toBe('https://skfb.ly/owxt7');
  });

  test('Portrait : le crédit signale la modification (CC BY 4.0), en français et en anglais', () => {
    const c = CREDITS.find((x) => x.name === 'Photogrammetry Headscan - Jon Tojek - 2022');
    expect(c!.authorNoteKey).toBe('credits.portraitModified');
    expect(fr['credits.portraitModified']).toBe('textures converties en JPEG');
    expect(en['credits.portraitModified']).toBe('textures converted to JPEG');
  });

  test('Rhéteur : sujet déclaré, libellés et distance minimale', () => {
    const s = SUBJECTS.find((x) => x.id === 'rheteur');
    expect(s).toBeDefined();
    expect(s!.labelKey).toBe('subject.rheteur');
    expect(s!.minDist).toBeGreaterThanOrEqual(0.4);
    expect(fr['subject.rheteur']).toBe('Buste de rhéteur');
    expect(en['subject.rheteur']).toBe('Rhetorician bust');
  });

  test('Rhéteur : crédit CC BY-NC-SA 4.0, modification et licence de la version modifiée signalées', () => {
    const c = CREDITS.find((x) => x.name === 'Bust of a rhetorician');
    expect(c).toBeDefined();
    expect(c!.author).toBe('Geoffrey Marchal');
    expect(c!.licence).toBe('CC BY-NC-SA 4.0');
    expect(c!.licenceUrl).toBe('https://creativecommons.org/licenses/by-nc-sa/4.0/');
    expect(c!.url).toBe('https://skfb.ly/6rxZ8');
    expect(c!.authorNoteKey).toBe('credits.rheteurModified');
    expect(fr['credits.rheteurModified']).toBe(
      'textures réduites de 8192 à 4096 px et réorganisées, version modifiée diffusée sous la même licence',
    );
    expect(en['credits.rheteurModified']).toBe(
      'textures reduced from 8192 to 4096 px and repacked, modified version shared under the same licence',
    );
  });
});

describe('décors : lumière de référence', () => {
  test.each(Object.entries(DECORS))('%s : ev dans [0 ; 16], kelvin dans [2 500 ; 10 000]', (_id, d) => {
    expect(d.ev).toBeGreaterThanOrEqual(0);
    expect(d.ev).toBeLessThanOrEqual(16);
    expect(d.kelvin).toBeGreaterThanOrEqual(2500);
    expect(d.kelvin).toBeLessThanOrEqual(10000);
  });
});

describe('décors', () => {
  test('galerie : lumière et libellés', () => {
    expect(DECORS.galerie).toMatchObject({ ev: 12, kelvin: 5200 });
    expect(fr[DECORS.galerie.labelKey]).toBe('Galerie de sculptures');
    expect(en[DECORS.galerie.labelKey]).toBe('Sculpture gallery');
  });

  test('parc : lumière et libellés', () => {
    expect(DECORS.parc).toMatchObject({ ev: 9, kelvin: 4000 });
    expect(fr[DECORS.parc.labelKey]).toBe('Parc en automne');
    expect(en[DECORS.parc.labelKey]).toBe('Autumn park');
  });

  test('galerie en premier et par défaut, puis parc', () => {
    expect(Object.keys(DECORS)).toEqual(['galerie', 'parc']);
    expect(initialState.decor).toBe('galerie');
  });
});

describe('renderDistance', () => {
  test.each(SUBJECTS.map((s) => [s.id, s.minDist] as const))(
    'sous la distance minimale : %s rendu à %s m',
    (id, minDist) => {
      expect(renderDistance(id, 0.3)).toBe(minDist);
      expect(renderDistance(id, minDist / 2)).toBe(minDist);
    },
  );

  test('2 m : inchangé', () => {
    expect(renderDistance('buste', 2)).toBe(2);
  });

  test('au-delà de 40 m, ou à l\'infini : 40 m', () => {
    expect(MAX_SUBJECT_DIST).toBe(40);
    expect(renderDistance('buste', 100)).toBe(40);
    expect(renderDistance('echiquier', Infinity)).toBe(40);
  });

  test('NaN : distance minimale du sujet', () => {
    expect(renderDistance('tete', NaN)).toBe(0.4);
  });
});
