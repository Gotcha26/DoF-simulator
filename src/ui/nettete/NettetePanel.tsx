/* =====================================================================
   Écran Netteté : possède l'état (useReducer) et assemble schéma de
   profil, cartes, scènes A et B, phrases, réglages et préréglages.
   Trois dispositions (hook useLayout) :
   - Large (≥ 1 400 px) : en haut le schéma, la distance et les outils de
     scène (sujet, décor, viseur) ; deux colonnes A | B bien séparées
     (scène et phrase de lecture, cartes, réglages) ; dessous la barre des
     modes, les préréglages, la phrase de comparaison et les panneaux de
     réalisme.
   - Bureau (800 à 1 399 px) : à gauche schéma, distance, cartes, réglages
     A/B et préréglages ; à droite les deux scènes ; la phrase de
     comparaison en pleine largeur dessous.
   - Étroite (< 800 px) : une seule scène montée (bascule A/B), puis les réglages
   de la colonne affichée, les cartes, le schéma, les préréglages et les
   panneaux de réalisme (en bas, comme sur bureau). Ce
   sont l'ordre du DOM et celui de lecture (pas de propriété CSS order).
   ===================================================================== */
import { useCallback, useEffect, useId, useMemo, useReducer, useState, type JSX } from 'react';
import { DIST_STEPS, derive, distToSlider, sliderToDist } from '../../core/nettete';
import { deriveExposure } from '../../core/exposure-model';
import { useCaseOf } from '../../core/use-case';
import { useI18n } from '../../i18n';
import { DECORS, SUBJECTS } from '../../render/catalog';
import { lookParams, sceneParams } from '../../render/params';
import { SceneFrame } from '../../render/SceneFrame';
import { initialState, reducer, selectInput, type DecorId, type SubjectId } from '../../state/store';
import { ProfileDiagram } from '../diagram/ProfileDiagram';
import { RealismePanels } from '../realisme/RealismePanels';
import { Cards } from './Cards';
import { ColumnControls, ModeBar } from './ColumnControls';
import { ExposureSlidersB } from './ExposureSlidersB';
import { GradSlider, type GradStep } from './GradSlider';
import { Loupe } from './Loupe';
import { createLensChannel } from '../../render/lens-channel';
import { QuickPresets } from './QuickPresets';
import { Viewfinder } from './Viewfinder';
import './nettete.css';

const NARROW = '(max-width: 799px)';
const WIDE = '(min-width: 1400px)';
// Crans gradués du curseur de distance (30 m omis : son étiquette touchait celle de ∞)
const MAJOR_DIST = [0.5, 1, 2, 5, 10, Infinity];

type Layout = 'narrow' | 'desktop' | 'wide';

function layoutNow(): Layout {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'desktop';
  if (window.matchMedia(NARROW).matches) return 'narrow';
  return window.matchMedia(WIDE).matches ? 'wide' : 'desktop';
}

/** Disposition selon la largeur ; suit les changements de taille ; « desktop » sans matchMedia (jsdom). */
function useLayout(): Layout {
  const [layout, setLayout] = useState<Layout>(layoutNow);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const queries = [window.matchMedia(NARROW), window.matchMedia(WIDE)];
    const update = () => setLayout(layoutNow());
    update();
    for (const mq of queries) mq.addEventListener?.('change', update);
    return () => {
      for (const mq of queries) mq.removeEventListener?.('change', update);
    };
  }, []);
  return layout;
}

