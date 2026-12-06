import { useI18n } from '../../i18n';
import { CREDITS } from '../../render/catalog';

export function Credits() {
  const { t } = useI18n();
  return (
    <footer className="shell-credits">
      <h2>{t('credits.title')}</h2>
      <p>{t('credits.intro')}</p>
      <ul>
        {CREDITS.map((c) => (
          <li key={c.url}>
            <a href={c.url} target="_blank" rel="noopener">
              {c.name}
            </a>{' '}
            {t('credits.by')} {c.author} ({c.licence})
          </li>
        ))}
      </ul>
    </footer>
  );
}
