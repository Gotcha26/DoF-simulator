/* =====================================================================
   Sélecteur de matériel d'une colonne : marque → boîtier → objectif,
   ou « Sans boîtier » (choix direct du capteur, éventuellement
   personnalisé). Le réducteur ramène le reste dans les limites.
   ===================================================================== */
import { useId, useState, type JSX } from 'react';
import type { ColState } from '../../core/gear';
import { SENSOR_ORDER } from '../../core/sensors';
import { BRANDS, CAMERAS, lensesForCamera, type Camera } from '../../data/gear';
import { useI18n } from '../../i18n';
import type { StringKey } from '../../i18n/types';

const DIM_MIN = 1;
const DIM_MAX = 100;

// Patch d'un changement de boîtier : un boîtier à objectif intégré reçoit d'office son premier objectif
function cameraPatch(cam: Camera): Partial<ColState> {
  const fixed = cam.fixedLens ? lensesForCamera(cam)[0] : undefined;
  return { cameraId: cam.id, lensId: fixed ? fixed.id : null };
}

/** Champ numérique d'une dimension du capteur : saisie libre, bornée à la sortie du champ. */
function DimInput({ label, value, onValue }: { label: string; value: number; onValue(v: number): void }) {
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const commit = (raw: string) => {
    const v = Number(raw);
    if (raw.trim() !== '' && Number.isFinite(v)) onValue(Math.min(DIM_MAX, Math.max(DIM_MIN, v)));
    setDraft(null);
  };
  return (
    <span className="nt-field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        min={DIM_MIN}
        max={DIM_MAX}
        step={0.1}
        value={draft ?? String(value)}
        onChange={(e) => {
          const raw = e.currentTarget.value;
          setDraft(raw);
          const v = Number(raw);
          // valeur valide et dans les bornes : appliquée tout de suite ; sinon à la sortie du champ
          if (raw.trim() !== '' && v >= DIM_MIN && v <= DIM_MAX) onValue(v);
        }}
        onBlur={(e) => commit(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && commit(e.currentTarget.value)}
      />
    </span>
  );
}

export function GearPicker({ col, onPatch }: { col: ColState; onPatch(p: Partial<ColState>): void }): JSX.Element {
  const { t } = useI18n();
  const ids = { brand: useId(), camera: useId(), lens: useId(), sensor: useId() };
  const cam = CAMERAS.find((c) => c.id === col.cameraId);
  const brand = cam?.brand ?? '';
  const lenses = lensesForCamera(cam);

  function onBrand(value: string) {
    if (value === '') onPatch({ cameraId: null, lensId: null });
    else {
      const first = CAMERAS.find((c) => c.brand === value);
      if (first) onPatch(cameraPatch(first));
    }
  }

  return (
    <div className="nt-gear-picker">
      <span className="nt-field">
        <label htmlFor={ids.brand}>{t('gear.brand')}</label>
        <select id={ids.brand} value={brand} onChange={(e) => onBrand(e.currentTarget.value)}>
          <option value="">{t('gear.noCamera')}</option>
          {BRANDS.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
      </span>

      {cam ? (
        <>
          <span className="nt-field">
            <label htmlFor={ids.camera}>{t('gear.camera')}</label>
            <select
              id={ids.camera}
              value={cam.id}
              onChange={(e) => {
                const next = CAMERAS.find((c) => c.id === e.currentTarget.value);
                if (next) onPatch(cameraPatch(next));
              }}
            >
              {CAMERAS.filter((c) => c.brand === brand).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.model}
                </option>
              ))}
            </select>
          </span>
          <span className="nt-field">
            <label htmlFor={ids.lens}>{t('gear.lens')}</label>
            <select
              id={ids.lens}
              value={col.lensId ?? ''}
              onChange={(e) => onPatch({ lensId: e.currentTarget.value || null })}
            >
              {!cam.fixedLens && <option value="">{t('gear.noLens')}</option>}
              {lenses.map((l) => (
                <option key={l.id} value={l.id}>
                  {`${l.maker} ${l.name}`}
                </option>
              ))}
            </select>
          </span>
        </>
      ) : (
        <>
          <span className="nt-field">
            <label htmlFor={ids.sensor}>{t('gear.sensor')}</label>
            <select
              id={ids.sensor}
              value={col.sensorId}
              onChange={(e) => onPatch({ cameraId: null, lensId: null, sensorId: e.currentTarget.value })}
            >
              {[...SENSOR_ORDER, 'custom'].map((id) => (
                <option key={id} value={id}>
                  {t(`sensor.${id}.label` as StringKey)}
                </option>
              ))}
            </select>
          </span>
          {col.sensorId === 'custom' && (
            <span className="nt-custom-dims">
              <DimInput
                label={t('gear.customW')}
                value={col.custom.w}
                onValue={(w) => onPatch({ custom: { ...col.custom, w } })}
              />
              <DimInput
                label={t('gear.customH')}
                value={col.custom.h}
                onValue={(h) => onPatch({ custom: { ...col.custom, h } })}
              />
            </span>
          )}
        </>
      )}
    </div>
  );
}
