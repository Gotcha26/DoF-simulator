/* =====================================================================
   Onglet Programme : le simulateur « Pré au Tyrol » (P, A, S, M), copié
   tel quel dans public/tyrol/ et affiché dans une iframe. Le cadre isole
   ses styles globaux, son thème sombre et son raccourci Espace ; il reste
   en français. Ses fichiers ne sont jamais modifiés : les deux ajustements
   ci-dessous passent par le document du cadre (même origine), à l'exécution.

   - Hauteur : le simulateur annonce document.documentElement.scrollHeight
     (contrat iframe APG), qui vaut au moins la hauteur du cadre et ne
     redescend donc jamais ; à chaque annonce, la coque mesure elle-même la
     hauteur du contenu (repli sur la valeur annoncée si la mesure est nulle).
   - Loupe du tirage : en position fixe, elle se centrerait sur toute la
     hauteur du cadre, hors de l'écran ; à son ouverture, elle est recalée sur
     la partie visible de la fenêtre (et sa taille « Ajusté », écrite en 100vh,
     suit la hauteur de la fenêtre).
   ===================================================================== */
import { useCallback, useEffect, useRef, useState, type JSX } from 'react';
import { useI18n } from '../../i18n';
import './programme.css';

const INITIAL_HEIGHT = 900; // px, avant le premier message du simulateur
const REVEAL_DELAY_MS = 2000; // après le chargement du cadre, si le simulateur n'a toujours pas annoncé sa hauteur

// Remplace 100vh (la hauteur du cadre) par la hauteur de la fenêtre, posée en --shell-vh sur la loupe
const FIT_CSS = `.polaroid.big { width: min(100%, max(320px, calc(1.5 * (var(--shell-vh, 100vh) - 142px) + 36px))); }`;

export function ProgrammeTab(): JSX.Element {
  const { t } = useI18n();
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(INITIAL_HEIGHT);
  // Le cadre reste invisible jusqu'à sa première hauteur mesurée : pas de saut de 900 px à la hauteur réelle
  const [pret, setPret] = useState(false);
  const heightRef = useRef(height);
  heightRef.current = height;

  useEffect(() => {
    const surMessage = (e: MessageEvent) => {
      // Seuls les messages du cadre : en page de premier niveau, l'application reçoit aussi les siens
      const frame = ref.current;
      if (!frame || e.source !== frame.contentWindow) return;
      const d = e.data as { apg?: unknown; value?: unknown } | null;
      if (d?.apg !== 'height' || typeof d.value !== 'number' || !Number.isFinite(d.value) || d.value <= 0) return;
      const html = frame.contentDocument?.documentElement;
      const mesure = html ? Math.ceil(html.getBoundingClientRect().height) : 0;
      setHeight(mesure > 0 ? mesure : Math.ceil(d.value));
      setPret(true);
    };
    window.addEventListener('message', surMessage);
    return () => window.removeEventListener('message', surMessage);
  }, []);

  // Recale la loupe ouverte sur la partie visible de la fenêtre
  const placerLoupe = useCallback(() => {
    const frame = ref.current;
    const modal = frame?.contentDocument?.getElementById('modal');
    if (!frame || !modal || !modal.classList.contains('on')) return;
    const vh = window.innerHeight;
    const top = Math.min(Math.max(0, -frame.getBoundingClientRect().top), Math.max(0, heightRef.current - vh));
    modal.style.top = `${top}px`;
    modal.style.bottom = 'auto';
    modal.style.height = `${vh}px`;
    modal.style.setProperty('--shell-vh', `${vh}px`);
  }, []);

  // À chaque chargement du cadre : feuille d'ajustement et suivi de l'ouverture de la loupe
  const observer = useRef<MutationObserver | null>(null);
  const revelation = useRef<ReturnType<typeof setTimeout>>(undefined);
  const surChargement = useCallback(() => {
    observer.current?.disconnect();
    clearTimeout(revelation.current);
    revelation.current = setTimeout(() => setPret(true), REVEAL_DELAY_MS);
    const doc = ref.current?.contentDocument;
    if (!doc?.head) return;
    if (!doc.getElementById('shell-fit')) {
      const style = doc.createElement('style');
      style.id = 'shell-fit';
      style.textContent = FIT_CSS;
      doc.head.appendChild(style);
    }
    const modal = doc.getElementById('modal');
    if (!modal) return;
    observer.current = new MutationObserver(placerLoupe);
    observer.current.observe(modal, { attributes: true, attributeFilter: ['class'] });
  }, [placerLoupe]);

  useEffect(() => {
    window.addEventListener('scroll', placerLoupe, { passive: true });
    window.addEventListener('resize', placerLoupe);
    return () => {
      window.removeEventListener('scroll', placerLoupe);
      window.removeEventListener('resize', placerLoupe);
      observer.current?.disconnect();
      clearTimeout(revelation.current);
    };
  }, [placerLoupe]);

  return (
    <iframe
      ref={ref}
      className="programme-frame"
      src="tyrol/index.html"
      title={t('programme.frame')}
      style={{ height: `${height}px`, visibility: pret ? 'visible' : 'hidden' }}
      onLoad={surChargement}
    />
  );
}
