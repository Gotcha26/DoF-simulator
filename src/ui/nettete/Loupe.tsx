/* =====================================================================
   Loupe : au survol d'une scène à la souris, médaillon rond de 150 px
   recopiant la zone sous le pointeur (50 × 50 px affichés) grossie × 3.
   Jamais affichée au doigt ni au stylet. Le canevas WebGL est créé avec
   preserveDrawingBuffer : drawImage lit la dernière image rendue.
   ===================================================================== */
import { useRef, useState, type JSX, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../../i18n';

const SIZE = 150; // diamètre du médaillon, px CSS
const ZOOM = 3;
const SRC = SIZE / ZOOM; // côté de la zone recopiée, px CSS affichés
const GAP = 16; // écart entre le pointeur et le médaillon

export function Loupe({ canvas, children }: { canvas: HTMLCanvasElement | null; children: ReactNode }): JSX.Element {
  const { t } = useI18n();
  const lens = useRef<HTMLCanvasElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  function hide() {
    setPos(null);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const out = lens.current;
    if (e.pointerType !== 'mouse' || !canvas || !out) return hide();
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (r.width <= 0 || r.height <= 0 || x < 0 || y < 0 || x > r.width || y > r.height) return hide();

    // Taille affichée → pixels du canevas (rapport de pixels du rendu)
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    const dpr = window.devicePixelRatio || 1;
    const px = Math.round(SIZE * dpr);
    if (out.width !== px) {
      out.width = px;
      out.height = px;
    }
    try {
      const ctx = out.getContext('2d');
      if (!ctx) return hide();
      ctx.fillStyle = '#000';
      ctx.fillRect(0, 0, px, px);
      ctx.drawImage(canvas, (x - SRC / 2) * sx, (y - SRC / 2) * sy, SRC * sx, SRC * sy, 0, 0, px, px);
    } catch {
      // canevas contaminé ou contexte perdu : pas de loupe
      return hide();
    }

    // Médaillon en haut à droite du pointeur, rabattu dans le cadre de la scène
    const box = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - box.left;
    const my = e.clientY - box.top;
    let left = mx + GAP;
    if (left + SIZE > box.width) left = mx - GAP - SIZE;
    let top = my - GAP - SIZE;
    if (top < 0) top = my + GAP;
    setPos({ left: Math.max(0, left), top: Math.max(0, top) });
  }

  return (
    <div className="loupe-host" onPointerMove={onPointerMove} onPointerLeave={hide}>
      {children}
      <figure
        className="loupe"
        aria-hidden="true"
        hidden={!pos}
        style={pos ? { left: pos.left, top: pos.top, width: SIZE, height: SIZE } : undefined}
      >
        <canvas ref={lens} className="loupe-canvas" />
        <figcaption>{t('nettete.loupe')}</figcaption>
      </figure>
    </div>
  );
}
