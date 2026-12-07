/* Trois panneaux repliables (natifs, sans état React) : éclairage, exposition, filtres. */
import type { JSX } from 'react';
import type { ExposureDerived, ExposureSettings } from '../../core/exposure-model';
import { useI18n } from '../../i18n';
import { ExposurePanel } from './ExposurePanel';
import { FiltersPanel } from './FiltersPanel';
import { LightingPanel } from './LightingPanel';
import './realisme.css';

export function RealismePanels(p: {
  settings: ExposureSettings;
  derived: ExposureDerived;
  decorEv: number;
  decorKelvin: number;
  onPatch(patch: Partial<ExposureSettings>): void;
  onExposeCorrectly(): void;
}): JSX.Element {
  const { t } = useI18n();
  return (
    <section className="rl" aria-label={t('realisme.title')}>
      <details className="rl-panel">
        <summary>{t('realisme.lighting')}</summary>
        <LightingPanel settings={p.settings} decorEv={p.decorEv} decorKelvin={p.decorKelvin} onPatch={p.onPatch} />
      </details>
      <details className="rl-panel">
        <summary>{t('realisme.exposure')}</summary>
        <ExposurePanel settings={p.settings} derived={p.derived} onPatch={p.onPatch} onExposeCorrectly={p.onExposeCorrectly} />
      </details>
      <details className="rl-panel">
        <summary>{t('realisme.filters')}</summary>
        <FiltersPanel settings={p.settings} derived={p.derived} onPatch={p.onPatch} />
      </details>
    </section>
  );
}
