import { useEffect, useRef, type Dispatch, type ReactNode } from 'react';
import { MIN_POINTS_TO_BLAME, roundUm } from './fit';
import { isUnfinished, parseNumber } from '../../shared/console/input';
import { MAX_INPUT_LENGTH } from '../../shared/console/keys';
import type { PointResidual } from './math';
import { NoValue } from '../../shared/console/Readout';
import {
  MAX_POINTS,
  MIN_POINTS,
  type CenteringAction,
  type CenteringState,
} from './state';

/** The cell the keypad types into. */
export type Field = 'angle' | 'reading';

const isInvalid = (text: string) => !isUnfinished(text) && parseNumber(text) === null;

/** Signed, one decimal, with a real minus. */
function formatError(residualUm: number): string {
  const value = roundUm(Math.abs(residualUm));
  if (value === 0) return '0.0';
  return `${residualUm < 0 ? '−' : '+'}${value.toFixed(1)}`;
}

interface PointListProps {
  state: CenteringState;
  activeId: string;
  /** null while the keypad is closed; no cell is outlined then. */
  activeField: Field | null;
  /** A tap or focus in a cell. */
  onActivate: (id: string, field: Field) => void;
  /** The point number: chooses the point without opening the keypad. */
  onPick: (id: string) => void;
  /** Error of each point against the fitted circle, once there is a result. */
  residuals: readonly PointResidual[] | null;
  /** Point whose reading is probably wrong. */
  worstId: string | null;
  dispatch: Dispatch<CenteringAction>;
  /** The hole or boss switch, shown above the table it applies to. */
  children: ReactNode;
}

export function PointList({
  state,
  activeId,
  activeField,
  onActivate,
  onPick,
  residuals,
  worstId,
  dispatch,
  children,
}: PointListProps) {
  const { points } = state;
  // Shown before the result too, so columns do not move while typing.
  const showErrors = points.length >= MIN_POINTS_TO_BLAME;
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
    <section className="ctr-points-area" aria-labelledby="ctr-points-title">
      <h2 id="ctr-points-title" className="ctr-hidden">
        Merané body
      </h2>
      <div className="ctr-setup">{children}</div>
      <table className="ctr-points" data-errors={showErrors || undefined}>
        <thead>
          <tr>
            <th scope="col">Bod</th>
            <th scope="col">Uhol (°)</th>
            <th scope="col">Odchýlka (µm)</th>
            {showErrors && <th scope="col">Chyba (µm)</th>}
            <th scope="col">
              <span className="ctr-hidden">Odstrániť</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {points.map((point, i) => {
            const number = i + 1;
            const active = point.id === activeId;
            const cell = (field: Field) => ({
              className: 'ctr-cell',
              'data-active': (active && field === activeField) || undefined,
            });
            const residual = residuals?.find(({ id }) => id === point.id);
            const worst = point.id === worstId;
            return (
              <tr key={point.id} data-active={active || undefined}>
                <th scope="row">
                  <button
                    type="button"
                    className="ctr-point-number"
                    aria-label={`Vybrať bod ${number}`}
                    aria-pressed={active}
                    onClick={() => onPick(point.id)}
                  >
                    {number}
                  </button>
                </th>
                <td {...cell('angle')}>
                  {/* inputMode "none": the keypad below replaces the phone keyboard. */}
                  <input
                    type="text"
                    inputMode="none"
                    data-cell={`${point.id}-angle`}
                    autoComplete="off"
                    maxLength={MAX_INPUT_LENGTH}
                    aria-label={`Uhol v stupňoch, bod ${number}`}
                    aria-invalid={point.angleDraft !== null && isInvalid(point.angleDraft)}
                    value={point.angleDraft ?? String(point.angleDeg)}
                    onFocus={() => onActivate(point.id, 'angle')}
                    onClick={() => onActivate(point.id, 'angle')}
                    onChange={(event) =>
                      dispatch({ type: 'typeAngle', id: point.id, text: event.target.value })
                    }
                    onBlur={() => dispatch({ type: 'commitAngle', id: point.id })}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') dispatch({ type: 'commitAngle', id: point.id });
                    }}
                  />
                </td>
                <td {...cell('reading')}>
                  <input
                    type="text"
                    inputMode="none"
                    autoComplete="off"
                    className="ctr-reading"
                    data-cell={`${point.id}-reading`}
                    maxLength={MAX_INPUT_LENGTH}
                    aria-label={`Odchýlka v mikrometroch, bod ${number}`}
                    aria-invalid={isInvalid(point.reading)}
                    value={point.reading}
                    onFocus={() => onActivate(point.id, 'reading')}
                    onClick={() => onActivate(point.id, 'reading')}
                    onChange={(event) =>
                      dispatch({ type: 'setReading', id: point.id, text: event.target.value })
                    }
                  />
                </td>
                {showErrors && (
                  <td className="ctr-error" data-worst={worst || undefined}>
                    {worst && (
                      <>
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                          <path d="M12 3 22 21H2zM12 10v5M12 17v2" />
                        </svg>
                        <span className="ctr-hidden">Skontrolujte: </span>
                      </>
                    )}
                    {residual ? formatError(residual.residualUm) : <NoValue />}
                  </td>
                )}
                <td>
                  <button
                    type="button"
                    className="ctr-remove"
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
        className="ctr-button ctr-add"
        disabled={points.length >= MAX_POINTS}
        onClick={() => dispatch({ type: 'addPoint' })}
      >
        + Pridať bod
      </button>
    </section>
  );
}
