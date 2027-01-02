import type { MouseEvent } from 'react';
import { ANGLE_STEP_DEG } from './input';
import { KEYS } from './keys';

/** Keeps focus where it is, so a hardware keyboard can carry on in the same field. */
const keepFocus = (event: MouseEvent) => event.preventDefault();

interface KeypadProps {
  /** Names the field being typed into. */
  title: string;
  /** False only on phones, where the keypad then waits below the screen. */
  open: boolean;
  /** Phones only. */
  onClose: () => void;
  /** Keys that make no sense for the field. */
  signDisabled: boolean;
  pointDisabled?: boolean;
  stepDisabled: boolean;
  /** A digit or the decimal point. */
  onKey: (key: string) => void;
  onSign: () => void;
  onErase: () => void;
  onStep: (stepDeg: number) => void;
  nextLabel: string;
  onNext: () => void;
}

/** Types into the active field. Laid out like the pad on a machine control. */
export function Keypad({
  title,
  open,
  onClose,
  signDisabled,
  pointDisabled = false,
  stepDisabled,
  onKey,
  onSign,
  onErase,
  onStep,
  nextLabel,
  onNext,
}: KeypadProps) {
  return (
    <section
      className="ctr-keypad"
      data-open={open || undefined}
      inert={!open}
      aria-labelledby="ctr-keypad-title"
      onMouseDown={keepFocus}
    >
      <div className="ctr-keypad-bar">
        <h2 id="ctr-keypad-title">{title}</h2>
        <button type="button" className="ctr-button" onClick={onClose}>
          Skryť klávesnicu
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M6 9l6 6 6-6" />
          </svg>
        </button>
      </div>
      <div className="ctr-pad">
        <div className="ctr-keys">
          {KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className="ctr-key"
              aria-label={
                key === '±' ? 'Zmeniť znamienko' : key === '.' ? 'Desatinná bodka' : undefined
              }
              disabled={(key === '±' && signDisabled) || (key === '.' && pointDisabled)}
              onClick={() => (key === '±' ? onSign() : onKey(key))}
            >
              {key}
            </button>
          ))}
        </div>
        <div className="ctr-actions">
          <button type="button" className="ctr-key" aria-label="Zmazať znak" onClick={onErase}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5h12v14H9l-6-7zM12 9l6 6M18 9l-6 6" />
            </svg>
          </button>
          <button
            type="button"
            className="ctr-key"
            aria-label={`Zmenšiť uhol o ${ANGLE_STEP_DEG} stupňov`}
            disabled={stepDisabled}
            onClick={() => onStep(-ANGLE_STEP_DEG)}
          >
            −{ANGLE_STEP_DEG}°
          </button>
          <button
            type="button"
            className="ctr-key"
            aria-label={`Zväčšiť uhol o ${ANGLE_STEP_DEG} stupňov`}
            disabled={stepDisabled}
            onClick={() => onStep(ANGLE_STEP_DEG)}
          >
            +{ANGLE_STEP_DEG}°
          </button>
          <button type="button" className="ctr-key ctr-next" onClick={onNext}>
            {nextLabel}
          </button>
        </div>
      </div>
    </section>
  );
}
