// Copie figée de l'analyse du Pré au Tyrol avant sa séparation en faits / rédaction (commit 6628595,
// public/tyrol/js/ui.js : formateurs l. 10-26, sunSide l. 189-195, analyse l. 337-410), pour un test différentiel.
// Ne pas modifier : c'est la référence des textes français.
/* eslint-disable */
export function analyseAvant(SIM, st) {
  const E = SIM.engine, S = SIM.scene, W = E.W, H = E.H;
  const fmt = (n, d = 1) => n.toFixed(d).replace('.', ',');
  function fmtDist(m) {
    if (!isFinite(m) || m > 1e4) return '∞';
    if (m >= 1000) return fmt(m / 1000, 1) + ' km';
    if (m >= 100) return Math.round(m) + ' m';
    if (m >= 10) return fmt(m, 0) + ' m';
    return fmt(m, 1) + ' m';
  }
  const shText = k => { const l = E.shLabel(k); return l.endsWith('"') ? l.slice(0, -1) + ' s' : l + ' s'; };
  // Bruit : dépend des photons réellement captés (scène, ND, ouverture, vitesse), pas de l'ISO seul
  function noiseInfo(ex) {
    const p = E.photonInfo(ex), snr = p.snrMid;
    const lvl = snr > 40 ? 0 : snr > 20 ? 1 : snr > 9 ? 2 : 3;
    return { p, snr, lvl, word: ['imperceptible', 'discret', 'visible', 'marqué'][lvl] };
  }
  const lightText = X => (X >= 0.95 ? (X < 1.05 ? '100 %' : '×' + fmt(X, X < 10 ? 1 : 0)) : '1/' + Math.round(1 / X));
  const compText = c3 => (c3 === 0 ? '±0' : (c3 > 0 ? '+' : '−') + fmt(Math.abs(c3) / 3, 1));
  function sunSide(rel, el) {
    const d = Math.abs(rel) * 180 / Math.PI;
    if (el > 50) return { short: 'lumière zénithale', long: 'Soleil haut : ombres courtes et dures, orbites des yeux dans l\'ombre, peu de modelé. La pire heure pour le portrait.' };
    if (d < 50) return { short: 'contre-jour', long: 'Le soleil est face à l\'objectif : sujets assombris, presque en silhouette ; gare au voile et aux reflets.' };
    if (d < 130) return { short: `lumière latérale (${rel > 0 ? 'droite' : 'gauche'})`, long: 'Lumière de côté : elle sculpte les volumes et étire les ombres en travers du cadre.' };
    return { short: 'lumière frontale', long: 'Le soleil est dans votre dos : sujets bien éclairés, couleurs franches, ombres qui fuient vers le fond.' };
  }
  function analyse(r, t) {
    const { ex, wb, cam, s } = r;
    const f = ex.f, N = ex.N, T = ex.t;
    const out = [];
    const inF = P => { const p = cam.proj(P.x, P.y, P.z); return !!p && p.u > 0 && p.u < W && p.v > 0 && p.v < H; };
    const gF = E.girlFace(), tP = E.tractorPoint(t), trs = S.tractorState(t);
    const mt = { x: 11500 * Math.tan(cam.yaw), y: 2500, z: 11500 };
    const dG = Math.hypot(gF.x, gF.y - S.CAM_H, gF.z), dT = Math.hypot(tP.x, tP.y - S.CAM_H, tP.z);

    // Cadrage
    const seen = [];
    if (inF(gF)) seen.push('la fillette');
    if (inF(tP)) seen.push(`le tracteur (${Math.round(3.6 * cam.F / dT / W * 100)} % de la largeur)`);
    if (inF(mt)) seen.push('les sommets');
    const hf = 2 * Math.atan(18 / f) * 180 / Math.PI;
    const kind = f < 35 ? 'Grand-angle' : f <= 70 ? 'Focale standard' : 'Téléobjectif';
    out.push({ lvl: 'info', ico: 'i', title: `${kind} ${f} mm — champ horizontal ${fmt(hf, hf < 10 ? 1 : 0)}°`, text: seen.length ? `Dans le cadre : ${seen.join(', ')}.` : 'Ni la fillette, ni le tracteur, ni les sommets dans le cadre.' });

    // Netteté
    const D = E.dof(s, f, N);
    const sharp = d => { const b = E.blurPx(d, s, f, N); return b < 1.3 ? 'net' : b < 5 ? 'légèrement flou' : 'flou'; };
    out.push({ lvl: 'info', ico: 'i', title: `Mise au point à ${fmtDist(s)} — f/${E.apLabel(ex.apK)}`, text: `Zone nette de ${fmtDist(D.near)} à ${fmtDist(D.far)}. Fillette : ${sharp(dG)} · tracteur : ${sharp(dT)} · montagnes : ${sharp(8000)}.` });

    // Mouvement
    const rot = 360 * S.SPIN * T;
    const mw = rot < 4 ? 'figé net' : rot < 25 ? 'légèrement filé' : rot < 180 ? 'filé, les pales se brouillent' : 'transformé en disque coloré';
    const trPx = trs.speed * T * cam.F / dT;
    out.push({ lvl: rot < 4 ? 'ok' : rot < 25 ? 'info' : 'warn', ico: rot < 4 ? '✓' : '!', title: `Vitesse ${shText(ex.shK)} — le moulin tourne de ${rot < 10 ? fmt(rot, 1) : Math.round(rot)}° pendant la pose`, text: `Moulin à vent : ${mw}. Tracteur : ${trPx < 1 ? 'net' : trPx < 6 ? 'un peu filé' : 'filé'} (déplacement ≈ ${fmt(trPx, 1)} px).` });

    // Bougé
    if (st.support === 'hand') {
      const L = cam.F * 0.035 * T;
      out.push({ lvl: L < 1 ? 'ok' : L < 3 ? 'warn' : 'bad', ico: L < 1 ? '✓' : '!', title: `À main levée : vitesse de sécurité ≈ 1/${f} s`, text: L < 1 ? 'Pas de flou de bougé à craindre.' : `Flou de bougé sur toute l'image (≈ ${fmt(L, 1)} px). Monter en ISO, ouvrir le diaphragme ou passer sur trépied.` });
    } else {
      out.push({ lvl: 'ok', ico: '✓', title: 'Sur trépied', text: 'Aucun bougé de l\'appareil, même en pose longue. Les sujets qui bougent, eux, restent flous.' });
    }

    // Exposition
    const dv = ex.delta / 3;
    // Lumière
    const LT = r.light;
    if (LT.el < -0.5) {
      out.push({ lvl: 'info', ico: '☾', title: LT.el > -6 ? 'Heure bleue : soleil couché' : 'Nuit tombante', text: `Soleil ${fmt(-LT.el, 0)}° sous l'horizon : plus d'ombres portées, lumière douce et froide (${Math.round(LT.K / 100) * 100} K), poses longues à prévoir.` });
    } else {
      const sd = sunSide(LT.rel - cam.yaw, LT.el);
      const sh = LT.direct < 0.15 ? 'Ciel couvert : lumière diffuse, ombres presque effacées, couleurs ternes.'
        : `Ombre de la fillette ≈ ${fmt(1.12 * LT.Lf, 1)} m${LT.el < 12 ? ' : soleil bas, ombres longues et lumière chaude.' : '.'}`;
      out.push({ lvl: 'info', ico: '☀', title: `Soleil à ${Math.round(LT.el)}° au ${LT.sunDir} — ${sd.short}`, text: `${sd.long} ${sh}` });
    }

    const settings = `IL ${fmt(ex.ev, 1)} de la scène${ex.nd ? ` · filtre ${ex.ndLabel} (−${ex.nd} IL)` : ''} · f/${E.apLabel(ex.apK)} · ${shText(ex.shK)} · ISO ${E.isoLabel(ex.isoK)}`;
    if (ex.target !== null && ex.target !== 0 && ex.delta === ex.target) {
      out.push({ lvl: 'info', ico: '±', title: `Correction d'exposition ${compText(ex.target)} IL`, text: `Image volontairement plus ${ex.target > 0 ? 'claire' : 'sombre'} que ce que propose la cellule. ${settings}.` });
    } else if (Math.abs(dv) < 0.34) {
      out.push({ lvl: 'ok', ico: '✓', title: 'Exposition correcte', text: settings + '.' });
    } else if (dv > 0) {
      out.push({ lvl: dv > 1.4 ? 'bad' : 'warn', ico: '!', title: `Surexposée de +${fmt(dv, 1)} IL`, text: `Le ciel et les fleurs blanches risquent d'être « brûlés ». ${ex.outOfRange ? 'L\'appareil est en butée : il ne peut pas compenser. ' : ''}${settings}.` });
    } else {
      out.push({ lvl: dv < -1.4 ? 'bad' : 'warn', ico: '!', title: `Sous-exposée de −${fmt(-dv, 1)} IL`, text: `Les ombres se bouchent et le bruit ressort. ${ex.outOfRange ? 'L\'appareil est en butée : il ne peut pas compenser. ' : ''}${settings}.` });
    }

    // Bruit
    const nz = noiseInfo(ex);
    const nMid = Math.round(0.18 * nz.p.X * 20000);
    let ntxt = `Le capteur a reçu ${lightText(nz.p.X)} de la lumière d'une photo bien exposée à 100 ISO : ≈ ${nMid.toLocaleString('fr-FR')} photons pour un gris moyen, rapport signal/bruit ≈ ${Math.round(nz.snr)} : 1.`;
    if (ex.delta <= -3) ntxt += ' Image sous-exposée : moins de photons, et le bruit ressort d\'autant plus dans une image sombre.';
    else if (ex.isoK > 0) ntxt += ' L\'ISO ne crée pas le bruit : il amplifie un signal faible, avec son bruit.';
    out.push({ lvl: ['ok', 'ok', 'warn', 'bad'][nz.lvl], ico: nz.lvl < 2 ? '✓' : '!', title: `Bruit ${nz.word} — ISO ${E.isoLabel(ex.isoK)}${ex.autoIso ? ' (auto)' : ''}`, text: ntxt });

    // Couleur
    const c = wb.cast;
    out.push({ lvl: Math.abs(c) < 0.1 ? 'ok' : Math.abs(c) < 0.35 ? 'info' : 'warn', ico: Math.abs(c) < 0.1 ? '✓' : 'i', title: Math.abs(c) < 0.1 ? 'Couleurs neutres' : c > 0 ? 'Dominante bleue (froide)' : 'Dominante orangée (chaude)', text: `Lumière à ${Math.round(wb.Ts / 100) * 100} K, balance des blancs réglée à ${Math.round(wb.Tw / 100) * 100} K${st.wb === 'auto' ? ' (automatique, qui garde un peu d\'ambiance)' : ''}.` });
    return out;
  }
  return analyse;
}
