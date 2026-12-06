/* =====================================================================
   Réglages d'une colonne (matériel, focale, ouverture, hyperfocale) et
   barre des modes de B placée entre les deux colonnes.
   ===================================================================== */
import { useId, type JSX } from 'react';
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
}): JSX.Element {
  const { t, fmt } = useI18n();
  const { state, col } = p;
  const mm = (v: number): string => `${fmt.fmt(v)}${NBSP}${t('unit.mm')}`;
  const isFF = Math.abs(col.crop - 1) < 1e-6;
  const eq = (v: number): string => `${t('nettete.eq')}${NBSP}${mm(v)}`;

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
  const focalText = isFF ? mm(col.f) : `${mm(col.f)} (${eq(col.fEq)})`;

  // --- Ouverture : crans au tiers de stop, à partir de la plus grande ouverture permise ---
  const start = nearestStopIndex(minAperture(state, col.f));
  const apSteps: GradStep[] = AP_STOPS.slice(start).map((v, j) => ({
    value: v,
    label: fmt.fmtAperture(v),
    major: (start + j) % 6 === 0,
  }));
  const cam = CAMERAS.find((c) => c.id === state.cameraId);
  const fixedAperture = lensesForCamera(cam).find((l) => l.id === state.lensId)?.fixedAperture ?? false;

  return (
    <section
      className={`column-controls controls-${p.id}`}
      role="group"
      aria-label={t(p.id === 'a' ? 'nettete.controls.a' : 'nettete.controls.b')}
    >
      <h2 className="controls-title">
        <span className="col-tag">{t(p.id === 'a' ? 'nettete.colA' : 'nettete.colB')}</span>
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
      <button type="button" className="btn" onClick={p.onHyperfocal}>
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
    <div className="mode-bar">
      <span className="field">
        <label htmlFor={id}>{t('nettete.mode.label')}</label>
        <select id={id} value={mode} onChange={(e) => onMode(e.currentTarget.value as Mode)}>
          {MODES.map((m) => (
            <option key={m} value={m}>
              {t(`nettete.mode.${m}` as StringKey)}
            </option>
          ))}
        </select>
      </span>
      <button type="button" className="btn" onClick={onSwap}>
        {t('nettete.swap')}
      </button>
    </div>
  );
}
