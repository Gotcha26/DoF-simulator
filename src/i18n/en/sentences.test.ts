import { describe, expect, test } from 'vitest';
import { SENSORS } from '../../core/sensors';
import type { ColumnSel } from '../../core/gear';
import { derive } from '../../core/nettete';
import { derive as deriveVitesse } from '../../core/vitesse';
import { NBSP, makeFormat } from '../format';
import { sentences } from './sentences';

const s = sentences(makeFormat('en-US', 'metric'));
const sel = (id: string, fEq: number, N: number): ColumnSel => ({ sensor: SENSORS[id], fEq, N });

describe('phrases en anglais', () => {
  const r = derive({ a: sel('ff', 50, 1.8), b: sel('m43', 50, 1.8), dist: 2, mode: 'equiv' });

  test('read : zone nette et ouverture avec point décimal', () => {
    const txt = s.read(r.a, r.b, 'equiv');
    expect(txt).toContain('sharp from');
    expect(txt).toContain('f/1.8');
  });

  test('compare en mode équivalent parle de profondeur de champ', () => {
    expect(s.compare(r.a, r.b, 'equiv')).toContain('depth of field');
  });

  test('compare en cadrage, sujet détaché de la mise au point : deux facteurs, pas de conclusion', () => {
    const d = derive({ a: sel('ff', 50, 2.8), b: sel('m43', 50, 2.8), dist: 8, subjectDist: 1, mode: 'cadrage' });
    const txt = s.compare(d.a, d.b, 'cadrage');
    expect(txt).toContain('1.1 times greater');
    expect(txt).toContain('2 times smaller');
    expect(txt).not.toContain('times longer');
  });

  test('exposureDelta : EV, signe moins typographique', () => {
    expect(s.exposureDelta(-2)).toBe(`−2${NBSP}EV`);
  });

  test('exposureStops : crans au tiers d’IL, en EV', () => {
    expect(s.exposureStops(0)).toBe(`0${NBSP}EV`);
    expect(s.exposureStops(-4 / 3)).toBe(`−1${NBSP}1/3${NBSP}EV`);
    expect(s.exposureStops(2 / 3)).toBe(`+2/3${NBSP}EV`);
    expect(s.exposureStops(0.7)).toBe(`+0.7${NBSP}EV`);
  });

  test('correctionValue et exposureCompare avec correction de B', () => {
    expect(s.correctionValue(-2, 1531, null)).toBe(`−2${NBSP}EV → ISO${NBSP}1600`);
    const d = derive({ a: sel('ff', 50, 2.8), b: sel('m43', 50, 2.8), dist: 3, mode: 'equiv' });
    expect(s.exposureCompare(d.a, d.b, 0, 2, -2).replace(/\s/g, ' ')).toContain('compensation');
  });

  test('vitesseRead : non vide, sans « undefined »', () => {
    const txt = s.vitesseRead(deriveVitesse({ f: 50, t: 1 / 125, vKmh: 50 }));
    expect(txt.length).toBeGreaterThan(0);
    expect(txt).not.toContain('undefined');
  });
});
