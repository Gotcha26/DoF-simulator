/* Panneau Filtres : ND, polarisant, UV, suggestion de ND en vidéo. */
import { useId, type JSX } from 'react';
import { ND_FILTERS } from '../../core/exposure';
import type { ExposureDerived, ExposureSettings } from '../../core/exposure-model';
import { useI18n } from '../../i18n';

export function FiltersPanel(p: {
  settings: ExposureSettings;
  derived: ExposureDerived;
  onPatch(patch: Partial<ExposureSettings>): void;
}): JSX.Element {
  const { t, format } = useI18n();
  const ndId = useId();
  const cplId = useId();
  const uvId = useId();
  const ndLabel = (id: string, label: string): string =>
    id === 'none' ? t('filters.none') : id === 'vnd' ? t('filters.vnd') : label;
  const suggestion = p.derived.ndSuggestion
    ? ND_FILTERS.find((f) => f.id === p.derived.ndSuggestion)
    : undefined;
  return (
    <div className="rl-body">
      <div className="rl-field">
        <label htmlFor={ndId}>{t('filters.nd')}</label>
        <select id={ndId} value={p.settings.nd} onChange={(e) => p.onPatch({ nd: e.currentTarget.value })}>
          {ND_FILTERS.map((f) => (
            <option key={f.id} value={f.id}>
              {ndLabel(f.id, f.label)}
            </option>
          ))}
        </select>
      </div>
      <div className="rl-check">
        <input id={cplId} type="checkbox" checked={p.settings.cpl} onChange={(e) => p.onPatch({ cpl: e.currentTarget.checked })} />
        <label htmlFor={cplId}>{t('filters.cpl')}</label>
      </div>
      <div className="rl-check">
        <input id={uvId} type="checkbox" checked={p.settings.uv} onChange={(e) => p.onPatch({ uv: e.currentTarget.checked })} />
        <label htmlFor={uvId}>{t('filters.uv')}</label>
      </div>
      {suggestion && <p className="rl-note">{format('filters.suggestNd', { nd: ndLabel(suggestion.id, suggestion.label) })}</p>}
    </div>
  );
}
