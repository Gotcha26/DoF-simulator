import { useRef, type KeyboardEvent, type PointerEvent } from 'react';
import { DIST_STEPS, distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { useI18n } from '../../i18n';
import './diagram.css';
import { distAt, infX, xOf, zoneSpan } from './geometry';

// Repère logique du SVG (le CSS le rend fluide)
const VIEW_W = 1000;
const MARGIN = 60; // place du photographe, à gauche de l'échelle
const SCALE_W = VIEW_W - MARGIN - 6; // largeur confiée à la géométrie
const ROW_H = 130;
const ROW_Y = [ROW_H / 2, ROW_H * 1.5]; // centres des rangées A et B
const AXIS_Y = ROW_H * 2 + 20;
const VIEW_H = AXIS_Y + 40;
const CONE_HALF_MAX = ROW_H / 2 - 8; // le cône ne déborde pas de sa rangée
const BAND_H = 26;
const CAM_X = -MARGIN / 2; // abscisse du photographe, dans le repère de l'échelle
const TICKS = [0.3, 0.5, 1, 2, 3, 5, 10, 20, 50, 100];

const finiOu = (v: number, repli: number): number => (Number.isFinite(v) ? v : repli);

export function ProfileDiagram(p: { a: Column; b: Column; subjectDist: number; onDist(m: number): void }) {
  const { t, fmt } = useI18n();
  const dragging = useRef(false);
  const cols = [
    { id: 'a' as const, col: p.a, label: t('diagram.colA') },
    { id: 'b' as const, col: p.b, label: t('diagram.colB') },
  ];

  const idx = distToSlider(p.subjectDist);
  const subjectX = xOf(p.subjectDist, SCALE_W);

  // Position du pointeur dans le repère de l'échelle (unités du viewBox)
  function pointerX(e: PointerEvent<SVGSVGElement>): number | null {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return ((e.clientX - rect.left) * VIEW_W) / rect.width - MARGIN;
  }

  function deplacer(e: PointerEvent<SVGSVGElement>) {
    const x = pointerX(e);
    if (x !== null) p.onDist(distAt(x, SCALE_W));
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    deplacer(e);
  }

  function onPointerUp(e: PointerEvent<SVGSVGElement>) {
    dragging.current = false;
    e.currentTarget.releasePointerCapture?.(e.pointerId);
  }

  function onKeyDown(e: KeyboardEvent<SVGGElement>) {
    let next: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') next = sliderToDist(idx + 1);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') next = sliderToDist(idx - 1);
    else if (e.key === 'Home') next = sliderToDist(0);
    else if (e.key === 'End') next = Infinity;
    if (next === null) return;
    e.preventDefault();
    p.onDist(next);
  }

  return (
    <svg
      className="profile-diagram"
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      role="group"
      aria-label={t('diagram.title')}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => dragging.current && deplacer(e)}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <g transform={`translate(${MARGIN} 0)`}>
        {cols.map(({ id, col, label }, i) => {
          const y = ROW_Y[i];
          const zone = zoneSpan(col, SCALE_W);
          const largeur = Math.max(zone.x2 - zone.x1, 1);
          // Cône de champ vertical : demi-hauteur à la fin de l'échelle, bornée à la rangée
          const longueur = infX(SCALE_W) - CAM_X;
          const demi = Math.min(CONE_HALF_MAX, Math.tan((finiOu(col.fov.v, 0) / 2) * (Math.PI / 180)) * longueur);
          const hyperX = xOf(finiOu(col.hyper, Infinity), SCALE_W);
          return (
            <g key={id} className={`row row-${id}`}>
              <text className="col-label" x={-MARGIN + 6} y={y - ROW_H / 2 + 18}>{label}</text>
              <path
                className="cone"
                d={`M ${CAM_X} ${y} L ${infX(SCALE_W)} ${y - demi} L ${infX(SCALE_W)} ${y + demi} Z`}
              />
              <g className="camera" aria-hidden="true">
                <rect x={CAM_X - 14} y={y - 9} width="22" height="18" rx="3" />
                <rect x={CAM_X + 8} y={y - 5} width="8" height="10" />
              </g>
              <rect
                className="sharp"
                data-col={id}
                data-open={zone.open ? 'true' : 'false'}
                x={zone.x1}
                y={y - BAND_H / 2}
                width={largeur}
                height={BAND_H}
              >
                <title>{`${t('diagram.sharpZone')} ${label}`}</title>
              </rect>
              {zone.open && (
                <path
                  className="open-arrow"
                  d={`M ${zone.x2 - 2} ${y - 8} L ${zone.x2 + 12} ${y} L ${zone.x2 - 2} ${y + 8} Z`}
                />
              )}
              <line className="hyper" x1={hyperX} x2={hyperX} y1={y - BAND_H / 2 - 8} y2={y + BAND_H / 2 + 8} />
              <text className="hyper-label" x={hyperX} y={y + BAND_H / 2 + 22} textAnchor="middle">
                {`${t('diagram.hyperfocal')} ${fmt.fmtDist(col.hyper)}`}
              </text>
            </g>
          );
        })}

        <g className="axis" aria-hidden="true">
          <line x1="0" x2={SCALE_W} y1={AXIS_Y} y2={AXIS_Y} />
          {TICKS.map((d) => (
            <g key={d}>
              <line x1={xOf(d, SCALE_W)} x2={xOf(d, SCALE_W)} y1={AXIS_Y} y2={AXIS_Y + 6} />
              <text x={xOf(d, SCALE_W)} y={AXIS_Y + 22} textAnchor="middle">{fmt.fmtDist(d)}</text>
            </g>
          ))}
          <line x1={infX(SCALE_W)} x2={infX(SCALE_W)} y1={AXIS_Y} y2={AXIS_Y + 6} />
          <text x={infX(SCALE_W)} y={AXIS_Y + 22} textAnchor="middle">{t('diagram.infinity')}</text>
        </g>

        <g
          className="subject"
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={DIST_STEPS}
          aria-valuenow={idx}
          aria-valuetext={fmt.fmtDist(p.subjectDist)}
          aria-label={t('diagram.subject')}
          onKeyDown={onKeyDown}
        >
          <line x1={subjectX} x2={subjectX} y1="4" y2={AXIS_Y} />
          <circle cx={subjectX} cy={ROW_H} r="10" />
        </g>
      </g>
    </svg>
  );
}
