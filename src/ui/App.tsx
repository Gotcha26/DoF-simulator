import { I18nProvider } from '../i18n';
import { NettetePanel } from './nettete/NettetePanel';
import { Credits } from './shell/Credits';
import { Header } from './shell/Header';
import { useApgHeight } from './shell/useApgHeight';
import { useHashTab } from './shell/useHashTab';
import { useTheme } from './shell/useTheme';
import './shell/shell.css';

// Identifiants d'onglets : ils forment le hash de l'URL (contrat iframe APG)
const TABS = ['nettete', 'vitesse'];

function Shell() {
  const [active, setActive] = useHashTab(TABS);
  const [theme, toggleTheme] = useTheme();
  useApgHeight();

  return (
    <>
      <Header tabs={TABS} active={active} onTab={setActive} theme={theme} onToggleTheme={toggleTheme} />
      <main>
        <section
          role="tabpanel"
          id="panel-nettete"
          aria-labelledby="tab-nettete"
          hidden={active !== 'nettete'}
        >
          <NettetePanel />
        </section>
        {/* Panneau Vitesse : rempli à la tâche 12 */}
        <section
          role="tabpanel"
          id="panel-vitesse"
          aria-labelledby="tab-vitesse"
          hidden={active !== 'vitesse'}
        />
      </main>
      <Credits />
    </>
  );
}

export function App() {
  return (
    <I18nProvider>
      <Shell />
    </I18nProvider>
  );
}
