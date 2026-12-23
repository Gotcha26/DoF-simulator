'use strict';
/* =====================================================================
   Lecture d'une photo : les faits d'une prise, puis leur rédaction.
   - facts(r, t, st) : nombres, booléens et identifiants seulement, figés au
     déclenchement (y compris tenue et balance des blancs du moment) ;
   - notes(F), caption(F), file(F) : rédigés à l'affichage, dans la langue et
     les unités courantes (SIM.i18n). Un tirage change ainsi de langue sans
     changer de contenu.
   ===================================================================== */
(function (SIM) {
  const E = SIM.engine, S = SIM.scene, I = SIM.i18n;
  const t = (k, v) => I.t(k, v);

  // --- Petits formats partagés avec ui.js ------------------------------------
  // Vitesse affichée : « 1/250 s », « 2 s », « 0,8 s »
  const shText = label => I.dec(label.endsWith('"') ? label.slice(0, -1) : label) + ' s';
  // Lumière captée par rapport à une photo bien exposée à 100 ISO
  const lightText = X => (X >= 0.95 ? (X < 1.05 ? t('an.full') : '×' + I.num(X, X < 10 ? 1 : 0)) : '1/' + Math.round(1 / X));
  // Correction en tiers d'IL : « ±0 », « +0,7 », « −1,3 »
  const compText = c3 => (c3 === 0 ? '±0' : (c3 > 0 ? '+' : '−') + I.num(Math.abs(c3) / 3, 1));
  // Bruit : dépend des photons réellement captés (scène, ND, ouverture, vitesse), pas de l'ISO seul
  function noiseLevel(ex) {
    const p = E.photonInfo(ex), snr = p.snrMid;
    return { lvl: snr > 40 ? 0 : snr > 20 ? 1 : snr > 9 ? 2 : 3, X: p.X, snr, nMid: Math.round(0.18 * p.X * 20000) };
  }
  // Position du soleil par rapport à l'axe de visée (rel en radians, + = à droite)
  function sunSide(rel, el) {
    const d = Math.abs(rel) * 180 / Math.PI;
    if (el > 50) return { id: 'zenith', right: rel > 0 };
    if (d < 50) return { id: 'back', right: rel > 0 };
    if (d < 130) return { id: 'side', right: rel > 0 };
    return { id: 'front', right: rel > 0 };
  }
  const sunShort = sd => t('sun.' + sd.id + '.short', { side: t(sd.right ? 'sun.right' : 'sun.left') });
  // Longueur d'ombre : une décimale en mètres (forme historique), distance ordinaire en impérial
  const len1 = m => (I.units === 'metric' ? I.num(m, 1) + ' m' : I.dist(m));
  const K100 = K => Math.round(K / 100) * 100;

  // --- Faits ---------------------------------------------------------------
  function facts(r, time, st) {
    const { ex, wb, cam, s } = r;
    const W = E.W, H = E.H, f = ex.f, N = ex.N, T = ex.t;
    const inF = P => { const p = cam.proj(P.x, P.y, P.z); return !!p && p.u > 0 && p.u < W && p.v > 0 && p.v < H; };
    const gF = E.girlFace(), tP = E.tractorPoint(time), trs = S.tractorState(time);
    const mt = { x: 11500 * Math.tan(cam.yaw), y: 2500, z: 11500 };
    const dG = Math.hypot(gF.x, gF.y - S.CAM_H, gF.z), dT = Math.hypot(tP.x, tP.y - S.CAM_H, tP.z);
    const D = E.dof(s, f, N), LT = r.light;
    return {
      mode: ex.mode, f, apLabel: E.apLabel(ex.apK), shLabel: E.shLabel(ex.shK), isoLabel: E.isoLabel(ex.isoK),
      autoIso: !!ex.autoIso, isoK: ex.isoK, nd: ex.nd, ndLabel: ex.ndLabel, ev: ex.ev,
      delta: ex.delta, target: ex.target, outOfRange: !!ex.outOfRange,
      hf: 2 * Math.atan(18 / f) * 180 / Math.PI,
      seenGirl: inF(gF), tractorPct: inF(tP) ? Math.round(3.6 * cam.F / dT / W * 100) : null, seenPeaks: inF(mt),
      s, near: D.near, far: D.far,
      blurGirl: E.blurPx(dG, s, f, N), blurTractor: E.blurPx(dT, s, f, N), blurMountains: E.blurPx(8000, s, f, N),
      rot: 360 * S.SPIN * T, trPx: trs.speed * T * cam.F / dT,
      support: st.support, shakePx: cam.F * 0.035 * T,
      light: { el: LT.el, K: LT.K, relYaw: LT.rel - cam.yaw, direct: LT.direct, Lf: LT.Lf, sunDir: LT.sunDir },
      noise: noiseLevel(ex),
      wbMode: st.wb, cast: wb.cast, Ts: wb.Ts, Tw: wb.Tw,
    };
  }

  // --- Rédaction -------------------------------------------------------------
  function notes(F) {
    const out = [];
    const ap = I.dec(F.apLabel), sh = shText(F.shLabel);

    // Cadrage
    const seen = [];
    if (F.seenGirl) seen.push(t('an.seen.girl'));
    if (F.tractorPct !== null) seen.push(t('an.seen.tractor', { pct: F.tractorPct }));
    if (F.seenPeaks) seen.push(t('an.seen.peaks'));
    const kind = t(F.f < 35 ? 'an.kind.wide' : F.f <= 70 ? 'an.kind.std' : 'an.kind.tele');
    out.push({
      lvl: 'info', ico: 'i',
      title: t('an.frame.title', { kind, f: F.f, hf: I.num(F.hf, F.hf < 10 ? 1 : 0) }),
      text: seen.length ? t('an.frame.seen', { list: seen.join(', ') }) : t('an.frame.none'),
    });

    // Netteté
    const sharp = b => t(b < 1.3 ? 'an.sharp' : b < 5 ? 'an.soft' : 'an.blur');
    out.push({
      lvl: 'info', ico: 'i',
      title: t('an.focus.title', { s: I.dist(F.s), ap }),
      text: t('an.focus.text', { near: I.dist(F.near), far: I.dist(F.far), g: sharp(F.blurGirl), tr: sharp(F.blurTractor), m: sharp(F.blurMountains) }),
    });

    // Mouvement
    const rot = F.rot;
    const mw = t(rot < 4 ? 'an.mill.0' : rot < 25 ? 'an.mill.1' : rot < 180 ? 'an.mill.2' : 'an.mill.3');
    const trw = t(F.trPx < 1 ? 'an.tr.0' : F.trPx < 6 ? 'an.tr.1' : 'an.tr.2');
    out.push({
      lvl: rot < 4 ? 'ok' : rot < 25 ? 'info' : 'warn', ico: rot < 4 ? '✓' : '!',
      title: t('an.motion.title', { sh, rot: rot < 10 ? I.num(rot, 1) : Math.round(rot) }),
      text: t('an.motion.text', { mw, tr: trw, px: I.num(F.trPx, 1) }),
    });

    // Bougé
    if (F.support === 'hand') {
      const L = F.shakePx;
      out.push({
        lvl: L < 1 ? 'ok' : L < 3 ? 'warn' : 'bad', ico: L < 1 ? '✓' : '!',
        title: t('an.hand.title', { f: F.f }),
        text: L < 1 ? t('an.hand.ok') : t('an.hand.shake', { px: I.num(L, 1) }),
      });
    } else {
      out.push({ lvl: 'ok', ico: '✓', title: t('an.tripod.title'), text: t('an.tripod.text') });
    }

    // Lumière
    const LT = F.light;
    if (LT.el < -0.5) {
      out.push({
        lvl: 'info', ico: '☾',
        title: t(LT.el > -6 ? 'an.blue' : 'an.night'),
        text: t('an.dusk.text', { deg: I.num(-LT.el, 0), K: K100(LT.K) }),
      });
    } else {
      const sd = sunSide(LT.relYaw, LT.el);
      const shadow = LT.direct < 0.15 ? t('an.overcast')
        : t(LT.el < 12 ? 'an.shadow.low' : 'an.shadow', { len: len1(1.12 * LT.Lf) });
      out.push({
        lvl: 'info', ico: '☀',
        title: t('an.sun.title', { el: Math.round(LT.el), dir: t('compass.' + LT.sunDir), side: sunShort(sd) }),
        text: t('sun.' + sd.id + '.long') + ' ' + shadow,
      });
    }

    // Exposition
    const dv = F.delta / 3;
    const settings = t('an.settings', {
      ev: I.num(F.ev, 1), nd: F.nd ? t('an.settings.nd', { label: F.ndLabel, n: F.nd }) : '', ap, sh, iso: F.isoLabel,
    });
    const oor = F.outOfRange ? t('an.oor') : '';
    if (F.target !== null && F.target !== 0 && F.delta === F.target) {
      out.push({
        lvl: 'info', ico: '±',
        title: t('an.comp.title', { c: compText(F.target) }),
        text: t(F.target > 0 ? 'an.comp.brighter' : 'an.comp.darker', { settings }),
      });
    } else if (Math.abs(dv) < 0.34) {
      out.push({ lvl: 'ok', ico: '✓', title: t('an.exp.ok'), text: settings + '.' });
    } else if (dv > 0) {
      out.push({ lvl: dv > 1.4 ? 'bad' : 'warn', ico: '!', title: t('an.over.title', { x: I.num(dv, 1) }), text: t('an.over.text', { oor, settings }) });
    } else {
      out.push({ lvl: dv < -1.4 ? 'bad' : 'warn', ico: '!', title: t('an.under.title', { x: I.num(-dv, 1) }), text: t('an.under.text', { oor, settings }) });
    }

    // Bruit
    const nz = F.noise;
    let ntxt = t('an.noise.text', { light: lightText(nz.X), n: I.int(nz.nMid), snr: Math.round(nz.snr) });
    if (F.delta <= -3) ntxt += t('an.noise.under');
    else if (F.isoK > 0) ntxt += t('an.noise.iso');
    out.push({
      lvl: ['ok', 'ok', 'warn', 'bad'][nz.lvl], ico: nz.lvl < 2 ? '✓' : '!',
      title: t('an.noise.title', { word: t('noise.w' + nz.lvl), iso: F.isoLabel, auto: F.autoIso ? t('an.noise.auto') : '' }),
      text: ntxt,
    });

    // Couleur
    const c = F.cast;
    out.push({
      lvl: Math.abs(c) < 0.1 ? 'ok' : Math.abs(c) < 0.35 ? 'info' : 'warn', ico: Math.abs(c) < 0.1 ? '✓' : 'i',
      title: t(Math.abs(c) < 0.1 ? 'an.wb.neutral' : c > 0 ? 'an.wb.cool' : 'an.wb.warm'),
      text: t('an.wb.text', { Ts: K100(F.Ts), Tw: K100(F.Tw), auto: F.wbMode === 'auto' ? t('an.wb.auto') : '' }),
    });
    return out;
  }

  function caption(F) {
    return `Mode ${F.mode} · ${F.f} mm · f/${I.dec(F.apLabel)} · ${shText(F.shLabel)} · ISO ${F.isoLabel}${F.nd ? ' · ' + F.ndLabel : ''}`;
  }

  // Nom de fichier : « 1sur250 » en français (forme historique), « 1-250s » en anglais
  function file(F) {
    const ap = F.apLabel.replace(',', '.');
    let sh = F.shLabel.replace(',', '.');
    if (sh.endsWith('"')) sh = sh.slice(0, -1) + 's';
    else sh = I.lang === 'fr' ? sh.replace('/', 'sur') : sh.replace('/', '-') + 's';
    return `photo-${F.f}mm-f${ap}-${sh}-iso${F.isoLabel}.jpg`;
  }

  SIM.analysis = { facts, notes, caption, file, sunSide, sunShort, noiseLevel, lightText, compText, shText };
})(window.SIM);
