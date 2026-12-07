import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { sentences as sentencesEn } from './en/sentences';
import { strings as stringsEn } from './en/strings';
import { makeFormat, type Format, type Units } from './format';
import { sentences } from './fr/sentences';
import { strings } from './fr/strings';
import type { Locale, Sentences, StringKey } from './types';

const CLE_UNITES = 'dof-units';
const CLE_LANGUE = 'dof-locale';

const FR: Locale = {
  id: 'fr',
  label: 'Français',
  tag: 'fr-FR',
  strings,
  sentences,
};

const EN: Locale = {
  id: 'en',
  label: 'English',
  tag: 'en-US',
  strings: stringsEn,
  sentences: sentencesEn,
};

// Français par défaut ; pas de détection de la langue du navigateur
export const LOCALES: Locale[] = [FR, EN];

// localStorage peut être absent ou lever une exception (navigation privée, iframe sandboxée)
function lire(cle: string): string | null {
  try {
    return localStorage.getItem(cle);
  } catch {
    return null;
  }
}

function ecrire(cle: string, valeur: string): void {
  try {
    localStorage.setItem(cle, valeur);
  } catch {
    // persistance facultative
  }
}

function unitesInitiales(): Units {
  const v = lire(CLE_UNITES);
  return v === 'imperial' || v === 'metric' ? v : 'metric';
}

function langueInitiale(): Locale {
  const v = lire(CLE_LANGUE);
  return LOCALES.find((l) => l.id === v) ?? FR;
}

/** Remplace chaque « {nom} » de `modele` par vars.nom ; un nom inconnu reste tel quel. */
export function interpolate(modele: string, vars: Record<string, string>): string {
  return modele.replace(/\{(\w+)\}/g, (tout, nom: string) => (nom in vars ? vars[nom] : tout));
}

export interface I18n {
  locale: Locale;
  locales: Locale[];
  setLocale(id: string): void;
  units: Units;
  setUnits(u: Units): void;
  t(key: StringKey): string;
  /** `t` avec substitutions : chaque « {nom} » du modèle est remplacé par vars.nom. */
  format(key: StringKey, vars: Record<string, string>): string;
  fmt: Format;
  s: Sentences;
}

const I18nContext = createContext<I18n | null>(null);

export function I18nProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(langueInitiale);
  const [units, setUnitsState] = useState<Units>(unitesInitiales);

  useEffect(() => {
    document.documentElement.lang = locale.id;
  }, [locale.id]);

  const setLocale = useCallback((id: string) => {
    const l = LOCALES.find((x) => x.id === id);
    if (!l) return;
    setLocaleState(l);
    ecrire(CLE_LANGUE, l.id);
  }, []);

  const setUnits = useCallback((u: Units) => {
    setUnitsState(u);
    ecrire(CLE_UNITES, u);
  }, []);

  const fmt = useMemo(() => makeFormat(locale.tag, units), [locale.tag, units]);

  const value = useMemo<I18n>(
    () => ({
      locale,
      locales: LOCALES,
      setLocale,
      units,
      setUnits,
      t: (key) => locale.strings[key],
      format: (key, vars) => interpolate(locale.strings[key], vars),
      fmt,
      s: locale.sentences(fmt),
    }),
    [locale, units, fmt, setLocale, setUnits],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n doit être utilisé sous <I18nProvider>');
  return ctx;
}
