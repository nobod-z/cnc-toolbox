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
  dispatch: Dispatch<CenteringAction>;
}

/** Types into the reading of one point. */
export function Keypad({ point, number, onNext, dispatch }: KeypadProps) {
  const setReading = (text: string) => dispatch({ type: 'setReading', id: point.id, text });
  const turn = (step: number) =>
    dispatch({ type: 'dragAngle', id: point.id, angleDeg: normalizeAngle(point.angleDeg + step) });

  return (
    <section className="ctr-panel ctr-keypad" aria-labelledby="ctr-keypad-title">
      <div className="ctr-panel-head">
        <h2 id="ctr-keypad-title">Bod {number}</h2>
        <div className="ctr-steps">
          <button
            type="button"
            className="ctr-button"
            aria-label={`Zmenšiť uhol o ${ANGLE_STEP} stupňov`}
            onMouseDown={keepFocus}
            onClick={() => turn(-ANGLE_STEP)}
          >
            −{ANGLE_STEP}°
          </button>
          <button
            type="button"
            className="ctr-button"
            aria-label={`Zväčšiť uhol o ${ANGLE_STEP} stupňov`}
            onMouseDown={keepFocus}
            onClick={() => turn(ANGLE_STEP)}
          >
            +{ANGLE_STEP}°
          </button>
        </div>
      </div>
      <div className="ctr-keys">
        {KEYS.map((key) => (
          <button
            key={key}
            type="button"
            className="ctr-button ctr-key"
            aria-label={
              key === '±' ? 'Zmeniť znamienko' : key === '.' ? 'Desatinná bodka' : undefined
            }
            onMouseDown={keepFocus}
            onClick={() =>
              key === '±'
                ? dispatch({ type: 'toggleSign', id: point.id })
                : setReading(appendKey(point.reading, key))
            }
          >
            {key}
          </button>
        ))}
      </div>
      <div className="ctr-keys ctr-keys-wide">
        <button
          type="button"
          className="ctr-button"
          onMouseDown={keepFocus}
          onClick={() => setReading(eraseKey(point.reading))}
        >
          Zmazať znak
        </button>
        <button type="button" className="ctr-button ctr-next" onMouseDown={keepFocus} onClick={onNext}>
          Ďalší bod
        </button>
      </div>
    </section>
  );
}
