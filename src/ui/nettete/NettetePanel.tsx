/* =====================================================================
   Écran Netteté : possède l'état (useReducer) et assemble schéma de
   profil, cartes, scènes A et B, phrases, réglages et préréglages.
   Sous 800 px, une seule scène est montée, avec une bascule A/B.
   ===================================================================== */
import { useCallback, useEffect, useId, useMemo, useReducer, useState, type JSX } from 'react';
import { DIST_STEPS, derive, distToSlider, sliderToDist } from '../../core/nettete';
import { useI18n } from '../../i18n';
import type { StringKey } from '../../i18n/types';
import { DECORS, SUBJECTS } from '../../render/catalog';
import { sceneParams } from '../../render/params';
import { SceneFrame } from '../../render/SceneFrame';
import { initialState, reducer, selectInput, type DecorId, type SubjectId } from '../../state/store';
import { ProfileDiagram } from '../diagram/ProfileDiagram';
import { Cards } from './Cards';
import { ColumnControls, ModeBar } from './ColumnControls';
import { GradSlider, type GradStep } from './GradSlider';
import { Loupe } from './Loupe';
import { QuickPresets } from './QuickPresets';
import './nettete.css';

const NARROW = '(max-width: 799px)';
// Crans gradués du curseur de distance
const MAJOR_DIST = [0.5, 1, 2, 5, 10, 30, Infinity];

/** Vrai sous 800 px de large ; suit les changements de taille ; faux sans matchMedia (jsdom). */
function useNarrow(): boolean {
  const [narrow, setNarrow] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(NARROW).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(NARROW);
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return narrow;
}

export function NettetePanel(): JSX.Element {
  const { t, fmt, s } = useI18n();
  const [state, dispatch] = useReducer(reducer, initialState);
  const r = derive(selectInput(state));
  const narrow = useNarrow();
  const [shown, setShown] = useState<'a' | 'b'>('a');
  const [canvasA, setCanvasA] = useState<HTMLCanvasElement | null>(null);
  const [canvasB, setCanvasB] = useState<HTMLCanvasElement | null>(null);
  const ids = { subject: useId(), decor: useId() };

  const distSteps = useMemo<GradStep[]>(
    () =>
      Array.from({ length: DIST_STEPS + 1 }, (_, i) => {
        const v = sliderToDist(i);
        return { value: v, label: fmt.fmtDist(v), major: MAJOR_DIST.includes(v) };
      }),
    [fmt],
  );

  // Clic dans l'image : mise au point seule ; pour B, la distance est ramenée dans le repère d'A
  const { distFactor } = r;
  const pickA = useCallback((d: number) => dispatch({ type: 'focusAt', value: d }), []);
  const pickB = useCallback((d: number) => dispatch({ type: 'focusAt', value: d / distFactor }), [distFactor]);

  const subjectDist = state.subjectDist ?? state.dist;
  const scenes = [
    {
      id: 'a' as const,
      col: r.a,
      other: r.b,
      subjectDist,
      pick: pickA,
      canvas: canvasA,
      onCanvas: setCanvasA,
      label: t('nettete.scene.a'),
    },
    {
      id: 'b' as const,
      col: r.b,
      other: r.a,
      subjectDist: subjectDist * distFactor,
      pick: pickB,
      canvas: canvasB,
      onCanvas: setCanvasB,
      label: t('nettete.scene.b'),
    },
  ].map((sc) => ({ ...sc, params: sceneParams(sc.col.sensor, sc.col.f, sc.col.N, sc.col.dist) }));
  const visible = narrow ? scenes.filter((sc) => sc.id === shown) : scenes;

  return (
    <div className="nettete">
      <div className="nettete-left">
        <ProfileDiagram
          a={r.a}
          b={r.b}
          subjectDist={subjectDist}
          distFactor={distFactor}
          onDist={(m) => dispatch({ type: 'dist', value: m })}
        />
        <GradSlider
          label={t('nettete.dist')}
          steps={distSteps}
          index={distToSlider(state.dist)}
          onIndex={(i) => dispatch({ type: 'dist', value: sliderToDist(i) })}
          current={fmt.fmtDist(state.dist)}
        />
        <div className="cards-pair">
          <Cards id="a" col={r.a} capped={scenes[0].params.capped} />
          <Cards id="b" col={r.b} capped={scenes[1].params.capped} />
        </div>
      </div>

      <div className="nettete-right">
        <div className="scene-tools">
          <span className="field">
            <label htmlFor={ids.subject}>{t('nettete.subject')}</label>
            <select
              id={ids.subject}
              value={state.subject}
              onChange={(e) => dispatch({ type: 'scene', subject: e.currentTarget.value as SubjectId })}
            >
              {SUBJECTS.map((x) => (
                <option key={x.id} value={x.id}>
                  {t(x.labelKey)}
                </option>
              ))}
            </select>
          </span>
          <span className="field">
            <label htmlFor={ids.decor}>{t('nettete.decor')}</label>
            <select
              id={ids.decor}
              value={state.decor}
              onChange={(e) => dispatch({ type: 'scene', decor: e.currentTarget.value as DecorId })}
            >
              {(Object.keys(DECORS) as DecorId[]).map((id) => (
                <option key={id} value={id}>
                  {t(DECORS[id].labelKey)}
                </option>
              ))}
            </select>
          </span>
          {narrow && (
            <div className="scene-toggle" role="group" aria-label={t('nettete.sceneToggle')}>
              {scenes.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  className={`btn toggle-${sc.id}`}
                  aria-pressed={shown === sc.id}
                  onClick={() => setShown(sc.id)}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {visible.map((sc) => (
          <figure key={sc.id} className={`scene scene-${sc.id}`}>
            <Loupe canvas={sc.canvas}>
              <SceneFrame
                label={sc.label}
                subject={state.subject}
                decor={state.decor}
                aspect={sc.col.sensor.w / sc.col.sensor.h}
                params={sc.params}
                subjectDist={sc.subjectDist}
                onPickFocus={sc.pick}
                onCanvas={sc.onCanvas}
              />
            </Loupe>
            <figcaption className="reading">
              <span className="col-tag">{t(`nettete.col${sc.id.toUpperCase()}` as StringKey)}</span>{' '}
              <span>{s.read(sc.col, sc.other, state.mode)}</span>
            </figcaption>
          </figure>
        ))}
      </div>

      <p className="compare">{s.compare(r.a, r.b, state.mode)}</p>

      <div className="controls-row">
        <ColumnControls
          id="a"
          state={state.a}
          col={r.a}
          follows={false}
          onPatch={(patch) => dispatch({ type: 'col', col: 'a', patch })}
          onHyperfocal={() => dispatch({ type: 'hyperfocal', col: 'a' })}
        />
        <ModeBar
          mode={state.mode}
          onMode={(m) => dispatch({ type: 'mode', value: m })}
          onSwap={() => dispatch({ type: 'swap' })}
        />
        <ColumnControls
          id="b"
          state={state.b}
          col={r.b}
          follows={state.mode !== 'libre'}
          onPatch={(patch) => dispatch({ type: 'col', col: 'b', patch })}
          onHyperfocal={() => dispatch({ type: 'hyperfocal', col: 'b' })}
        />
      </div>

      <QuickPresets onPreset={(id) => dispatch({ type: 'preset', id })} />
    </div>
  );
}
