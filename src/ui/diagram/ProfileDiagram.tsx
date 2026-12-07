import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { DIST_STEPS, distToSlider, sliderToDist, type Column } from '../../core/nettete';
import { useI18n } from '../../i18n';
import './diagram.css';
import { distAt, infX, recoilFor, shiftFor, xFromB, xOf, zoneSpan, zoneSpanFromB } from './geometry';

// Le viewBox prend la largeur rendue du SVG (mesurée) : une unité = un pixel CSS, les textes gardent
// leur taille réelle. Repli à 1000 sans ResizeObserver (jsdom) ou avant la première mesure.
const FALLBACK_W = 1000;
const NARROW_W = 480; // en dessous : graduations allégées
const MARGIN = 60; // place du photographe, à gauche de l'échelle
const RIGHT_PAD = 6;
const ROW_H = 96;
const ROW_Y = [ROW_H / 2, ROW_H * 1.5]; // centres des rangées A et B
const AXIS_Y = ROW_H * 2 + 14;
const VIEW_H = AXIS_Y + 26;
const CONE_HALF_MAX = ROW_H / 2 - 4; // le cône ne déborde pas de sa rangée
// Demi-angle vertical (30°) qui remplit la rangée : en deçà, la demi-hauteur du cône suit tan(v/2),
// si bien qu'un 24 mm (v/2 ≈ 27°) et un 200 mm (v/2 ≈ 3,4°) donnent des cônes nettement différents
const CONE_TAN_FULL = Math.tan(Math.PI / 6);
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
/** Milieu de la zone ∞ (du bord ∞ à la fin de l'échelle) : place de l'étiquette « ∞ ». */
const infMid = (scaleW: number): number => (infX(scaleW) + scaleW) / 2;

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
  const kept: [number, number][] = [span(infMid(scaleW), infLabel)];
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
  /** Recul réel de B (celui de `derive`) ; absent : déduit de distFactor et du sujet. */
  recoil?: number;
  onDist(m: number): void;
}) {
  const { t, fmt } = useI18n();
  const svgRef = useRef<SVGSVGElement>(null);
  const viewW = useMeasuredWidth(svgRef);
  // B recule : sa rangée glisse vers la gauche de `shift` ; la marge gauche grandit d'autant.
  // Forme close : shift = c · scaleW avec scaleW = avail − shift, d'où shift = c · avail / (1 + c)
  const k = p.distFactor ?? 1;
  const avail = viewW - MARGIN - RIGHT_PAD;
  const c = shiftFor(k, 1);
  const shift = c > 0 ? (c * avail) / (1 + c) : c * avail;
  const leftMargin = MARGIN + Math.max(0, shift);
  const scaleW = viewW - leftMargin - RIGHT_PAD; // largeur confiée à la géométrie
  // Recul réel de B derrière A : ses distances se lisent sur l'axe d'A à v − recul
  const recoil = p.recoil ?? recoilFor(k, p.subjectDist);
  const dragging = useRef(false);
  // Dernière distance transmise pendant un glissement : un déplacement qui ne la change pas n'émet rien
  const lastDist = useRef<number | null>(null);
  // Identifiant de motif sans caractères spéciaux (useId peut produire « : » ou « « »), utilisable dans url(#…)
  const hatchId = `inf-hatch-${useId().replace(/[^\w-]/g, '')}`;
  const cols = [
    { id: 'a' as const, col: p.a, label: t('diagram.colA') },
    { id: 'b' as const, col: p.b, label: t('diagram.colB') },
  ];

  const idx = distToSlider(p.subjectDist);
  // Un seul repère de sujet (le curseur) : la scène est fixe, c'est le photographe B qui bouge.
  // À l'infini (ou au-delà de 100 m), xOf renvoie le bord de la zone ∞.
  const markerX = xOf(p.subjectDist, scaleW);
  const ticks = fitTicks(viewW < NARROW_W ? TICKS_NARROW : TICKS, fmt.fmtTick, scaleW, t('diagram.infinity'));

  // Position du pointeur dans le repère de l'échelle (unités du viewBox)
  function pointerX(e: PointerEvent<SVGSVGElement>): number | null {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return null;
    return ((e.clientX - rect.left) * viewW) / rect.width - leftMargin;
  }

  // La valeur transmise est dans le repère d'A (celui du curseur de distance)
  function deplacer(e: PointerEvent<SVGSVGElement>) {
    const x = pointerX(e);
    if (x === null) return;
    const d = distAt(x, scaleW);
    if (d === lastDist.current) return;
    lastDist.current = d;
    p.onDist(d);
  }

  function onPointerDown(e: PointerEvent<SVGSVGElement>) {
    // Bouton principal seulement (pas de clic droit ni de second doigt)
    if (e.button !== 0 || !e.isPrimary) return;
    dragging.current = true;
    lastDist.current = null;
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

  const xInf = infX(scaleW);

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
      <defs>
        <pattern id={hatchId} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <line className="inf-hatch" x1="0" y1="0" x2="0" y2="6" />
        </pattern>
      </defs>
      <g transform={`translate(${leftMargin} 0)`}>
        {/* Zone ∞ : du bord ∞ à la fin de l'échelle, hachurée, sous les rangées */}
        <rect
          className="inf-zone"
          x={xInf}
          y={0}
          width={Math.max(scaleW - xInf, 1)}
          height={AXIS_Y}
          fill={`url(#${hatchId})`}
          aria-hidden="true"
        />

        {cols.map(({ id, col, label }, i) => {
          const y = ROW_Y[i];
          // Rangée B : distances mesurées depuis B, ramenées sur l'axe d'A (recul déduit), puis décalées de
          // `shift` pour compenser la translation symbolique de la rangée (cf. xFromB)
          const zoneB = zoneSpanFromB(col, recoil, scaleW);
          const zone = id === 'b' ? { ...zoneB, x1: zoneB.x1 + shift, x2: zoneB.x2 + shift } : zoneSpan(col, scaleW);
          const coneEnd = id === 'b' ? xInf + shift : xInf;
          const largeur = Math.max(zone.x2 - zone.x1, 1);
          // Cône de champ vertical : demi-hauteur proportionnelle à tan(v/2), bornée à la rangée
          const demi = Math.min(CONE_HALF_MAX, (Math.tan((finiOu(col.fov.v, 0) / 2) * (Math.PI / 180)) / CONE_TAN_FULL) * CONE_HALF_MAX);
          const hyperD = finiOu(col.hyper, Infinity);
          const hyperX = id === 'b' ? xFromB(hyperD, recoil, scaleW) + shift : xOf(hyperD, scaleW);
          const hyperText = `${t('diagram.hyperfocal')} ${fmt.fmtDist(col.hyper)}`;
          // Étiquette d'hyperfocale centrée sur son trait, mais gardée dans le cadre
          const demiTexte = labelW(hyperText) / 2;
          // Dans le repère de la rangée (B est décalée de -shift) : bornes gardées dans le SVG
          const decal = id === 'b' ? shift : 0;
          const hyperLabelX = Math.min(
            Math.max(hyperX, demiTexte - leftMargin + decal),
            scaleW + RIGHT_PAD - demiTexte + decal,
          );
          return (
            <g key={id} className={`row row-${id}`} transform={id === 'b' ? `translate(${-shift} 0)` : undefined}>
              {/* Étiquette de colonne : compensée du décalage pour rester alignée sur celle d'A */}
              <text className="col-label" x={-leftMargin + 6 + decal} y={y - ROW_H / 2 + 16}>{label}</text>
              <path className="cone" d={`M ${CAM_X} ${y} L ${coneEnd} ${y - demi} L ${coneEnd} ${y + demi} Z`} />
              <g className="camera" role="img" aria-label={t('diagram.camera')}>
                <title>{t('diagram.camera')}</title>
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
              <text x={xOf(d, scaleW)} y={AXIS_Y + 20} textAnchor="middle">{fmt.fmtTick(d)}</text>
            </g>
          ))}
          <line x1={xInf} x2={xInf} y1={AXIS_Y} y2={AXIS_Y + 6} />
          <text className="inf-label" x={infMid(scaleW)} y={AXIS_Y + 20} textAnchor="middle">{t('diagram.infinity')}</text>
        </g>

        {/* Repère du sujet : c'est le curseur (clavier et pointeur), sa ligne traverse les deux rangées */}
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
          <line data-marker="a" x1={markerX} x2={markerX} y1="4" y2={AXIS_Y} />
          <circle cx={markerX} cy={MARKER_Y(0)} r="8" />
        </g>
      </g>
    </svg>
  );
}
