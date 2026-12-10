import { useState } from 'react';
import { I18nProvider } from '../i18n';
import { NettetePanel } from './nettete/NettetePanel';
import { ProgrammeTab } from './programme/ProgrammeTab';
import { Credits } from './shell/Credits';
import { Header, type Tab } from './shell/Header';
import { useApgHeight } from './shell/useApgHeight';
import { useHashTab } from './shell/useHashTab';
import { useProjecteur } from './shell/useProjecteur';
import { useTheme } from './shell/useTheme';
import { VitessePanel } from './vitesse/VitessePanel';
import './shell/shell.css';

// Identifiants d'onglets : ils forment le hash de l'URL (contrat iframe APG)
// Programme en tête : un hash absent ou inconnu l'ouvre
const TABS: Tab[] = ['programme', 'nettete', 'vitesse'];

function Shell() {
  const [active, setActive] = useHashTab(TABS);
  const [theme, toggleTheme] = useTheme();
  const [projecteur, toggleProjecteur] = useProjecteur();
  useApgHeight();
  // Le simulateur Programme n'est monté (scripts, sons, boucle de rendu) qu'au premier affichage de son onglet,
  // puis jamais démonté : il garde ses tirages.
  const [programmeMonte, setProgrammeMonte] = useState(active === 'programme');
  if (active === 'programme' && !programmeMonte) setProgrammeMonte(true);

  return (
    <>
      <Header
        tabs={TABS}
        active={active}
        onTab={setActive}
        theme={theme}
        onToggleTheme={toggleTheme}
        projecteur={projecteur}
        onToggleProjecteur={toggleProjecteur}
      />
      <main>
        {/* Sections masquées par hidden, jamais démontées : le simulateur Programme garde ses tirages */}
        <section
          role="tabpanel"
          id="panel-programme"
          aria-labelledby="tab-programme"
          hidden={active !== 'programme'}
        >
          {programmeMonte && <ProgrammeTab />}
        </section>
        <section
          role="tabpanel"
          id="panel-nettete"
          aria-labelledby="tab-nettete"
          hidden={active !== 'nettete'}
        >
          <NettetePanel />
        </section>
        <section
          role="tabpanel"
          id="panel-vitesse"
          aria-labelledby="tab-vitesse"
          hidden={active !== 'vitesse'}
        >
          <VitessePanel />
        </section>
      </main>
      <Credits tab={active} />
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
