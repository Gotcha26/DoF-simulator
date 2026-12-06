import { I18nProvider } from '../i18n';
import { NettetePanel } from './nettete/NettetePanel';

// Coque minimale : l'en-tête, les onglets et le thème arrivent à la tâche 11
export function App() {
  return (
    <I18nProvider>
      <h1>Simulateur : netteté et vitesse</h1>
      <NettetePanel />
    </I18nProvider>
  );
}
