/* =====================================================================
   Réglages d'une colonne (matériel, focale, ouverture, hyperfocale) et
   barre des modes de B placée entre les deux colonnes.
   ===================================================================== */
import { useId, type JSX, type ReactNode } from 'react';
import { focalRange, minAperture, type ColState } from '../../core/gear';
import { AP_STOPS, nearestFocalIndex, nearestStopIndex, type Column, type Mode } from '../../core/nettete';
import { EQ_FOCALS } from '../../core/sensors';
import { CAMERAS, lensesForCamera } from '../../data/gear';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';
import type { StringKey } from '../../i18n/types';
import { GearPicker } from './GearPicker';
import { GradSlider, type GradStep } from './GradSlider';

// Paliers d'équivalent gradués (sans objectif)
const MAJOR_EQ = [24, 50, 85, 200];
const LENS_STEPS = 20;
export const MODES: Mode[] = ['equiv', 'focal', 'cadrage', 'libre'];

// Focales réelles d'un zoom : 20 crans géométriques, arrondis au mm (au dixième sous 10 mm), extrémités exactes
function lensFocals(min: number, max: number): number[] {
  if (!(max > min)) return [min];
  const out: number[] = [];
  for (let k = 0; k < LENS_STEPS; k++) {
    const raw = min * Math.pow(max / min, k / (LENS_STEPS - 1));
    const v = k === 0 ? min : k === LENS_STEPS - 1 ? max : raw >= 10 ? Math.round(raw) : Math.round(raw * 10) / 10;
    if (out[out.length - 1] !== v) out.push(v);
  }
  return out;
}

// Tolérance du premier cran d'ouverture : les crans exacts (2^(k/6)) diffèrent jusqu'à 1 % des valeurs
// de convention (f/1,8 = 1,78) ; un objectif f/1,8 doit commencer à ce cran, un f/4,2 à f/4,5 et non f/4
const STOP_TOLERANCE = 0.98;

/** Premier cran d'ouverture qui n'ouvre pas plus que l'objectif (arrondi vers le haut, aux conventions près). */
export function firstStopIndex(minAp: number): number {
  const i = AP_STOPS.findIndex((v) => v >= minAp * STOP_TOLERANCE);
  return i < 0 ? AP_STOPS.length - 1 : i;
}

// Cran le plus proche (en rapport) d'une valeur
const nearest = (values: number[], x: number): number =>
  values.reduce((best, v, i) => (Math.abs(Math.log(v / x)) < Math.abs(Math.log(values[best] / x)) ? i : best), 0);

export function ColumnControls(p: {
  id: 'a' | 'b';
  state: ColState;
  col: Column;
  follows: boolean; // B asservi à A (modes autres que « libre ») : curseurs désactivés
  onPatch(patch: Partial<ColState>): void;
  onHyperfocal(): void;
  /** Réglages supplémentaires de la colonne (vitesse et ISO de B), avant le bouton hyperfocale. */
  children?: ReactNode;
}): JSX.Element {
  const { t, format, fmt } = useI18n();
  const { state, col } = p;
  const mm = (v: number): string => `${fmt.fmt(v)}${NBSP}${t('unit.mm')}`;
  const isFF = Math.abs(col.crop - 1) < 1e-6;
  const eq = (v: number): string => format('nettete.eq', { mm: mm(v) });

  // --- Focale ---
  const range = focalRange(state);
  let focalSteps: GradStep[];
  let focalIndex: number;
  let onFocal: (i: number) => void;
  if (!range) {
    focalSteps = EQ_FOCALS.map((v) => ({ value: v, label: isFF ? mm(v) : eq(v), major: MAJOR_EQ.includes(v) }));
    focalIndex = nearestFocalIndex(col.fEq);
    onFocal = (i) => p.onPatch({ fEq: EQ_FOCALS[i] });
  } else {
    const focals = lensFocals(range.min, range.max);
    focalSteps = focals.map((v, k) => ({ value: v, label: mm(v), major: k % 5 === 0 || k === focals.length - 1 }));
    focalIndex = nearest(focals, col.f);
    onFocal = (i) => p.onPatch({ fEq: focals[i] * col.crop });
  }
  const focalText = isFF ? mm(col.f) : format('nettete.focalWithEq', { mm: mm(col.f), eq: mm(col.fEq) });

  // --- Ouverture : crans au tiers de stop, à partir de la plus grande ouverture permise ---
  const start = firstStopIndex(minAperture(state, col.f));
  const apSteps: GradStep[] = AP_STOPS.slice(start).map((v, j) => ({
    value: v,
    label: fmt.fmtAperture(v),
    major: (start + j) % 6 === 0,
  }));
  const cam = CAMERAS.find((c) => c.id === state.cameraId);
  const fixedAperture = lensesForCamera(cam).find((l) => l.id === state.lensId)?.fixedAperture ?? false;

  return (
    <section
      className={`nt-controls nt-controls-${p.id}`}
      role="group"
      aria-label={t(p.id === 'a' ? 'nettete.controls.a' : 'nettete.controls.b')}
    >
      <h2 className="nt-controls-title">
        <span className="nt-tag">{t(p.id === 'a' ? 'nettete.colA' : 'nettete.colB')}</span>
      </h2>
      <GearPicker col={state} onPatch={p.onPatch} />
      <GradSlider
        label={t('nettete.focal')}
        steps={focalSteps}
        index={focalIndex}
        onIndex={onFocal}
        disabled={p.follows || focalSteps.length < 2}
        current={focalText}
      />
      <GradSlider
        label={t('nettete.aperture')}
        steps={apSteps}
        index={nearestStopIndex(col.N) - start}
        onIndex={(j) => p.onPatch({ N: AP_STOPS[start + j] })}
        disabled={p.follows || fixedAperture}
        current={fmt.fmtAperture(col.N)}
      />
      {p.children}
      <button type="button" className="nt-btn" onClick={p.onHyperfocal}>
        {t('nettete.hyperfocal')}
      </button>
    </section>
  );
}

/** Mode de B et interversion des colonnes, entre les réglages de A et de B. */
export function ModeBar({ mode, onMode, onSwap }: { mode: Mode; onMode(m: Mode): void; onSwap(): void }): JSX.Element {
  const { t } = useI18n();
  const id = useId();
  return (
    <div className="nt-mode-bar">
      <span className="nt-field">
        <label htmlFor={id}>{t('nettete.mode.label')}</label>
        <select id={id} value={mode} onChange={(e) => onMode(e.currentTarget.value as Mode)}>
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t(`nettete.mode.${m}` as StringKey)}
            </option>
          ))}
        </select>
      </span>
      <button type="button" className="nt-btn" onClick={onSwap}>
        {t('nettete.swap')}
      </button>
    </div>
  );
}