export function NettetePanel(): JSX.Element {
  const { t, fmt, s } = useI18n();
  const [state, dispatch] = useReducer(reducer, initialState);
  const r = derive(selectInput(state));
  const ex = deriveExposure({
    settings: state.expo,
    decorEv: DECORS[state.decor].ev,
    decorKelvin: DECORS[state.decor].kelvin,
    NA: r.a.N,
    NB: r.b.N,
  });
  const layout = useLayout();
  const narrow = layout === 'narrow';
  const [shown, setShown] = useState<'a' | 'b'>('a');
  const lensA = useMemo(createLensChannel, []);
  const lensB = useMemo(createLensChannel, []);
  const ids = { subject: useId(), decor: useId() };

  const distSteps = useMemo<GradStep[]>(
    () =>
      Array.from({ length: DIST_STEPS + 1 }, (_, i) => {
        const v = sliderToDist(i);
        return { value: v, label: fmt.fmtDist(v), tick: fmt.fmtTick(v), major: MAJOR_DIST.includes(v) };
      }),
    [fmt],
  );

  // Clic dans l'image : mise au point seule ; pour B, la distance est ramenée dans le repère d'A (B est reculé de `recoil`)
  const { distFactor, recoil } = r;
  const pickA = useCallback((d: number) => dispatch({ type: 'focusAt', value: d }), []);
  // (un point plus proche que le recul, d < recoil, est ramené à 0,3 m par le réducteur)
  const pickB = useCallback((d: number) => dispatch({ type: 'focusAt', value: d - recoil }), [recoil]);

  const subjectDist = state.subjectDist ?? state.dist;
  const scenes = [
    {
      id: 'a' as const,
      col: r.a,
      other: r.b,
      subjectDist,
      pick: pickA,
      lens: lensA,
      label: t('nettete.scene.a'),
      tag: t('nettete.colA'),
    },
    {
      id: 'b' as const,
      col: r.b,
      other: r.a,
      subjectDist: subjectDist * distFactor,
      pick: pickB,
      lens: lensB,
      label: t('nettete.scene.b'),
      tag: t('nettete.colB'),
    },
  ].map((sc) => ({
    ...sc,
    params: sceneParams(sc.col.sensor, sc.col.f, sc.col.N, sc.col.dist),
    exposure: ex[sc.id],
    look: lookParams(ex[sc.id].delta, ex.tint),
  }));
  const visible = narrow ? scenes.filter((sc) => sc.id === shown) : scenes;

  // --- Blocs, assemblés plus bas selon la largeur ---
  const sceneTools = (
    <div className="nt-scene-tools">
      <span className="nt-field">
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
      <span className="nt-field">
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
      <button
        type="button"
        className="nt-btn nt-viewfinder-toggle"
        aria-pressed={state.viewfinder}
        onClick={() => dispatch({ type: 'viewfinder', value: !state.viewfinder })}
      >
        {t('viewfinder.toggle')}
      </button>
      <button
        type="button"
        className="nt-btn nt-zone-toggle"
        aria-pressed={state.zone}
        onClick={() => dispatch({ type: 'zone', value: !state.zone })}
      >
        {t('zone.toggle')}
      </button>
      {narrow && (
        <div className="nt-scene-toggle" role="group" aria-label={t('nettete.sceneToggle')}>
          {scenes.map((sc) => (
            <button
              key={sc.id}
              type="button"
              className={`nt-btn nt-toggle-${sc.id}`}
              aria-pressed={shown === sc.id}
              onClick={() => setShown(sc.id)}
            >
              {sc.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const sceneFigure = (sc: (typeof scenes)[number]) => (
    <figure key={sc.id} className={`nt-scene nt-scene-${sc.id}`}>
      <div className="nt-scene-stage">
        <Loupe channel={sc.lens}>
          <SceneFrame
            label={sc.label}
            subject={state.subject}
            decor={state.decor}
            aspect={sc.col.sensor.w / sc.col.sensor.h}
            params={sc.params}
            look={sc.look}
            subjectDist={sc.subjectDist}
            onPickFocus={sc.pick}
            lens={sc.lens}
            zone={state.zone ? { near: sc.col.near, far: sc.col.far } : null}
          />
        </Loupe>
        {state.viewfinder && (
          <Viewfinder
            id={sc.id}
            col={sc.col}
            shutter={sc.exposure.shutter}
            iso={sc.exposure.iso}
            exposure={sc.exposure}
            subjectDist={sc.subjectDist}
            fps={state.expo.mode === 'video' ? state.expo.fps : null}
          />
        )}
      </div>
      <figcaption className="nt-reading">
        <span className="nt-tag">{sc.tag}</span> <span>{s.read(sc.col, sc.other, state.mode)}</span>
      </figcaption>
    </figure>
  );

  const sceneBlock = (
    <div className="nt-scenes">
      {sceneTools}
      {visible.map(sceneFigure)}
    </div>
  );

  const profileBlock = (
    <div className="nt-profile">
      <ProfileDiagram
        a={r.a}
        b={r.b}
        subjectDist={subjectDist}
        distFactor={distFactor}
        recoil={recoil}
        onDist={(m) => dispatch({ type: 'dist', value: m })}
      />
      <GradSlider
        label={t('nettete.dist')}
        steps={distSteps}
        index={distToSlider(state.dist)}
        onIndex={(i) => dispatch({ type: 'dist', value: sliderToDist(i) })}
        current={fmt.fmtDist(state.dist)}
      />
    </div>
  );

  const cardsBlock = (
    <div className="nt-cards-pair">
      <Cards id="a" col={r.a} capped={scenes[0].params.capped} exposure={ex.a} useCase={useCaseOf(r.a)} />
      <Cards id="b" col={r.b} capped={scenes[1].params.capped} exposure={ex.b} useCase={useCaseOf(r.b)}/>
    </div>
  );

  const controlsA = (
    <ColumnControls
      id="a"
      state={state.a}
      col={r.a}
      follows={false}
      onPatch={(patch) => dispatch({ type: 'col', col: 'a', patch })}
      onHyperfocal={() => dispatch({ type: 'hyperfocal', col: 'a' })}
    />
  );
  const controlsB = (
    <ColumnControls
      id="b"
      state={state.b}
      col={r.b}
      follows={state.mode !== 'libre'}
      onPatch={(patch) => dispatch({ type: 'col', col: 'b', patch })}
      onHyperfocal={() => dispatch({ type: 'hyperfocal', col: 'b' })}
    >
      {/* vitesse et ISO propres à B (priorité à l'ouverture, référence A) */}
      <ExposureSlidersB
        settings={state.expo}
        b={ex.b}
        video={state.expo.mode === 'video'}
        onPatch={(patch) => dispatch({ type: 'expo', patch })}
      />
    </ColumnControls>
  );
  const modeBar = (
    <ModeBar
      mode={state.mode}
      onMode={(m) => dispatch({ type: 'mode', value: m })}
      onSwap={() => dispatch({ type: 'swap' })}
    />
  );
  // Sous 800 px, seuls les réglages de la colonne affichée ; la barre des modes reste entre A et B
  const settings = (
    <div className="nt-settings">
      {(!narrow || shown === 'a') && controlsA}
      {modeBar}
      {(!narrow || shown === 'b') && controlsB}
    </div>
  );

  const presets = <QuickPresets onPreset={(id) => dispatch({ type: 'preset', id })} />;
  // écart aux mêmes vitesse et ISO (rawDelta) : ce que la phrase explique
  const extra = state.mode === 'equiv' ? s.exposureCompare(r.a, r.b, ex.a.rawDelta, ex.b.rawDelta) : '';
  const compare = (
    <p className="nt-compare">
      {s.compare(r.a, r.b, state.mode)}
      {extra ? ' ' + extra : ''}
    </p>
  );
  const realisme = (
    <RealismePanels
      settings={state.expo}
      derived={ex}
      decorEv={DECORS[state.decor].ev}
      decorKelvin={DECORS[state.decor].kelvin}
      onPatch={(patch) => dispatch({ type: 'expo', patch })}
      onExposeCorrectly={() => dispatch({ type: 'exposeCorrectly' })}
    />
  );

  if (narrow) {
    return (
      <div className="nettete is-narrow">
        {sceneBlock}
        {compare}
        {settings}
        {cardsBlock}
        {profileBlock}
        {presets}
        {realisme}
      </div>
    );
  }

  if (layout === 'wide') {
    return (
      <div className="nettete is-wide">
        <div className="nt-common-top">
          {profileBlock}
          {sceneTools}
        </div>
        <div className="nt-col nt-col-a">
          {sceneFigure(scenes[0])}
          <Cards id="a" col={r.a} capped={scenes[0].params.capped} exposure={ex.a} useCase={useCaseOf(r.a)} />
          {controlsA}
        </div>
        <div className="nt-col nt-col-b">
          {sceneFigure(scenes[1])}
          <Cards id="b" col={r.b} capped={scenes[1].params.capped} exposure={ex.b} useCase={useCaseOf(r.b)}/>
          {controlsB}
        </div>
        {modeBar}
        {presets}
        {compare}
        {realisme}
      </div>
    );
  }

  return (
    <div className="nettete">
      <div className="nt-left">
        {profileBlock}
        {cardsBlock}
        {settings}
        {presets}
      </div>
      <div className="nt-right">{sceneBlock}</div>
      {compare}
      {realisme}
    </div>
  );
}
