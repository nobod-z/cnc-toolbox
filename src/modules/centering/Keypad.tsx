import type { Dispatch, MouseEvent } from 'react';
import { ANGLE_STEP_DEG, normalizeAngle } from './input';
import { appendKey, eraseKey, KEYS } from './keys';
import type { Field } from './PointList';
import type { CenteringAction, PointInput } from './state';

/** Keeps focus where it is, so a hardware keyboard can carry on in the same field. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

interface KeypadProps {
  point: PointInput;
  number: number;
  field: Field;
  /** Phones only: the keys are folded away and just the bar remains. */
  folded: boolean;
  onFold: (folded: boolean) => void;
  onNext: () => void;
  /** Called when a key other than "next" is pressed. */
  onEdit: () => void;
  dispatch: Dispatch<CenteringAction>;
}

/** Types into the active cell. Laid out like the pad on a machine control. */
export function Keypad({
  point,
  number,
  field,
  folded,
  onFold,
  onNext,
  onEdit,
  dispatch,
}: KeypadProps) {
  const isAngle = field === 'angle';
  const edit = (action: CenteringAction) => {
    dispatch(action);
    onEdit();
  };
  const setText = (text: string) =>
    edit({ type: isAngle ? 'typeAngle' : 'setReading', id: point.id, text });
  // The first key replaces a finished angle; appending to 120 would never be wanted.
  const typed = isAngle ? (point.angleDraft ?? '') : point.reading;
  const erase = () => setText(eraseKey(isAngle ? (point.angleDraft ?? String(point.angleDeg)) : typed));
  const turn = (step: number) =>
    edit({ type: 'dragAngle', id: point.id, angleDeg: normalizeAngle(point.angleDeg + step) });

  return (
    <section
      className="ctr-keypad"
      data-folded={folded || undefined}
      aria-labelledby="ctr-keypad-title"
    >
      <div className="ctr-keypad-bar">
        <h2 id="ctr-keypad-title">
          Bod {number} · {isAngle ? 'uhol' : 'odchýlka'}
        </h2>
        <button
          type="button"
          className="ctr-button"
          aria-expanded={!folded}
          aria-controls="ctr-pad"
          onMouseDown={keepFocus}
          onClick={() => onFold(!folded)}
        >
          {folded ? 'Zobraziť klávesnicu' : 'Skryť klávesnicu'}
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d={folded ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} />
          </svg>
        </button>
      </div>
      <div id="ctr-pad" className="ctr-pad" onMouseDown={keepFocus}>
        <div className="ctr-keys">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className="ctr-key"
              aria-label={
                key === '±' ? 'Zmeniť znamienko' : key === '.' ? 'Desatinná bodka' : undefined
              }
              disabled={key === '±' && isAngle}
              onClick={() =>
                key === '±'
                  ? edit({ type: 'toggleSign', id: point.id })
                  : setText(appendKey(typed, key))
              }
            >
              {key}
            </button>
          ))}
        </div>
        <div className="ctr-actions">
          <button type="button" className="ctr-key" aria-label="Zmazať znak" onClick={erase}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />
            </svg>
          </button>
          <button
            type="button"
            className="ctr-key"
            aria-label={`Zmenšiť uhol o ${ANGLE_STEP_DEG} stupňov`}
            disabled={!isAngle}
            onClick={() => turn(-ANGLE_STEP_DEG)}
          >
            −{ANGLE_STEP_DEG}°
          </button>
          <button
            type="button"
            className="ctr-key"
            aria-label={`Zväčšiť uhol o ${ANGLE_STEP_DEG} stupňov`}
            disabled={!isAngle}
            onClick={() => turn(ANGLE_STEP_DEG)}
          >
            +{ANGLE_STEP_DEG}°
          </button>
          <button type="button" className="ctr-key ctr-next" onClick={onNext}>
            Ďalší bod
          </button>
        </div>
      </div>
    </section>
  );
}
