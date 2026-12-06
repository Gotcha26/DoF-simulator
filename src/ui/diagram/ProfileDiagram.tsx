import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { DIST_STEPS, distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { useI18n } from '../../i18n';
import './diagram.css';
import { distAt, infX, xOf, zoneSpan } from './geometry';

// Le viewBox prend la largeur rendue du SVG (mesurée) : une unité = un pixel CSS, les textes gardent
// leur taille réelle. Repli à 1000 sans ResizeObserver (jsdom) ou avant la première mesure.
const FALLBACK_W = 1000;
const NARROW_W = 480; // en dessous : graduations allégées
const MARGIN = 60; // place du photographe, à gauche de l'échelle
const RIGHT_PAD = 6;
const ROW_H = 84;
const ROW_Y = [ROW_H / 2, ROW_H * 1.5]; // centres des rangées A et B
const AXIS_Y = ROW_H * 2 + 14;
const VIEW_H = AXIS_Y + 26;
const CONE_HALF_MAX = ROW_H / 2 - 6; // le cône ne déborde pas de sa rangée
const BAND_H = 22;
const CAM_X = -MARGIN / 2; // abscisse du photographe, dans le repère de l'échelle
const MARKER_Y = (row: number): number => ROW_Y[row] - BAND_H / 2 - 10; // pastille du sujet, au-dessus de la bande
// Graduations candidates : toutes en large, une sélection sous 480 px
const TICKS = [0.3, 0.5, 1, 2, 3, 5, 10, 20, 50, 100];
const TICKS_NARROW = [0.5, 1, 2, 5, 10, 30];
// Ordre de préférence quand deux étiquettes se chevauchent (les premières restent)
const TICK_PRIORITY = [1, 10, 2, 5, 0.5, 30, 3, 20, 50, 100, 0.3];
const CHAR_W = 7.2; // largeur moyenne d'un caractère à 12 px (estimation prudente)
const LABEL_GAP = 6;

const finiOu = (v: number, repli: number): number => (Number.isFinite(v) ? v : repli);
const labelW = (s: string): number => s.length * CHAR_W;

/** Largeur rendue du SVG, suivie par ResizeObserver ; FALLBACK_W en son absence. */
function useMeasuredWidth(ref: RefObject<SVGSVGElement | null>): number {
  const [w, setW] = useState(FALLBACK_W);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const width = Math.round(entries[0]?.contentRect.width ?? 0);
      if (width > 0) setW(width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/** Graduations qui tiennent sans chevauchement, ∞ compris (toujours gardé). */
function fitTicks(candidates: number[], label: (d: number) => string, scaleW: number, infLabel: string) {
  const span = (x: number, s: string): [number, number] => [x - labelW(s) / 2, x + labelW(s) / 2];
  const kept: [number, number][] = [span(infX(scaleW), infLabel)];
  const out: number[] = [];
  const order = [...candidates].sort((p, q) => TICK_PRIORITY.indexOf(p) - TICK_PRIORITY.indexOf(q));
  for (const d of order) {
    const [l, r] = span(xOf(d, scaleW), label(d));
    if (kept.every(([kl, kr]) => r + LABEL_GAP <= kl || l >= kr + LABEL_GAP)) {
      kept.push([l, r]);
      out.push(d);
    }
  }
  return out.sort((p, q) => p - q);
}

export function ProfileDiagram(p: {
  a: Column;
  b: Column;
  subjectDist: number;
  /** Facteur de distance de B (mode cadrage) : B est à subjectDist × distFactor. */
  distFactor?: number;
  onDist(m: number): void;
}) {
  const { t, fmt } = useI18n();
  const svgRef = useRef<SVGSVGElement>(null);
  const viewW = useMeasuredWidth(svgRef);
  const scaleW = viewW - MARGIN - RIGHT_PAD; // largeur confiée à la géométrie
  const dragging = useRef(false);
  const cols = [
    { id: 'a' as const, col: p.a, label: t('diagram.colA') },
    { id: 'b' as const, col: p.b, label: t('diagram.colB') },
  ];

  const idx = distToSlider(p.subjectDist);
  // Repère du sujet par rangée : A à la distance du curseur, B à cette distance × distFactor
  const markers = [
    { id: 'a' as const, x: xOf(p.subjectDist, scaleW) },
    { id: 'b' as const, x: xOf(p.subjectDist * (p.distFactor ?? 1), scaleW) },
  ];
  const ticks = fitTicks(viewW < NARROW_W ? TICKS_NARROW : TICKS, fmt.fmtDist, scaleW, t('diagram.infinity'));

  // Position du pointeur dans le repère de l'échelle (unités du viewBox)
  function pointerX(e: PointerEvent<SVGSVGElement>): number | null {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return ((e.clientX - rect.left) * viewW) / rect.width - MARGIN;
  }

  // La valeur transmise est dans le repère d'A (celui du curseur de distance)
  function deplacer(e: PointerEvent<SVGSVGElement>) {
    const x = pointerX(e);
    if (x !== null) p.onDist(distAt(x, scaleW));
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    // Bouton principal seulement (pas de clic droit ni de second doigt)
    if (e.button !== 0 || !e.isPrimary) return;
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
      ref={svgRef}
      className="profile-diagram"
      viewBox={`0 0 ${viewW} ${VIEW_H}`}
      role="group"
      aria-label={t('diagram.title')}
      onPointerDown={onPointerDown}
      onPointerMove={(e) => dragging.current && e.isPrimary && deplacer(e)}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
    >
      <g transform={`translate(${MARGIN} 0)`}>
        {cols.map(({ id, col, label }, i) => {
          const y = ROW_Y[i];
          const zone = zoneSpan(col, scaleW);
          const largeur = Math.max(zone.x2 - zone.x1, 1);
          // Cône de champ vertical : demi-hauteur à la fin de l'échelle, bornée à la rangée
          const longueur = infX(scaleW) - CAM_X;
          const demi = Math.min(CONE_HALF_MAX, Math.tan((finiOu(col.fov.v, 0) / 2) * (Math.PI / 180)) * longueur);
          const hyperX = xOf(finiOu(col.hyper, Infinity), scaleW);
          const hyperText = `${t('diagram.hyperfocal')} ${fmt.fmtDist(col.hyper)}`;
          // Étiquette d'hyperfocale centrée sur son trait, mais gardée dans le cadre
          const demiTexte = labelW(hyperText) / 2;
          const hyperLabelX = Math.min(Math.max(hyperX, demiTexte - MARGIN), scaleW + RIGHT_PAD - demiTexte);
          return (
            <g key={id} className={`row row-${id}`}>
              <text className="col-label" x={-MARGIN + 6} y={y - ROW_H / 2 + 16}>{label}</text>
              <path
                className="cone"
                d={`M ${CAM_X} ${y} L ${infX(scaleW)} ${y - demi} L ${infX(scaleW)} ${y + demi} Z`}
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
              <line className="hyper" x1={hyperX} x2={hyperX} y1={y - BAND_H / 2 - 6} y2={y + BAND_H / 2 + 6} />
              <text className="hyper-label" x={hyperLabelX} y={y + BAND_H / 2 + 19} textAnchor="middle">
                {hyperText}
              </text>
            </g>
          );
        })}

        <g className="axis" aria-hidden="true">
          <line x1="0" x2={scaleW} y1={AXIS_Y} y2={AXIS_Y} />
          {ticks.map((d) => (
            <g key={d}>
              <line x1={xOf(d, scaleW)} x2={xOf(d, scaleW)} y1={AXIS_Y} y2={AXIS_Y + 6} />
              <text x={xOf(d, scaleW)} y={AXIS_Y + 20} textAnchor="middle">{fmt.fmtDist(d)}</text>
            </g>
          ))}
          <line x1={infX(scaleW)} x2={infX(scaleW)} y1={AXIS_Y} y2={AXIS_Y + 6} />
          <text x={infX(scaleW)} y={AXIS_Y + 20} textAnchor="middle">{t('diagram.infinity')}</text>
        </g>

        {/* Repère de B : informatif, il suit celui d'A (× distFactor en mode cadrage) */}
        <g className="subject subject-b" aria-hidden="true">
          <line data-marker="b" x1={markers[1].x} x2={markers[1].x} y1={ROW_H} y2={AXIS_Y} />
          <circle cx={markers[1].x} cy={MARKER_Y(1)} r="6" />
        </g>

        {/* Repère d'A : c'est le curseur (clavier et pointeur) */}
        <g
          className="subject subject-a"
          role="slider"
          tabIndex={0}
          aria-valuemin={0}
          aria-valuemax={DIST_STEPS}
          aria-valuenow={idx}
          aria-valuetext={fmt.fmtDist(p.subjectDist)}
          aria-label={t('diagram.subject')}
          onKeyDown={onKeyDown}
        >
          <line data-marker="a" x1={markers[0].x} x2={markers[0].x} y1="4" y2={ROW_H} />
          <circle cx={markers[0].x} cy={MARKER_Y(0)} r="8" />
        </g>
      </g>
    </svg>
  );
}
