/* =====================================================================
   Écran Netteté : possède l'état (useReducer) et assemble schéma de
   profil, cartes, scènes A et B, phrases, réglages et préréglages.
   Trois dispositions (hook useLayout, selon la largeur de #root, seuils dans
   shell/breakpoints.ts ; largeurs de fenêtre équivalentes ci-dessous) :
   - Large (≥ 1 400 px) : en haut le schéma et la distance ; deux colonnes
     A | B bien séparées, coiffées des outils de scène (sujet, décor,
     viseur) pour A et de la barre des modes pour B (scène et phrase de
     lecture, cartes, réglages) ; dessous les préréglages et la phrase de
     comparaison.
   - Bureau (800 à 1 399 px) : à gauche schéma, distance, cartes, réglages
     A/B et préréglages ; à droite les deux scènes ; la phrase de
     comparaison en pleine largeur dessous.
   - Étroite (< 800 px) : une seule scène montée (bascule A/B), puis les réglages
   de la colonne affichée, les cartes, le schéma et les préréglages. Ce
   sont l'ordre du DOM et celui de lecture (pas de propriété CSS order).
   ===================================================================== */
import { useCallback, useId, useMemo, useReducer, useState, type JSX } from 'react';
import { DIST_STEPS, derive, distToSlider, sliderToDist } from '../../core/nettete';
import { deriveExposure } from '../../core/exposure-model';
import { useCaseOf } from '../../core/use-case';
import { useI18n } from '../../i18n';
import { DECORS, SUBJECTS } from '../../render/catalog';
import { lookParams, sceneParams } from '../../render/params';
import { SceneFrame } from '../../render/SceneFrame';
import { initialState, reducer, selectInput, type DecorId, type SubjectId } from '../../state/store';
import { ProfileDiagram } from '../diagram/ProfileDiagram';
import { BREAKPOINTS } from '../shell/breakpoints';
import { useRootWidth } from '../shell/useRootWidth';
import { Cards } from './Cards';
import { ColumnControls, ModeBar } from './ColumnControls';
import { GradSlider, type GradStep } from './GradSlider';
import { ViewfinderIcon, ZoneIcon } from './icons';
import { Loupe } from './Loupe';
import { LoupeSettings } from './LoupeSettings';
import { useLoupeSettings } from './useLoupeSettings';
import { createLensChannel } from '../../render/lens-channel';
import { QuickPresets } from './QuickPresets';
import { Viewfinder } from './Viewfinder';
import './nettete.css';

// Crans gradués du curseur de distance (30 m omis : son étiquette touchait celle de ∞)
const MAJOR_DIST = [0.5, 1, 2, 5, 10, Infinity];

type Layout = 'narrow' | 'desktop' | 'wide';

/** Disposition selon la largeur de #root (pas celle de la fenêtre) ; « desktop » si elle n'est pas mesurable (jsdom). */
function useLayout(): Layout {
  const width = useRootWidth();
  if (width === null) return 'desktop';
  if (width < BREAKPOINTS.narrow) return 'narrow';
  return width >= BREAKPOINTS.wide ? 'wide' : 'desktop';
}

export function NettetePanel(): JSX.Element {
  const { t, fmt, s } = useI18n();
  const [state, dispatch] = useReducer(reducer, initialState);
  const r = derive(selectInput(state));
  const ex = deriveExposure({
    decorEv: DECORS[state.decor].ev,
    decorKelvin: DECORS[state.decor].kelvin,
    NA: r.a.N,
    NB: r.b.N,
  });
  // B garde la vitesse et l'ISO d'A, mais son image est rendue à la luminosité d'A : l'œil juge le flou
  const look = lookParams(ex.a.gap, ex.tint);
  const layout = useLayout();
  const narrow = layout === 'narrow';
  const [shown, setShown] = useState<'a' | 'b'>('a');
  const lensA = useMemo(createLensChannel, []);
  const lensB = useMemo(createLensChannel, []);
  const loupe = useLoupeSettings();
  // Les canaux sont lus hors de React, à chaque rendu de la loupe
  for (const c of [lensA, lensB]) {
    c.zoom = loupe.zoom;
    c.showZone = loupe.showZone;
  }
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
    look,
  }));
  for (const sc of scenes) sc.lens.limits = { near: sc.col.near, far: sc.col.far };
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
        <ViewfinderIcon />
        {t('viewfinder.toggle')}
      </button>
      <button
        type="button"
        className="nt-btn nt-zone-toggle"
        aria-pressed={state.zone}
        onClick={() => dispatch({ type: 'zone', value: !state.zone })}
      >
        <ZoneIcon />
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
        <Loupe channel={sc.lens} zoom={loupe.zoom}>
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
            exposure={sc.exposure}
            subjectDist={sc.subjectDist}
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
      <Cards id="a" col={r.a} capped={scenes[0].params.capped} gapB={null} useCase={useCaseOf(r.a)} />
      <Cards id="b" col={r.b} capped={scenes[1].params.capped} gapB={ex.b.gap} useCase={useCaseOf(r.b)} />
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
    />
  );
  const modeBar = (
    <ModeBar
      mode={state.mode}
      onMode={(m) => dispatch({ type: 'mode', value: m })}
      onSwap={() => dispatch({ type: 'swap' })}
    />
  );
  // En disposition étroite (#root < 752 px, soit une fenêtre < 800 px), seuls les réglages de la colonne affichée ; la barre des modes reste entre A et B
  const settings = (
    <div className="nt-settings">
      {(!narrow || shown === 'a') && controlsA}
      {modeBar}
      {(!narrow || shown === 'b') && controlsB}
    </div>
  );

  const presets = <QuickPresets onPreset={(id) => dispatch({ type: 'preset', id })} />;
  // lumière reçue par B aux réglages d'A : ce que la phrase explique
  const extra = state.mode === 'equiv' ? s.exposureCompare(r.a, r.b, ex.b.gap) : '';
  const compare = (
    <p className="nt-compare">
      {s.compare(r.a, r.b, state.mode)}
      {extra ? ' ' + extra : ''}
    </p>
  );
  const loupeBlock = <LoupeSettings {...loupe} />;
  if (narrow) {
    return (
      <div className="nettete is-narrow">
        {sceneBlock}
        {compare}
        {settings}
        {cardsBlock}
        {profileBlock}
        {presets}
        {loupeBlock}
      </div>
    );
  }

  if (layout === 'wide') {
    return (
      <div className="nettete is-wide">
        <div className="nt-common-top">
          {profileBlock}
        </div>
        {sceneTools}
        <div className="nt-col nt-col-a">
          {sceneFigure(scenes[0])}
          <Cards id="a" col={r.a} capped={scenes[0].params.capped} gapB={null} useCase={useCaseOf(r.a)} />
          {controlsA}
        </div>
        {modeBar}
        <div className="nt-col nt-col-b">
          {sceneFigure(scenes[1])}
          <Cards id="b" col={r.b} capped={scenes[1].params.capped} gapB={ex.b.gap} useCase={useCaseOf(r.b)} />
          {controlsB}
        </div>
        {presets}
        {compare}
        {loupeBlock}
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
      {loupeBlock}
    </div>
  );
}
