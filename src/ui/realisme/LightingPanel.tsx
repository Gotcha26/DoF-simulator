/* Panneau Éclairage : luminosité (IL) et température de couleur de la scène. */
import { useId, type JSX } from 'react';
import { EV_RANGE, KELVIN_RANGE, type ExposureSettings } from '../../core/exposure-model';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';

export function LightingPanel(p: {
  settings: ExposureSettings;
  decorEv: number;
  decorKelvin: number;
  onPatch(patch: Partial<ExposureSettings>): void;
}): JSX.Element {
  const { t, fmt } = useI18n();
  const evId = useId();
  const kId = useId();
  const ev = p.settings.sceneEv ?? p.decorEv;
  const kelvin = p.settings.kelvin ?? p.decorKelvin;
  return (
    <div className="rl-body">
      <div className="rl-field">
        <label htmlFor={evId}>{t('lighting.ev')}</label>
        <div className="rl-range">
          <input
            id={evId}
            type="range"
            min={EV_RANGE[0]}
            max={EV_RANGE[1]}
            step={1 / 3}
            value={ev}
            onChange={(e) => p.onPatch({ sceneEv: Number(e.currentTarget.value) })}
          />
          <output htmlFor={evId}>{`${fmt.fmt(ev, 3)}${NBSP}${t('unit.il')}`}</output>
        </div>
      </div>
      <div className="rl-field">
        <label htmlFor={kId}>{t('lighting.kelvin')}</label>
        <div className="rl-range">
          <input
            id={kId}
            type="range"
            min={KELVIN_RANGE[0]}
            max={KELVIN_RANGE[1]}
            step={100}
            value={kelvin}
            onChange={(e) => p.onPatch({ kelvin: Number(e.currentTarget.value) })}
          />
          <output htmlFor={kId}>{`${Math.round(kelvin)}${NBSP}${t('unit.k')}`}</output>
        </div>
      </div>
      <button
        type="button"
        className="nt-btn"
        title={t('lighting.reset')}
        onClick={() => p.onPatch({ sceneEv: null, kelvin: null })}
      >
        {t('lighting.fromDecor')}
      </button>
    </div>
  );
}
