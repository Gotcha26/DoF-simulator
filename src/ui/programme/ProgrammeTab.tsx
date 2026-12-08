/* =====================================================================
   Onglet Programme : le simulateur « Pré au Tyrol » (P, A, S, M), copié
   tel quel dans public/tyrol/ et affiché dans une iframe. Le cadre isole
   ses styles globaux, son thème sombre et son raccourci Espace ; il reste
   en français. Sa hauteur suit celle que le simulateur annonce (contrat
   iframe APG : { apg: 'height', value }), messages de son seul cadre.
   ===================================================================== */
import { useEffect, useRef, useState, type JSX } from 'react';
import { useI18n } from '../../i18n';
import './programme.css';

const INITIAL_HEIGHT = 900; // px, avant le premier message du simulateur

export function ProgrammeTab(): JSX.Element {
  const { t } = useI18n();
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);

  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      // Seuls les messages du cadre : en page de premier niveau, l'application reçoit aussi les siens
      if (!ref.current || e.source !== ref.current.contentWindow) return;
      const d = e.data as { apg?: unknown; value?: unknown } | null;
      if (d?.apg !== 'height' || typeof d.value !== 'number' || !Number.isFinite(d.value) || d.value <= 0) return;
      setHeight(Math.ceil(d.value));
    };
    window.addEventListener('message', surMessage);
    return () => window.removeEventListener('message', surMessage);
  }, []);

  return (
    <iframe
      ref={ref}
      className="programme-frame"
      src="tyrol/index.html"
      title={t('programme.frame')}
      style={{ height: `${height}px` }}
    />
  );
}
