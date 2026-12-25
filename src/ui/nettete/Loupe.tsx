/* =====================================================================
   Loupe : au survol d'une scène à la souris, médaillon rond de 150 px
   montrant la zone sous le pointeur grossie (× 3, × 5 ou × 10). Jamais affichée au doigt
   ni au stylet.
   Loupe ne dessine rien : elle publie dans le canal la position du pointeur
   (px CSS dans le canevas de la scène) et son canevas 2D de médaillon. Un
   second rendu, monté dans la scène 3D, y dessine une vraie image virtuelle
   agrandie : à chaque mouvement (rendu de la loupe seule) et après chaque
   image de la scène (changement de réglage).
   Sans rendu enregistré (channel.invalidate nul), le médaillon reste caché ;
   le rendu le cache aussi en disparaissant (channel.hide).
   ===================================================================== */
import { useEffect, useRef, useState, type JSX, type PointerEvent, type ReactNode } from 'react';
import { useI18n } from '../../i18n';
import { LENS_SIZE, type LensZoom } from '../../render/lens';
import type { LensChannel } from '../../render/lens-channel';

const GAP = 16; // écart entre le pointeur et le médaillon

export function Loupe({ channel, zoom, children }: { channel: LensChannel; zoom: LensZoom; children: ReactNode }): JSX.Element {
  const { format } = useI18n();
  const medaillon = useRef<HTMLCanvasElement>(null);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);

  function hide() {
    channel.pointer = null;
    setPos(null);
  }

  // Le rendu appelle hide() quand il disparaît (changement de sujet ou de décor : la scène est
  // masquée le temps du chargement) ; sinon le médaillon resterait figé, souris immobile
  useEffect(() => {
    channel.hide = () => {
      channel.pointer = null;
      setPos(null);
    };
    return () => {
      channel.hide = null;
    };
  }, [channel]);

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !channel.invalidate) return hide();
    const canvas = e.currentTarget.querySelector('canvas');
    if (!canvas) return hide();
    const r = canvas.getBoundingClientRect();
    const x = e.clientX - r.left;
    const y = e.clientY - r.top;
    if (r.width <= 0 || r.height <= 0 || x < 0 || y < 0 || x > r.width || y > r.height) return hide();

    channel.pointer = { x, y };
    channel.target = medaillon.current;
    channel.invalidate();

    // Médaillon en haut à droite du pointeur, rabattu dans le cadre de la scène
    const box = e.currentTarget.getBoundingClientRect();
    const mx = e.clientX - box.left;
    const my = e.clientY - box.top;
    let left = mx + GAP;
    if (left + LENS_SIZE > box.width) left = mx - GAP - LENS_SIZE;
    let top = my - GAP - LENS_SIZE;
    if (top < 0) top = my + GAP;
    setPos({ left: Math.max(0, left), top: Math.max(0, top) });
  }

  return (
    <div className="nt-loupe-host" onPointerMove={onPointerMove} onPointerLeave={hide}>
      {children}
      <figure
        className="nt-loupe"
        aria-hidden="true"
        hidden={!pos}
        style={pos ? { left: pos.left, top: pos.top, width: LENS_SIZE, height: LENS_SIZE } : undefined}
      >
        <canvas ref={medaillon} className="nt-loupe-canvas" />
        <figcaption>{format('nettete.loupe', { n: String(zoom) })}</figcaption>
      </figure>
    </div>
  );
}
