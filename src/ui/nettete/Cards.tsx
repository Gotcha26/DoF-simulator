/* =====================================================================
   Cartes des chiffres clés d'une colonne : limites de netteté,
   profondeur de champ, hyperfocale, et badges d'avertissement.
   ===================================================================== */
import type { JSX } from 'react';
import type { ColExposure } from '../../core/exposure-model';
import type { Column } from '../../core/nettete';
import type { UseCase } from '../../core/use-case';
import { useI18n } from '../../i18n';
import type { StringKey } from '../../i18n/types';

export function Cards({
  id,
  col,
  capped,
  exposure,
  useCase,
  refShutter,
}: {
  id: 'a' | 'b';
  col: Column;
  capped: boolean;
  exposure: ColExposure;
  useCase: UseCase | null;
  /** Vitesse d'A : la carte de B la mentionne si la sienne a pris le relais de la correction. */
  refShutter?: number;
}): JSX.Element {
  const { t, fmt, s } = useI18n();
  const items: { key: StringKey; value: number }[] = [
    { key: 'nettete.card.near', value: col.near },
    // far = ∞ donne extent = ∞ : fmtDist l'affiche « ∞ »
    { key: 'nettete.card.extent', value: col.extent },
    { key: 'nettete.card.far', value: col.far },
    { key: 'nettete.card.hyper', value: col.hyper },
  ];
  return (
    <section className={`nt-cards nt-cards-${id}`} role="group" aria-label={t(id === 'a' ? 'nettete.cards.a' : 'nettete.cards.b')}>
      <h2 className="nt-cards-title">
        <span className="nt-tag">{t(id === 'a' ? 'nettete.colA' : 'nettete.colB')}</span>{' '}
        {t(`sensor.${col.sensor.id}.label` as StringKey)}
        {useCase && (
          <>
            {' '}
            <span className="nt-usecase">{t(`usecase.${useCase}`)}</span>
          </>
        )}
      </h2>
      <dl className="nt-cards-list">
        {items.map(({ key, value }) => (
          <div key={key} className="nt-card">
            <dt>{t(key)}</dt>
            <dd>{fmt.fmtDist(value)}</dd>
          </div>
        ))}
        <div className="nt-card">
          <dt>{t('nettete.card.exposure')}</dt>
          <dd>{s.exposureDelta(exposure.delta)}</dd>
        </div>
        {/* correction de B, toujours affichée (A n'en a jamais) : sa valeur et l'ISO, voire la vitesse,
            qui l'appliquent ; « 0 IL » quand rien n'est corrigé */}
        {id === 'b' && (
          <div className="nt-card">
            <dt>{t('nettete.card.compB')}</dt>
            <dd>
              {Math.abs(exposure.correction) < 0.05
                ? s.exposureStops(0)
                : s.correctionValue(
                    exposure.correction,
                    exposure.iso,
                    refShutter !== undefined && Math.abs(exposure.shutter / refShutter - 1) > 1e-6 ? exposure.shutter : null,
                  )}
            </dd>
          </div>
        )}
      </dl>
      {(col.diffraction || col.outOfLens || col.belowF1 || capped || exposure.verdict !== 'ok') && (
        <ul className="nt-badges">
          {col.diffraction && (
            <li className="nt-badge nt-badge-warn" title={t('nettete.badge.diffractionHint')}>
              {t('nettete.badge.diffraction')}
            </li>
          )}
          {col.outOfLens && (
            <li className="nt-badge nt-badge-warn" title={t('nettete.badge.outOfLensHint')}>
              {t('nettete.badge.outOfLens')}
            </li>
          )}
          {col.belowF1 && <li className="nt-badge nt-badge-alert">{s.belowF1(col.N)}</li>}
          {exposure.verdict !== 'ok' && (
            <li className="nt-badge nt-badge-warn">{t(exposure.verdict === 'under' ? 'expo.under' : 'expo.over')}</li>
          )}
          {capped && (
            <li className="nt-badge" title={t('nettete.badge.cappedHint')}>
              {t('nettete.badge.capped')}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
