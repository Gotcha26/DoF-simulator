import type { StringKey } from '../../i18n/types';
import { useI18n } from '../../i18n';
import type { Theme } from './useTheme';

interface Props {
  tabs: string[];
  active: string;
  onTab: (t: string) => void;
  theme: Theme;
  onToggleTheme: () => void;
}

export function Header({ tabs, active, onTab, theme, onToggleTheme }: Props) {
  const { t, units, setUnits, locale, locales, setLocale } = useI18n();

  return (
    <header className="shell-header">
      <h1>{t('app.title')}</h1>

      <div className="shell-tools">
        <div role="group" aria-label={t('units.group')} className="shell-units">
          {(['metric', 'imperial'] as const).map((u) => (
            <button
              key={u}
              type="button"
              aria-pressed={units === u}
              onClick={() => setUnits(u)}
            >
              {t(`units.${u}`)}
            </button>
          ))}
        </div>

        {locales.length > 1 && (
          <select
            aria-label={t('lang.label')}
            value={locale.id}
            onChange={(e) => setLocale(e.target.value)}
          >
            {locales.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        )}

        <button
          type="button"
          className="shell-theme"
          aria-label={t('theme.toggle')}
          aria-pressed={theme === 'dark'}
          onClick={onToggleTheme}
        >
          ☾
        </button>
      </div>

      <div role="tablist" aria-label={t('tab.list')} className="shell-tabs">
        {tabs.map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={active === id}
            aria-controls={`panel-${id}`}
            onClick={() => onTab(id)}
          >
            {t(`tab.${id}` as StringKey)}
          </button>
        ))}
      </div>
    </header>
  );
}
