/* =====================================================================
   Vitesse et ISO propres à B, dans sa colonne. B travaille en priorité à
   l'ouverture et rejoint l'exposition de A (sa référence) : vitesse « Auto »
   et ISO « Comme A » par défaut ; un cran fixé fait apparaître l'écart.
   ===================================================================== */
import type { JSX } from 'react';
import { ISOS, SHUTTER_SPEEDS, nearestIso } from '../../core/exposure';
import type { ColExposure, ExposureSettings } from '../../core/exposure-model';
import { useI18n } from '../../i18n';
import { GradSlider, type GradStep } from './GradSlider';

// Graduations : 1/1000, 1/125, 1/15, 1 s, 8 s ; 100, 400, 1600, 6400, 25 600 ISO
const MAJOR_SHUTTERS = [1 / 1000, 1 / 125, 1 / 15, 1, 8];
const MAJOR_ISOS = [100, 400, 1600, 6400, 25600];

export function ExposureSlidersB(p: {
  settings: ExposureSettings;
  b: ColExposure; // vitesse et ISO calculés de B
  video: boolean; // vitesse imposée par la règle des 180° : celle d'A
  onPatch(patch: Partial<ExposureSettings>): void;
}): JSX.Element {
  const { t, fmt } = useI18n();
  const { settings: s, b } = p;
  const isoTxt = (v: number): string => String(nearestIso(v, 50));

  // Cran 0 : Auto / Comme A ; crans suivants : les valeurs
  const shutterSteps: GradStep[] = [
    { value: 0, label: t('nettete.auto'), major: true },
    ...SHUTTER_SPEEDS.map((v) => ({ value: v, label: fmt.fmtShutter(v), major: MAJOR_SHUTTERS.includes(v) })),
  ];
  const isoSteps: GradStep[] = [
    { value: 0, label: t('nettete.asA'), major: true },
    ...ISOS.map((v) => ({ value: v, label: String(v), major: MAJOR_ISOS.includes(v) })),
  ];
  const shutterIndex = s.shutterB === 'auto' || p.video ? 0 : SHUTTER_SPEEDS.indexOf(s.shutterB) + 1;
  const isoIndex = s.isoB === 'asA' ? 0 : ISOS.indexOf(s.isoB) + 1;
  // Au premier cran, la valeur calculée suit son origine : en photo, vitesse « Auto » et ISO « Comme A » ;
  // en vidéo, c'est l'inverse : vitesse d'A (règle des 180°) et ISO qui s'adapte
  const shutterMode = t(p.video ? 'nettete.asA' : 'nettete.auto');
  const isoMode = t(p.video ? 'nettete.auto' : 'nettete.asA');
  const shutterText = `${shutterIndex === 0 ? `${shutterMode} · ` : ''}${fmt.fmtShutter(b.shutter)}`;
  const isoText = `${isoIndex === 0 ? `${isoMode} · ` : ''}${isoTxt(b.iso)}`;

  return (
    <>
      <GradSlider
        label={t('nettete.shutterB')}
        steps={shutterSteps}
        index={Math.max(0, shutterIndex)}
        onIndex={(i) => p.onPatch({ shutterB: i === 0 ? 'auto' : SHUTTER_SPEEDS[i - 1] })}
        disabled={p.video}
        current={shutterText}
      />
      <GradSlider
        label={t('nettete.isoB')}
        steps={isoSteps}
        index={Math.max(0, isoIndex)}
        onIndex={(i) => p.onPatch({ isoB: i === 0 ? 'asA' : ISOS[i - 1] })}
        current={isoText}
      />
    </>
  );
}
