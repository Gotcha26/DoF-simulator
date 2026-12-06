/* =====================================================================
   Volet Vitesse : possède l'état (focale, temps de pose, vitesse), anime
   le viseur (trois motos), déclenche une pose simulée à l'alignement,
   dessine la vue de dessus et affiche tableau et phrase de lecture.
   Port de simulateur-nettete/js/vitesse.js ; le dessin est dans draw.ts.
   ===================================================================== */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type JSX } from 'react';
import { FOCALS, SHUTTERS, derive, type VitesseDerived } from '../../core/vitesse';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';
import {
  TH, TW, VH, VW, drawTop, loopParams, overflowRoads, renderView,
  type LoopParams, type TopColors, type ViewContexts,
} from './draw';
import './vitesse.css';

interface State {
  fIdx: number;
  shIdx: number;
  vKmh: number;
}

type Action = { type: 'focal' | 'shutter' | 'speed'; value: number };

const initialState: State = {
  fIdx: FOCALS.indexOf(50),
  shIdx: SHUTTERS.findIndex((x) => x.label === '1/500'),
  vKmh: 50,
};

function reducer(st: State, a: Action): State {
  switch (a.type) {
    case 'focal': return { ...st, fIdx: a.value };
    case 'shutter': return { ...st, shIdx: a.value };
    case 'speed': return { ...st, vKmh: a.value };
  }
}

const SPEED = { min: 10, max: 130, step: 5 };
const BLACK_MS = 120; // noir de viseur (miroir relevé), comme l'original
const PAUSE_MS = 500; // volet masqué : nouvel essai de l'animation toutes les 500 ms

// Couleurs de la vue de dessus : variables de la coque, replis sur les couleurs de l'original
function topColors(): TopColors {
  const css = getComputedStyle(document.documentElement);
  const v = (name: string, repli: string): string => css.getPropertyValue(name).trim() || repli;
  return {
    ink: v('--fg', '#1f2937'),
    accent: v('--accent-a', '#2563eb'),
    muted: v('--muted', '#6b7280'),
    blur: v('--vitesse-flou', '#dc2626'),
    mark: v('--accent-b', '#c2410c'),
  };
}

// Le canevas 2D est-il disponible ? (null dans jsdom, ou navigateur très restreint)
function canvas2dAvailable(): boolean {
  try {
    return document.createElement('canvas').getContext('2d') !== null;
  } catch {
    return false;
  }
}

type ShootPhase = { phase: 'idle' } | { phase: 'wait'; left: number } | { phase: 'black' };

