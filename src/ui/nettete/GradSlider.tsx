/* =====================================================================
   Curseur gradué : un vrai input[type=range] sur des crans discrets,
   le libellé du cran courant et une graduation par cran « major ».
   ===================================================================== */
import { useId, type JSX } from 'react';

export interface GradStep {
  value: number;
  label: string;
  major?: boolean;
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

  return (
    <div className={`grad-slider${disabled ? ' is-disabled' : ''}`}>
      <div className="grad-head">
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
      <div className="grad-ticks" aria-hidden="true">
        {steps.map((s, k) =>
          s.major ? (
            <span key={k} className="grad-tick" style={{ left: pos(k) }}>
              {s.label}
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}
