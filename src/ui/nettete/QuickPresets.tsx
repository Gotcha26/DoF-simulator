/* =====================================================================
   Préréglages rapides : un bouton par entrée de QUICK_PRESETS (colonne A).
   ===================================================================== */
import { useId, type JSX } from 'react';
import { QUICK_PRESETS } from '../../core/quick-presets';
import { useI18n } from '../../i18n';
import type { StringKey } from '../../i18n/types';

export function QuickPresets({ onPreset }: { onPreset(id: string): void }): JSX.Element {
  const { t } = useI18n();
  const titleId = useId();
  return (
    <section className="nt-presets" aria-labelledby={titleId}>
      <h2 id={titleId}>{t('nettete.presets')}</h2>
      <div className="nt-preset-list">
        {QUICK_PRESETS.map((p) => (
          <button key={p.id} type="button" className="nt-btn nt-preset" onClick={() => onPreset(p.id)}>
            {t(`preset.${p.id}` as StringKey)}
          </button>
        ))}
      </div>
    </section>
  );
}
