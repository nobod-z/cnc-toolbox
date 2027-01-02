import { MAX_INPUT_LENGTH } from '../../shared/console/keys';
import { Segmented } from '../../shared/console/Segmented';
import { fieldsOf, type Field, type PcdMode, type PcdState } from './state';

const MODES: readonly { value: PcdMode; label: string }[] = [
  { value: 'circle', label: 'Plný kruh' },
  { value: 'arc', label: 'Oblúk' },
];

const LABELS: Record<Field, string> = {
  diameterMm: 'Priemer (mm)',
  count: 'Počet dier (3–24)',
  startAngleDeg: 'Začiatočný uhol (°)',
  spanDeg: 'Rozsah oblúka (°)',
  centerXMm: 'Stred X0 (mm)',
  centerYMm: 'Stred Y0 (mm)',
};

interface FieldsProps {
  state: PcdState;
  activeField: Field;
  invalid: readonly Field[];
  onMode: (mode: PcdMode) => void;
  onActivate: (field: Field) => void;
  onType: (field: Field, text: string) => void;
}

export function Fields({ state, activeField, invalid, onMode, onActivate, onType }: FieldsProps) {
  return (
    <section className="pcd-setup" aria-labelledby="pcd-fields-title">
      <h2 id="pcd-fields-title" className="ctr-hidden">
        Zadanie
      </h2>
      <div className="ctr-setup">
        <Segmented
          label="Rozmiestnenie dier"
          options={MODES}
          value={state.mode}
          onChange={onMode}
        />
      </div>
      <div className="pcd-fields">
        {fieldsOf(state.mode).map((field) => (
          <div
            key={field}
            className="pcd-field ctr-cell"
            data-field={field}
            data-active={field === activeField || undefined}
          >
            <label htmlFor={`pcd-${field}`}>{LABELS[field]}</label>
            {/* inputMode "none": the keypad below replaces the phone keyboard. */}
            <input
              id={`pcd-${field}`}
              type="text"
              inputMode="none"
              autoComplete="off"
              data-cell={field}
              maxLength={MAX_INPUT_LENGTH}
              aria-invalid={invalid.includes(field)}
              aria-describedby={field === 'spanDeg' ? 'pcd-span-note' : undefined}
              value={state[field]}
              onFocus={() => onActivate(field)}
              onClick={() => onActivate(field)}
              onChange={(event) => onType(field, event.target.value)}
            />
            {field === 'spanDeg' && (
              <span id="pcd-span-note" className="pcd-note">
                Od prvej po poslednú dieru.
              </span>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
