/* =====================================================================
   Volet Vitesse — déclencheur : attente du prochain alignement des motos
   (compte à rebours rafraîchi toutes les 250 ms), noir de viseur de
   120 ms (miroir relevé), puis image figée jusqu'au prochain changement.
   Port du déclencheur de simulateur-nettete/js/vitesse.js.
   ===================================================================== */
import { useCallback, useEffect, useRef, useState } from 'react';
import type { VitesseAnimation } from './useVitesseAnimation';

const TICK_MS = 250; // rafraîchissement du compte à rebours
const BLACK_MS = 120; // noir de viseur, comme l'original

export type ShootPhase = { phase: 'idle' } | { phase: 'wait'; left: number } | { phase: 'black' };

const IDLE: ShootPhase = { phase: 'idle' };

export interface Shutter {
  shoot: ShootPhase;
  /** Déclenche : attend le prochain alignement, noir, puis image figée */
  trigger(): void;
  /** Annule une prise de vue en cours (sans effet au repos) */
  cancel(): void;
}

export function useShutter(anim: VitesseAnimation): Shutter {
  const [shoot, setShoot] = useState<ShootPhase>(IDLE);
  const timers = useRef({ wait: 0, black: 0, tick: 0 });

  const holding = useRef(false); // noir en cours : vues arrêtées, image pas encore figée

  const clearTimers = useCallback(() => {
    // Prise de vue abandonnée pendant le noir : l'animation doit repartir
    if (holding.current) anim.unfreeze();
    holding.current = false;
    clearTimeout(timers.current.wait);
    clearTimeout(timers.current.black);
    clearInterval(timers.current.tick);
  }, [anim]);

  const cancel = useCallback(() => {
    clearTimers();
    setShoot((p) => (p.phase === 'idle' ? p : IDLE));
  }, [clearTimers]);

  const trigger = useCallback(() => {
    const now = performance.now() / 1000, alignT = anim.alignT();
    const tAl = Math.ceil(now / alignT) * alignT;
    clearTimers();
    anim.unfreeze();
    const left = (): number => Math.max(1, Math.ceil(tAl - performance.now() / 1000));
    setShoot({ phase: 'wait', left: left() });
    // Volet masqué pendant l'attente : annulation (l'IntersectionObserver peut prévenir avec retard)
    timers.current.tick = window.setInterval(() => {
      if (anim.shown()) setShoot({ phase: 'wait', left: left() });
      else cancel();
    }, TICK_MS);
    timers.current.wait = window.setTimeout(() => {
      if (!anim.shown()) { cancel(); return; }
      clearInterval(timers.current.tick);
      setShoot({ phase: 'black' });
      holding.current = true;
      anim.hold(tAl);
      timers.current.black = window.setTimeout(() => {
        holding.current = false;
        anim.freeze(tAl);
        setShoot(IDLE);
      }, BLACK_MS);
    }, Math.max(0, (tAl - now) * 1000));
  }, [anim, cancel, clearTimers]);

  // Démontage : plus aucune minuterie en vol
  useEffect(() => clearTimers, [clearTimers]);

  return { shoot, trigger, cancel };
}
