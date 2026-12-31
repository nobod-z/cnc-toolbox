import type { Dispatch, MouseEvent } from 'react';
import { normalizeAngle } from './input';
import { appendKey, eraseKey, KEYS } from './keys';
import type { CenteringAction, PointInput } from './state';

const ANGLE_STEP = 5;

/** Keeps focus where it is, so a hardware keyboard can carry on in the same field. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

interface KeypadProps {
  point: PointInput;
  number: number;
  onNext: () => void;
  /** Called when a key other than "next" is pressed. */
  onEdit: () => void;
  dispatch: Dispatch<CenteringAction>;
}

/** Types into the reading of one point. Laid out like the pad on a machine control. */
export function Keypad({ point, number, onNext, onEdit, dispatch }: KeypadProps) {
  const edit = (action: CenteringAction) => {
    dispatch(action);
    onEdit();
  };
  const setReading = (text: string) => edit({ type: 'setReading', id: point.id, text });
  const turn = (step: number) =>
    edit({ type: 'dragAngle', id: point.id, angleDeg: normalizeAngle(point.angleDeg + step) });

  return (
    <section className="ctr-keypad" aria-labelledby="ctr-keypad-title">
      <h2 id="ctr-keypad-title" className="ctr-hidden">
        Klávesnica, bod {number}
      </h2>
      <div className="ctr-keys" onMouseDown={keepFocus}>
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className="ctr-key"
            aria-label={
              key === '±' ? 'Zmeniť znamienko' : key === '.' ? 'Desatinná bodka' : undefined
            }
            onClick={() =>
              key === '±'
                ? edit({ type: 'toggleSign', id: point.id })
                : setReading(appendKey(point.reading, key))
            }
          >
            {key}
          </button>
        ))}
      </div>
      <div className="ctr-actions" onMouseDown={keepFocus}>
        <button
          type="button"
          className="ctr-key"
          aria-label="Zmazať znak"
          onClick={() => setReading(eraseKey(point.reading))}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />
          </svg>
        </button>
        <button
          type="button"
          className="ctr-key"
          aria-label={`Zmenšiť uhol o ${ANGLE_STEP} stupňov`}
          onClick={() => turn(-ANGLE_STEP)}
        >
          −{ANGLE_STEP}°
        </button>
        <button
          type="button"
          className="ctr-key"
          aria-label={`Zväčšiť uhol o ${ANGLE_STEP} stupňov`}
          onClick={() => turn(ANGLE_STEP)}
        >
          +{ANGLE_STEP}°
        </button>
        <button type="button" className="ctr-key ctr-next" onClick={onNext}>
          Ďalší bod
        </button>
      </div>
    </section>
  );
}
