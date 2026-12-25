/* =====================================================================
   Volet Vitesse : possède l'état (focale, temps de pose, vitesse) et
   compose l'animation du viseur (useVitesseAnimation), le déclencheur
   (useShutter), la vue de dessus (useTopView), le tableau et la phrase.
   Port de simulateur-nettete/js/vitesse.js. Image du viseur : rendu 3D
   (render/speed-scene.ts), ou dessin 2D (draw.ts) sans 3D.
   ===================================================================== */
import { useCallback, useId, useLayoutEffect, useMemo, useReducer, useRef, useState, type JSX } from 'react';
import { FOCALS, SHUTTERS, derive } from '../../core/vitesse';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';
import { TH, TW, VH, VW, loopParams, overflowRoads, type TopLabels } from './draw';
import { useShutter } from './useShutter';
import { useTopView } from './useTopView';
import { useVitesseAnimation } from './useVitesseAnimation';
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

// Le canevas donne-t-il un contexte 2D ? (null dans un navigateur très restreint)
function has2d(canvas: HTMLCanvasElement | null): boolean {
  try {
    return canvas?.getContext('2d') != null;
  } catch {
    return false;
  }
}

export function VitessePanel(): JSX.Element {
  const { t, fmt, s } = useI18n();
  const [state, dispatch] = useReducer(reducer, initialState);
  const ids = { focal: useId(), shutter: useId(), speed: useId() };

  const der = useMemo(
    () => derive({ f: FOCALS[state.fIdx], t: SHUTTERS[state.shIdx].t, vKmh: state.vKmh }),
    [state.fIdx, state.shIdx, state.vKmh],
  );
  const lp = useMemo(() => loopParams(der, state.vKmh), [der, state.vKmh]);

  // Disponibilité du canevas 2D, vérifiée sur les vrais canevas avant la première peinture :
  // 'pending' (canevas montés, pas encore vérifiés), 'ok', ou 'none' (message à la place des canevas)
  const viewRef = useRef<HTMLCanvasElement>(null);
  const topRef = useRef<HTMLCanvasElement>(null);
  const [canvas2d, setCanvas2d] = useState<'pending' | 'ok' | 'none'>('pending');
  useLayoutEffect(() => {
    if (canvas2d === 'pending') setCanvas2d(has2d(viewRef.current) && has2d(topRef.current) ? 'ok' : 'none');
  }, [canvas2d]);
  const enabled = canvas2d === 'ok';
  const showCanvas = canvas2d !== 'none';

  // Ligne du tableau et étiquettes de la vue de dessus, composées à partir des formats de cellule
  const sep = t('vitesse.sep');
  const rows = useMemo(() => der.motos.map((m) => ({
    key: m.d,
    dist: fmt.fmtDist(m.d),
    travel: s.vitesseTravel(m.travelM),
    angle: s.vitesseAngle(m.angleDeg),
    blur: s.vitesseBlurMm(m.blurMm) + sep + s.vitesseBlurPct(m.blurPct),
    cross: s.vitesseCross(m.crossSec),
    verdict: s.vitesseVerdict(m.verdict),
  })), [der, fmt, s, sep]);
  const topLabels = useMemo<TopLabels>(() => ({
    dist: rows.map((r) => r.dist),
    right: rows.map((r) => r.angle + sep + r.travel),
  }), [rows, sep]);
  const drawTopAt = useTopView(enabled, topRef, der, lp, topLabels);

  // Animation et déclencheur : le volet masqué annule la prise de vue (renvoi par référence, l'un dépend de l'autre)
  const onHiddenRef = useRef<() => void>(() => {});
  const onHidden = useCallback(() => onHiddenRef.current(), []);
  const { scene, animation: anim } = useVitesseAnimation({ enabled, viewRef, topRef, der, lp, onFrame: drawTopAt, onHidden });
  const { shoot, trigger, cancel } = useShutter(anim);
  useLayoutEffect(() => { onHiddenRef.current = cancel; }, [cancel]);

  // Tout changement de réglage annule la prise de vue et relance l'animation
  const change = (type: Action['type'], value: number) => {
    anim.unfreeze();
    cancel();
    dispatch({ type, value });
  };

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
        {showCanvas && (
          <button type="button" className="vitesse-shoot" disabled={shoot.phase !== 'idle'} onClick={trigger}>
            {shoot.phase === 'wait' ? s.vitesseShootIn(shoot.left) : t('vitesse.shoot')}
          </button>
        )}
      </div>

      <div className="vitesse-stage">
        {showCanvas ? (
          <>
            {/* Noir d'obturateur : recouvre tout le cadre du viseur, comme l'original */}
            <div className="vitesse-box vitesse-viewfinder">
              <canvas ref={viewRef} width={VW} height={VH} role="img" aria-label={t('vitesse.view')} />
              {scene === 'loading' && <p className="vitesse-loading" role="status">{t('render.loading')}</p>}
              <p className="vitesse-note" hidden={!frameNote}>{frameNote}</p>
              <div className="vitesse-blackout" hidden={shoot.phase !== 'black'} />
            </div>
            <div className="vitesse-box vitesse-topview">
              <h2>{t('vitesse.top.title')}</h2>
              <canvas ref={topRef} width={TW} height={TH} role="img" aria-label={t('vitesse.top.label')} />
            </div>
          </>
        ) : (
          <p className="vitesse-box vitesse-unavailable" role="status">{t('render.unavailable')}</p>
        )}

        <div className="vitesse-box vitesse-figures">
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
                {rows.map((r) => (
                  <tr key={r.key}>
                    <th scope="row">{r.dist}</th>
                    <td>{r.travel}</td>
                    <td>{r.angle}</td>
                    <td>{r.blur}</td>
                    <td>{r.cross}</td>
                    <td>{r.verdict}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="vitesse-read">{s.vitesseRead(der)}</p>
        </div>
      </div>
    </div>
  );
}
