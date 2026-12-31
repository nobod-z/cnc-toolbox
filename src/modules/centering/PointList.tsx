import { useEffect, useRef, type Dispatch, type ReactNode } from 'react';
import { isUnfinished, parseNumber } from './input';
import { MAX_INPUT_LENGTH } from './keys';
import {
  MAX_POINTS,
  MIN_POINTS,
  type CenteringAction,
  type CenteringState,
} from './state';

const isInvalid = (text: string) => !isUnfinished(text) && parseNumber(text) === null;

interface PointListProps {
  state: CenteringState;
  activeId: string | null;
  onActivate: (id: string) => void;
  dispatch: Dispatch<CenteringAction>;
  /** The hole or boss switch, shown above the table it applies to. */
  children: ReactNode;
}

export function PointList({ state, activeId, onActivate, dispatch, children }: PointListProps) {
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
      <div className="ctr-panel-head">
        <h2 id="ctr-points-title">Merané body</h2>
        {children}
      </div>
      <table className="ctr-points">
        <thead>
          <tr>
            <th scope="col">Bod</th>
            <th scope="col">Uhol (°)</th>
            <th scope="col">Odchýlka (µm)</th>
            <th scope="col">
              <span className="ctr-hidden">Odstrániť</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {points.map((point, i) => {
            const number = i + 1;
            const active = point.id === activeId;
            return (
              <tr key={point.id} data-active={active || undefined} onFocus={() => onActivate(point.id)}>
                <th scope="row">
                  <button
                    type="button"
                    className="ctr-button ctr-point-number"
                    aria-label={`Vybrať bod ${number}`}
                    aria-pressed={active}
                    onClick={() => onActivate(point.id)}
                  >
                    {number}
                  </button>
                </th>
                <td>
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
                </td>
                <td>
                  {/* inputMode "none": the keypad below replaces the phone keyboard. */}
                  <input
                    type="text"
                    inputMode="none"
                    autoComplete="off"
                    className="ctr-reading"
                    data-reading={point.id}
                    maxLength={MAX_INPUT_LENGTH}
                    placeholder="0"
                    aria-label={`Odchýlka v mikrometroch, bod ${number}`}
                    aria-invalid={isInvalid(point.reading)}
                    value={point.reading}
                    onChange={(event) =>
                      dispatch({ type: 'setReading', id: point.id, text: event.target.value })
                    }
                  />
                </td>
                <td>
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
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        ref={addButton}
        type="button"
        className="ctr-button"
        disabled={points.length >= MAX_POINTS}
        onClick={() => dispatch({ type: 'addPoint' })}
      >
        + Pridať bod
      </button>
    </section>
  );
}