export function VitessePanel(): JSX.Element {
  const { t, fmt, s } = useI18n();
  const [state, dispatch] = useReducer(reducer, initialState);
  const [ctxOk] = useState(canvas2dAvailable);
  const [shoot, setShoot] = useState<ShootPhase>({ phase: 'idle' });
  const ids = { focal: useId(), shutter: useId(), speed: useId() };

  const der = useMemo(
    () => derive({ f: FOCALS[state.fIdx], t: SHUTTERS[state.shIdx].t, vKmh: state.vKmh }),
    [state.fIdx, state.shIdx, state.vKmh],
  );
  const lp = useMemo(() => loopParams(der, state.vKmh), [der, state.vKmh]);

  const viewRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  // Dernières données pour la boucle d'animation et les minuteries (évite les fermetures périmées)
  const live = useRef<{ der: VitesseDerived; lp: LoopParams; frozen: { t: number } | null; ctx: ViewContexts | null }>({
    der, lp, frozen: null, ctx: null,
  });
  useLayoutEffect(() => {
    live.current.der = der;
    live.current.lp = lp;
  }, [der, lp]);

  // --- Déclencheur : attendre le prochain alignement, noir de viseur, puis image figée ---
  const timers = useRef({ wait: 0, black: 0, tick: 0, pending: false });
  const clearShootTimers = useCallback(() => {
    clearTimeout(timers.current.wait);
    clearTimeout(timers.current.black);
    clearInterval(timers.current.tick);
    timers.current.pending = false;
  }, []);
  const cancelShoot = useCallback(() => {
    clearShootTimers();
    setShoot({ phase: 'idle' });
  }, [clearShootTimers]);

  const onShoot = () => {
    const L = live.current;
    const now = performance.now() / 1000, tAl = Math.ceil(now / L.lp.alignT) * L.lp.alignT;
    clearShootTimers();
    L.frozen = null;
    timers.current.pending = true;
    const left = (): number => Math.max(1, Math.ceil(tAl - performance.now() / 1000));
    setShoot({ phase: 'wait', left: left() });
    timers.current.tick = window.setInterval(() => setShoot({ phase: 'wait', left: left() }), 250);
    timers.current.wait = window.setTimeout(() => {
      clearInterval(timers.current.tick);
      setShoot({ phase: 'black' });
      timers.current.black = window.setTimeout(() => {
        timers.current.pending = false;
        L.frozen = { t: tAl };
        if (L.ctx) renderView(L.ctx, L.der, L.lp, tAl, L.der.t);
        setShoot({ phase: 'idle' });
      }, BLACK_MS);
    }, Math.max(0, (tAl - now) * 1000));
  };

  // Tout changement de réglage annule la prise de vue et relance l'animation
  const change = (type: Action['type'], value: number) => {
    live.current.frozen = null;
    cancelShoot();
    dispatch({ type, value });
  };

  // --- Animation du viseur : démarrée au montage, annulée au démontage, en pause si le canevas est invisible ---
  useEffect(() => {
    if (!ctxOk) return;
    const view = viewRef.current?.getContext('2d');
    const accCanvas = document.createElement('canvas'), tmpCanvas = document.createElement('canvas');
    accCanvas.width = tmpCanvas.width = VW;
    accCanvas.height = tmpCanvas.height = VH;
    const acc = accCanvas.getContext('2d'), tmp = tmpCanvas.getContext('2d');
    if (!view || !acc || !tmp) return;
    const ctx: ViewContexts = { view, acc, tmp };
    live.current.ctx = ctx;
    renderView(ctx, live.current.der, live.current.lp, performance.now() / 1000, 0);

    let raf = 0, retry = 0, stopped = false;
    const frame = (now: number) => {
      if (stopped) return;
      // Volet masqué (onglet Netteté) : pas de dessin, nouvel essai plus tard
      if (viewRef.current && viewRef.current.getBoundingClientRect().width === 0) {
        if (timers.current.pending) cancelShoot(); // prise de vue en cours : annulée
        retry = window.setTimeout(() => { raf = requestAnimationFrame(frame); }, PAUSE_MS);
        return;
      }
      const L = live.current;
      if (!L.frozen) renderView(ctx, L.der, L.lp, now / 1000, 0);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearTimeout(retry);
      clearShootTimers();
      live.current.ctx = null;
    };
  }, [ctxOk, cancelShoot, clearShootTimers]);

  // --- Vue de dessus : redessinée à chaque changement de réglage, d'unités ou de thème ---
  useEffect(() => {
    if (!ctxOk) return;
    const tc = topRef.current?.getContext('2d');
    if (!tc) return;
    const cells = der.motos.map((m) => s.vitesseCells(m));
    const draw = () => drawTop(tc, der, topColors(), { dist: cells.map((c) => c.dist), right: cells.map((c) => c.top) });
    draw();
    const mo = new MutationObserver(draw);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, [ctxOk, der, s]);

  const frameNote = s.vitesseFrameNote(overflowRoads(der.f));
  const focalText = `${fmt.fmt(der.f)}${NBSP}${t('unit.mm')}`;
  const shutterText = s.shutterLabel(der.t);
  const speedText = `${state.vKmh}${NBSP}${t('unit.kmh')}`;

  return (
    <div className="vitesse">
      <div className="vitesse-box vitesse-controls">
        <h2>{t('vitesse.camera')}</h2>
        <div className="vitesse-line">
          <label htmlFor={ids.focal}>{t('vitesse.focal')}</label>
          <input
            type="range" id={ids.focal} min={0} max={FOCALS.length - 1} step={1} value={state.fIdx}
            aria-valuetext={focalText}
            onChange={(e) => change('focal', Number(e.target.value))}
          />
          <span className="vitesse-value">{focalText}</span>
        </div>
        <div className="vitesse-line">
          <label htmlFor={ids.shutter}>{t('vitesse.shutter')}</label>
          <input
            type="range" id={ids.shutter} min={0} max={SHUTTERS.length - 1} step={1} value={state.shIdx}
            aria-valuetext={shutterText}
            onChange={(e) => change('shutter', Number(e.target.value))}
          />
          <span className="vitesse-value">{shutterText}</span>
        </div>
        <div className="vitesse-line">
          <label htmlFor={ids.speed}>{t('vitesse.speed')}</label>
          <input
            type="range" id={ids.speed} min={SPEED.min} max={SPEED.max} step={SPEED.step} value={state.vKmh}
            aria-valuetext={speedText}
            onChange={(e) => change('speed', Number(e.target.value))}
          />
          <span className="vitesse-value">{speedText}</span>
        </div>
        <p className="vitesse-note">{s.vitesseFocusNote(der.focus)}</p>
        {ctxOk && (
          <button type="button" className="vitesse-shoot" disabled={shoot.phase !== 'idle'} onClick={onShoot}>
            {shoot.phase === 'wait' ? s.shootIn(shoot.left) : t('vitesse.shoot')}
          </button>
        )}
      </div>

      {ctxOk ? (
        <div className="vitesse-box vitesse-viewfinder">
          <div className="vitesse-frame">
            <canvas ref={viewRef} width={VW} height={VH} aria-label={t('vitesse.view')} />
            <div className="vitesse-blackout" hidden={shoot.phase !== 'black'} />
          </div>
          <p className="vitesse-note" hidden={!frameNote}>{frameNote}</p>
        </div>
      ) : (
        <p className="vitesse-box vitesse-unavailable" role="status">{t('render.unavailable')}</p>
      )}

      <div className="vitesse-bottom">
        {ctxOk && (
          <div className="vitesse-box">
            <h2>{t('vitesse.top.title')}</h2>
            <canvas ref={topRef} width={TW} height={TH} aria-label={t('vitesse.top.label')} />
          </div>
        )}
        <div className="vitesse-box">
          <h2>{t('vitesse.table.title')}</h2>
          {/* Défilement horizontal confiné au tableau : la page, elle, ne défile jamais en largeur */}
          <div className="vitesse-table-wrap">
            <table className="vitesse-table">
              <thead>
                <tr>
                  <th scope="col">{t('vitesse.col.moto')}</th>
                  <th scope="col">{t('vitesse.col.travel')}</th>
                  <th scope="col">{t('vitesse.col.angle')}</th>
                  <th scope="col">{t('vitesse.col.blur')}</th>
                  <th scope="col">{t('vitesse.col.cross')}</th>
                  <th scope="col">{t('vitesse.col.verdict')}</th>
                </tr>
              </thead>
              <tbody>
                {der.motos.map((m) => {
                  const c = s.vitesseCells(m);
                  return (
                    <tr key={m.d}>
                      <th scope="row">{c.dist}</th>
                      <td>{c.travel}</td>
                      <td>{c.angle}</td>
                      <td>{c.blur}</td>
                      <td>{c.cross}</td>
                      <td>{s.verdict(m.verdict)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="vitesse-read">{s.vitesseRead(der)}</p>
        </div>
      </div>
    </div>
  );
}
