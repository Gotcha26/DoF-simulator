import type { ReactNode } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, test } from 'vitest';
import { I18nProvider, interpolate, useI18n } from './index';
import { NBSP } from './format';

const wrapper = ({ children }: { children: ReactNode }) => <I18nProvider>{children}</I18nProvider>;

describe('I18nProvider', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  test("t('app.title') rend la chaîne française", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.t('app.title')).toBe(`Simulateur${NBSP}: netteté et vitesse`);
    expect(result.current.locale.id).toBe('fr');
    expect(result.current.units).toBe('metric');
  });

  test('s.read est une fonction (phrases de lecture branchées)', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(typeof result.current.s.read).toBe('function');
  });

  test("setUnits('imperial') change fmt.fmtDist", () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.fmt.fmtDist(3.048)).toBe(`3,05${NBSP}m`);
    act(() => result.current.setUnits('imperial'));
    expect(result.current.fmt.fmtDist(3.048)).toBe(`10${NBSP}ft`);
  });

  test('unités et langue persistées dans localStorage', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    act(() => result.current.setUnits('imperial'));
    act(() => result.current.setLocale('fr'));
    expect(localStorage.getItem('dof-units')).toBe('imperial');
    expect(localStorage.getItem('dof-locale')).toBe('fr');
  });

  test('relit les unités stockées et ignore les valeurs inconnues', () => {
    localStorage.setItem('dof-units', 'imperial');
    localStorage.setItem('dof-locale', 'xx');
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.units).toBe('imperial');
    expect(result.current.locale.id).toBe('fr');
  });

  test('format : t avec substitutions ; un nom inconnu reste tel quel', () => {
    const { result } = renderHook(() => useI18n(), { wrapper });
    expect(result.current.format('nettete.focalWithEq', { mm: `33${NBSP}mm`, eq: `50${NBSP}mm` })).toBe(
      `33${NBSP}mm (éq.${NBSP}50${NBSP}mm)`,
    );
    expect(interpolate('{a} et {b}', { a: '1' })).toBe('1 et {b}');
  });
});
