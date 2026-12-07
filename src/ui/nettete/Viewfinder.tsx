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
    s.exposureDelta(exposure.delta),
  ];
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
      </div>
    </div>
  );
}
