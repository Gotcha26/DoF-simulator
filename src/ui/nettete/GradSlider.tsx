/* =====================================================================
   Curseur gradué : un vrai input[type=range] sur des crans discrets,
   le libellé du cran courant et une graduation par cran « major ».
   ===================================================================== */
import { useId, type JSX } from 'react';

export interface GradStep {
  value: number;
  label: string;
  major?: boolean;
  /** Libellé de graduation, s'il diffère de `label` (ex. impérial abrégé à deux chiffres) */
  tick?: string;
}

export interface GradSliderProps {
  label: string;
  steps: GradStep[];
  index: number;
  onIndex(i: number): void;
  disabled?: boolean;
  /** Valeur exacte affichée à la place du libellé du cran (ex. réglage asservi entre deux crans) */
  current?: string;
}

export function GradSlider({ label, steps, index, onIndex, disabled, current }: GradSliderProps): JSX.Element {
  const id = useId();
  const last = Math.max(0, steps.length - 1);
  const i = Math.min(last, Math.max(0, Math.round(index)));
  const text = current ?? steps[i]?.label ?? '';
  // Position en % d'un cran le long de la piste
  const pos = (k: number): string => `${last === 0 ? 0 : (k / last) * 100}%`;
  // Graduations aux extrémités : alignées sur le bord de la piste au lieu d'être centrées (pas de débordement)
  const edge = (k: number): string => (k === 0 ? ' is-first' : k === last ? ' is-last' : '');

  return (
    <div className={`nt-grad${disabled ? ' is-disabled' : ''}`}>
      <div className="nt-grad-head">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id}>{text}</output>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={last}
        step={1}
        value={i}
        disabled={disabled}
        aria-valuetext={text}
        onChange={(e) => onIndex(Number(e.currentTarget.value))}
      />
      <div className="nt-grad-ticks" aria-hidden="true">
        {steps.map((s, k) =>
          s.major ? (
            <span key={k} className={`nt-grad-tick${edge(k)}`} style={{ left: pos(k) }}>
              {s.tick ?? s.label}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
