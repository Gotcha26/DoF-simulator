import { useI18n } from '../../i18n';
import { CREDITS } from '../../render/catalog';

export function Credits({ tab }: { tab: string }) {
  const { t } = useI18n();
  const credits = CREDITS.filter((c) => c.tab === tab);
  if (credits.length === 0) return null;
  return (
    <footer className="shell-credits">
      <h2>{t('credits.title')}</h2>
      <p>{t('credits.intro')}</p>
      <ul>
        {credits.map((c) => (
          <li key={c.url}>
            <a href={c.url} target="_blank" rel="noopener">
              {c.nameKey ? `${t(c.nameKey)} ${c.name}` : c.name}
            </a>{' '}
            {t('credits.by')} {c.author}
            {c.authorNoteKey ? `, ${t(c.authorNoteKey)}` : ''} (
            {/* Licence liée à son texte quand elle l'exige (CC BY) */}
            {c.licenceUrl ? (
              <a href={c.licenceUrl} target="_blank" rel="noopener license">
                {c.licence}
              </a>
            ) : (
              c.licence
            )}
            )
          </li>
        ))}
      </ul>
    </footer>
  );
}
