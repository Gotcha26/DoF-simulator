/* Panneau Exposition : photo / vidéo, vitesse, ISO, balance des blancs. */
import { useEffect, useId, useRef, useState, type JSX } from 'react';
import {
  ISOS,
  SHUTTER_SPEEDS,
  VIDEO_SYSTEMS,
  WB_MODES,
  nearestIso,
  shutter180,
  videoShutters,
  type VideoSystem,
  type WbMode,
} from '../../core/exposure';
import { COMP_RANGE, KELVIN_RANGE, type ExposureDerived, type ExposureSettings } from '../../core/exposure-model';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';
import type { StringKey } from '../../i18n/types';

const SYSTEMS = Object.keys(VIDEO_SYSTEMS) as VideoSystem[];
// Crans de la correction de B, en tiers d'IL, du plus clair au plus sombre (+5 → −5 IL)
const COMP_THIRDS = Array.from({ length: (COMP_RANGE[1] - COMP_RANGE[0]) * 3 + 1 }, (_, i) => COMP_RANGE[1] * 3 - i);

export function ExposurePanel(p: {
  settings: ExposureSettings;
  derived: ExposureDerived;
  onPatch(patch: Partial<ExposureSettings>): void;
  onExposeCorrectly(): void;
}): JSX.Element {
  const { t, format, fmt, s: phrases } = useI18n();
  const { settings: s, derived: d } = p;
  const sysId = useId();
  const fpsId = useId();
  const shutterId = useId();
  const isoId = useId();
  const wbId = useId();
  const wbKId = useId();
  const compBId = useId();
  const video = s.mode === 'video';

  // Kelvin : texte local, le réducteur ne borne qu'une valeur complète (sinon « 6500 » devient 2500 puis 10000)
  const [wbText, setWbText] = useState(String(s.wbK));
  const wbSent = useRef(s.wbK);
  useEffect(() => {
    setWbText(String(s.wbK));
    wbSent.current = s.wbK;
  }, [s.wbK]);
  const sendWbK = (v: number) => {
    if (v === wbSent.current) return;
    wbSent.current = v;
    p.onPatch({ wbK: v });
  };
  const inKelvinRange = (v: number) => Number.isFinite(v) && v >= KELVIN_RANGE[0] && v <= KELVIN_RANGE[1];
  const commitWbK = () => {
    const v = Number(wbText);
    if (wbText.trim() === '' || !Number.isFinite(v)) {
      setWbText(String(s.wbK));
      return;
    }
    const bounded = Math.min(KELVIN_RANGE[1], Math.max(KELVIN_RANGE[0], Math.round(v)));
    setWbText(String(bounded));
    sendWbK(bounded);
  };

  const shutters = video ? videoShutters(s.system, s.fps) : SHUTTER_SPEEDS;
  // En vidéo, une vitesse manuelle est ramenée au cran permis : on montre ce cran
  const shutterValue = s.shutter === 'auto' ? 'auto' : String(video ? d.shutter : s.shutter);
  const isoValue = s.iso === 'auto' ? 'auto' : String(s.iso);

  return (
    <div className="rl-body">
      <div className="rl-field">
        <span className="rl-legend">{t('expo.mode')}</span>
        <div className="rl-modes" role="group" aria-label={t('expo.mode')}>
          <button type="button" className="nt-btn" aria-pressed={!video} onClick={() => p.onPatch({ mode: 'photo' })}>
            {t('expo.photo')}
          </button>
          <button type="button" className="nt-btn" aria-pressed={video} onClick={() => p.onPatch({ mode: 'video' })}>
            {t('expo.video')}
          </button>
        </div>
      </div>

      {video && (
        <>
          <div className="rl-field">
            <label htmlFor={sysId}>{t('expo.system')}</label>
            <select
              id={sysId}
              value={s.system}
              onChange={(e) => {
                const system = e.currentTarget.value as VideoSystem;
                p.onPatch({ system, fps: VIDEO_SYSTEMS[system].fps[0] });
              }}
            >
              {SYSTEMS.map((sys) => (
                <option key={sys} value={sys}>
                  {sys}
                </option>
              ))}
            </select>
          </div>
          <div className="rl-field">
            <label htmlFor={fpsId}>{t('expo.fps')}</label>
            <select id={fpsId} value={String(s.fps)} onChange={(e) => p.onPatch({ fps: Number(e.currentTarget.value) })}>
              {VIDEO_SYSTEMS[s.system].fps.map((f) => (
                <option key={f} value={String(f)}>
                  {format('viewfinder.fps', { fps: String(f) })}
                </option>
              ))}
            </select>
          </div>
        </>
      )}

      <div className="rl-field">
        <label htmlFor={shutterId}>{t('expo.shutter')}</label>
        <div className="rl-pair">
          <select
            id={shutterId}
            value={shutterValue}
            onChange={(e) => {
              const v = e.currentTarget.value;
              p.onPatch({ shutter: v === 'auto' ? 'auto' : Number(v) });
            }}
          >
            <option value="auto">{t('expo.auto')}</option>
            {shutters.map((v) => (
              <option key={v} value={String(v)}>
                {fmt.fmtShutter(v)}
              </option>
            ))}
          </select>
          {s.shutter === 'auto' && <output htmlFor={shutterId}>{fmt.fmtShutter(d.shutter)}</output>}
        </div>
      </div>

      <div className="rl-field">
        <label htmlFor={isoId}>{t('expo.iso')}</label>
        <div className="rl-pair">
          <select
            id={isoId}
            value={isoValue}
            onChange={(e) => {
              const v = e.currentTarget.value;
              p.onPatch({ iso: v === 'auto' ? 'auto' : Number(v) });
            }}
          >
            <option value="auto">{t('expo.auto')}</option>
            {ISOS.map((v) => (
              <option key={v} value={String(v)}>
                {v}
              </option>
            ))}
          </select>
          {s.iso === 'auto' && <output htmlFor={isoId}>{`${nearestIso(d.iso)}${NBSP}${t('unit.iso')}`}</output>}
        </div>
      </div>

      {video && (
        <>
          <p className="rl-note">{format('expo.rule180', { value: fmt.fmtShutter(shutter180(s.system, s.fps)) })}</p>
          {d.flickerSafe !== null && (
            <p className="rl-note">{d.flickerSafe ? t('expo.flickerSafe') : t('expo.flickerWarn')}</p>
          )}
        </>
      )}

      <div className="rl-field">
        <label htmlFor={wbId}>{t('expo.wb')}</label>
        <select id={wbId} value={s.wb} onChange={(e) => p.onPatch({ wb: e.currentTarget.value as WbMode })}>
          {WB_MODES.map((m) => (
            <option key={m} value={m}>
              {t(`expo.wb.${m}` as StringKey)}
            </option>
          ))}
        </select>
      </div>
      {s.wb === 'kelvin' && (
        <div className="rl-field">
          <label htmlFor={wbKId}>{t('expo.wbK')}</label>
          <input
            id={wbKId}
            type="number"
            min={KELVIN_RANGE[0]}
            max={KELVIN_RANGE[1]}
            step={100}
            value={wbText}
            onChange={(e) => {
              const text = e.currentTarget.value;
              setWbText(text);
              const v = Number(text);
              if (text.trim() !== '' && inKelvinRange(v)) sendWbK(v);
            }}
            onBlur={commitWbK}
            onKeyDown={(e) => {
              if (e.key === 'Enter') commitWbK();
            }}
          />
        </div>
      )}

      <div className="rl-field">
        <label htmlFor={compBId}>{t('expo.compB')}</label>
        <select
          id={compBId}
          value={s.compB === 'align' ? 'align' : String(Math.round(s.compB * 3))}
          onChange={(e) => {
            const v = e.currentTarget.value;
            p.onPatch({ compB: v === 'align' ? 'align' : Number(v) / 3 });
          }}
        >
          <option value="align">{t('expo.compB.align')}</option>
          {COMP_THIRDS.map((n) => (
            <option key={n} value={String(n)}>
              {phrases.exposureStops(n / 3)}
            </option>
          ))}
        </select>
      </div>

      <button type="button" className="nt-btn" onClick={p.onExposeCorrectly}>
        {t('expo.expose')}
      </button>
    </div>
  );
}
