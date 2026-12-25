/* Réglages de la loupe, en bas de l'écran Netteté. */
import { useId, type JSX } from 'react';
import { useI18n } from '../../i18n';
import { LENS_ZOOMS } from '../../render/lens';
import type { LoupeChoix } from './useLoupeSettings';

export function LoupeSettings({ zoom, showZone, setZoom, setShowZone }: LoupeChoix): JSX.Element {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <section className="nt-loupe-settings" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('loupe.title')}</h2>
      <div className="nt-loupe-zooms" role="group" aria-label={t('loupe.zoom')}>
        {LENS_ZOOMS.map((z) => (
          <button key={z} type="button" className="nt-btn" aria-pressed={zoom === z} onClick={() => setZoom(z)}>
            {`× ${z}`}
          </button>
        ))}
      </div>
      <label className="nt-loupe-zone">
        <input type="checkbox" checked={showZone} onChange={(e) => setShowZone(e.currentTarget.checked)} />
        {t('loupe.zone')}
      </label>
    </section>
  );
}
