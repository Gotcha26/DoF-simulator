/* =====================================================================
   Viseur superposé à la scène : coins de cadre, repère de mise au point
   (net / flou) et bandeau des réglages. Purement informatif.
   ===================================================================== */
import type { JSX } from 'react';
import type { ColExposure } from '../../core/exposure-model';
import { nearestIso } from '../../core/exposure';
import { inSharpZone, type Column } from '../../core/nettete';
import { useI18n } from '../../i18n';
import { NBSP } from '../../i18n/format';

const METER_STEP = 7; // écart entre deux graduations (1 IL), en unités du dessin
const METER_MAX = 3; // l'échelle va de −3 à +3 IL ; au-delà, le curseur bute et passe en alerte

/**
 * Indicateur d'exposition à barres, repris du viseur de jherr (MonitorView.tsx) : graduations de −3 à
 * +3 IL (celle du centre plus haute), ligne de base, curseur triangulaire sous l'échelle.
 */
function ExposureMeter({ value, label }: { value: number; label: string }): JSX.Element {
  const ev = Math.max(-METER_MAX, Math.min(METER_MAX, value));
  const out = Math.abs(value) > METER_MAX;
  const w = METER_STEP * METER_MAX;
  return (
    <svg className="nt-vf-meter" role="img" aria-label={label} viewBox={`${-w - 3} -5 ${2 * w + 6} 10`}>
      {[-3, -2, -1, 0, 1, 2, 3].map((v) => (
        <line key={v} className="nt-vf-tick" x1={v * METER_STEP} y1={v === 0 ? -4 : -2.5} x2={v * METER_STEP} y2={0} />
      ))}
      <line className="nt-vf-base" x1={-w} y1={0} x2={w} y2={0} />
      <path
        className={`nt-vf-needle${out ? ' is-out' : ''}`}
        data-ev={String(Math.round(ev * 100) / 100)}
        d={`M${ev * METER_STEP} 1 l-2 3 h4 z`}
      />
    </svg>
  );
}

export function Viewfinder({
  id,
  col,
  shutter,
  iso,
  exposure,
  subjectDist,
  fps,
}: {
  id: 'a' | 'b';
  col: Column;
  shutter: number;
  iso: number;
  exposure: ColExposure;
  subjectDist: number;
  fps: number | null; // non null en vidéo
}): JSX.Element {
  const { t, format, fmt, s } = useI18n();
  const sharp = inSharpZone(col, subjectDist);
  const items = [
    `${fmt.fmt(col.f)}${NBSP}${t('unit.mm')}`,
    fmt.fmtAperture(col.N),
    fmt.fmtShutter(shutter),
    `${t('unit.iso')}${NBSP}${nearestIso(iso, 50)}`,
  ];
  // Curseur : la correction de B quand il y en a une (comme un appareil réglé avec une correction
  // d'exposition), sinon l'écart réel ; A n'a jamais de correction
  const meter = Math.abs(exposure.correction) >= 0.05 ? exposure.correction : exposure.delta;
  if (fps !== null) items.push(format('viewfinder.fps', { fps: String(fps) }));
  return (
    <div className="nt-vf" role="group" aria-label={format('viewfinder.label', { col: t(id === 'a' ? 'nettete.colA' : 'nettete.colB') })}>
      <span className="nt-vf-corner nt-vf-tl" aria-hidden="true" />
      <span className="nt-vf-corner nt-vf-tr" aria-hidden="true" />
      <span className="nt-vf-corner nt-vf-bl" aria-hidden="true" />
      <span className="nt-vf-corner nt-vf-br" aria-hidden="true" />
      <span className={`nt-vf-af ${sharp ? 'is-sharp' : 'is-unsharp'}`}>
        <span className="nt-sr-only">{t(sharp ? 'viewfinder.sharp' : 'viewfinder.unsharp')}</span>
      </span>
      <div className="nt-vf-bar">
        {items.map((text, i) => (
          <span key={i}>{text}</span>
        ))}
        <ExposureMeter value={meter} label={format('viewfinder.meter', { value: s.exposureDelta(meter) })} />
        {Math.abs(meter) >= 0.15 && <span className="nt-vf-ev">{s.exposureDelta(meter)}</span>}
      </div>
    </div>
  );
}
