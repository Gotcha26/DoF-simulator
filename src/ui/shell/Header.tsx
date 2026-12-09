import { useRef, type KeyboardEvent } from 'react';
import type { StringKey } from '../../i18n/types';
import { useI18n } from '../../i18n';
import type { Theme } from './useTheme';

/** Onglets du simulateur : leurs identifiants forment le hash de l'URL (contrat iframe APG). */
export type Tab = 'programme' | 'nettete' | 'vitesse';

const TAB_LABEL: Record<Tab, StringKey> = {
  programme: 'tab.programme',
  nettete: 'tab.nettete',
  vitesse: 'tab.vitesse',
};

interface Props {
  tabs: readonly Tab[];
  active: string;
  onTab: (t: Tab) => void;
  theme: Theme;
  onToggleTheme: () => void;
  /** Mode vidéoprojecteur : page plafonnée à 1 280 px, disposition d'une fenêtre de cette largeur. */
  projecteur: boolean;
  onToggleProjecteur: () => void;
}

export function Header({ tabs, active, onTab, theme, onToggleTheme, projecteur, onToggleProjecteur }: Props) {
  const { t, units, setUnits, locale, locales, setLocale } = useI18n();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Clavier de la liste d'onglets (motif APG) : flèches gauche / droite en boucle, Début, Fin ;
  // activation automatique, le focus suit l'onglet choisi
  function onTabKey(e: KeyboardEvent<HTMLDivElement>) {
    const courant = tabs.indexOf(active as Tab);
    const n = tabs.length;
    let next: number;
    if (e.key === 'ArrowRight') next = (courant + 1) % n;
    else if (e.key === 'ArrowLeft') next = (courant - 1 + n) % n;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = n - 1;
    else return;
    e.preventDefault();
    onTab(tabs[next]);
    tabRefs.current[next]?.focus();
  }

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
          className="shell-projecteur"
          title={t('projector.toggle')}
          aria-pressed={projecteur}
          onClick={onToggleProjecteur}
        >
          {t('projector.label')}
        </button>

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

      <div role="tablist" aria-label={t('tab.list')} className="shell-tabs" onKeyDown={onTabKey}>
        {tabs.map((id, i) => (
          <button
            key={id}
            ref={(el) => {
              tabRefs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={active === id}
            aria-controls={`panel-${id}`}
            // Focus itinérant : seul l'onglet actif est dans l'ordre de tabulation
            tabIndex={active === id ? 0 : -1}
            onClick={() => onTab(id)}
          >
            {t(TAB_LABEL[id])}
          </button>
        ))}
      </div>
    </header>
  );
}
