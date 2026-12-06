/* =====================================================================
   Cartes des chiffres clés d'une colonne : limites de netteté,
   profondeur de champ, hyperfocale, et badges d'avertissement.
   ===================================================================== */
import type { JSX } from 'react';
import type { Column } from '../../core/nettete';
import { useI18n } from '../../i18n';
import type { StringKey } from '../../i18n/types';

export function Cards({ id, col, capped }: { id: 'a' | 'b'; col: Column; capped: boolean }): JSX.Element {
  const { t, fmt, s } = useI18n();
  const items: { key: StringKey; value: number }[] = [
    { key: 'nettete.card.near', value: col.near },
    { key: 'nettete.card.far', value: col.far },
    // far = ∞ donne extent = ∞ : fmtDist l'affiche « ∞ »
    { key: 'nettete.card.extent', value: col.extent },
    { key: 'nettete.card.hyper', value: col.hyper },
  ];
  return (
    <section className={`cards cards-${id}`} role="group" aria-label={t(id === 'a' ? 'nettete.cards.a' : 'nettete.cards.b')}>
      <h2 className="cards-title">
        <span className="col-tag">{t(id === 'a' ? 'nettete.colA' : 'nettete.colB')}</span>{' '}
        {t(`sensor.${col.sensor.id}.label` as StringKey)}
      </h2>
      <dl className="cards-list">
        {items.map(({ key, value }) => (
          <div key={key} className="card">
            <dt>{t(key)}</dt>
            <dd>{fmt.fmtDist(value)}</dd>
          </div>
        ))}
      </dl>
      {(col.diffraction || col.outOfLens || col.belowF1 || capped) && (
        <ul className="badges">
          {col.diffraction && (
            <li className="badge badge-warn" title={t('nettete.badge.diffractionHint')}>
              {t('nettete.badge.diffraction')}
            </li>
          )}
          {col.outOfLens && (
            <li className="badge badge-warn" title={t('nettete.badge.outOfLensHint')}>
              {t('nettete.badge.outOfLens')}
            </li>
          )}
          {col.belowF1 && <li className="badge badge-alert">{s.belowF1(col.N)}</li>}
          {capped && (
            <li className="badge" title={t('nettete.badge.cappedHint')}>
              {t('nettete.badge.capped')}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
