import { useEffect, useRef, type Dispatch } from 'react';
import { HoldButton } from './HoldButton';
import { isUnfinished, parseNumber } from './input';
import {
  isDefaultState,
  MAX_POINTS,
  MIN_POINTS,
  type CenteringAction,
  type CenteringState,
} from './state';

const MAX_INPUT_LENGTH = 12;

const isInvalid = (text: string) => !isUnfinished(text) && parseNumber(text) === null;

interface PointListProps {
  state: CenteringState;
  activeId: string | null;
  onActivate: (id: string) => void;
  dispatch: Dispatch<CenteringAction>;
}

export function PointList({ state, activeId, onActivate, dispatch }: PointListProps) {
  const { points } = state;
  const addButton = useRef<HTMLButtonElement>(null);
  const previousCount = useRef(points.length);

  useEffect(() => {
    // A removed row takes keyboard focus with it; hand it over instead of losing it.
    if (points.length < previousCount.current && document.activeElement === document.body) {
      addButton.current?.focus({ preventScroll: true });
    }
    previousCount.current = points.length;
  }, [points.length]);

  return (
    <section className="ctr-panel" aria-labelledby="ctr-points-title">
      <h2 id="ctr-points-title">Merané body</h2>
      <div className="ctr-point ctr-point-head" aria-hidden="true">
        <span>Bod</span>
        <span>Uhol (°)</span>
        <span>Odchýlka (µm)</span>
      </div>
      <ol className="ctr-points">
        {points.map((point, i) => {
          const number = i + 1;
          return (
            <li
              key={point.id}
              className="ctr-point"
              data-active={point.id === activeId || undefined}
              onFocus={() => onActivate(point.id)}
            >
              <span className="ctr-point-number">{number}</span>
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={MAX_INPUT_LENGTH}
                aria-label={`Uhol v stupňoch, bod ${number}`}
                aria-invalid={point.angleDraft !== null && isInvalid(point.angleDraft)}
                value={point.angleDraft ?? String(point.angleDeg)}
                onChange={(event) =>
                  dispatch({ type: 'typeAngle', id: point.id, text: event.target.value })
                }
                onBlur={() => dispatch({ type: 'commitAngle', id: point.id })}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') dispatch({ type: 'commitAngle', id: point.id });
                }}
              />
              <input
                type="text"
                inputMode="decimal"
                autoComplete="off"
                maxLength={MAX_INPUT_LENGTH}
                placeholder="0"
                aria-label={`Odchýlka v mikrometroch, bod ${number}`}
                aria-invalid={isInvalid(point.reading)}
                value={point.reading}
                onChange={(event) =>
                  dispatch({ type: 'setReading', id: point.id, text: event.target.value })
                }
              />
              <button
                type="button"
                className="ctr-button ctr-icon-button"
                aria-label={`Zmeniť znamienko odchýlky, bod ${number}`}
                // Keeps focus in the input, so the phone keypad stays open.
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onActivate(point.id);
                  dispatch({ type: 'toggleSign', id: point.id });
                }}
              >
                ±
              </button>
              <button
                type="button"
                className="ctr-button ctr-icon-button"
                aria-label={`Odstrániť bod ${number}`}
                disabled={points.length <= MIN_POINTS}
                onClick={() => dispatch({ type: 'removePoint', id: point.id })}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="ctr-actions">
        <button
          ref={addButton}
          type="button"
          className="ctr-button"
          disabled={points.length >= MAX_POINTS}
          onClick={() => dispatch({ type: 'addPoint' })}
        >
          + Pridať bod
        </button>
        <HoldButton
          label="Vymazať"
          hint="Podržte 2 s pre vymazanie"
          doneMessage="Merania sú vymazané"
          disabled={isDefaultState(state)}
          onConfirm={() => dispatch({ type: 'clear' })}
        />
      </div>
    </section>
  );
}
