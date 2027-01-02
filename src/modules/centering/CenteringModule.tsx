import { useEffect, useReducer, useRef, useState } from 'react';
import { readStored, writeStored } from '../../shared/storage';
import '../../shared/console/console.css';
import './centering.css';
import { Dial } from './Dial';
import { assessFit } from './fit';
import { HoldButton } from '../../shared/console/HoldButton';
import { Keypad } from './Keypad';
import { Legend } from './Legend';
import type { CenteringMode } from './math';
import { PointList, type Field } from './PointList';
import { CompactResult, ResultPanel } from './ResultPanel';
import { Segmented } from '../../shared/console/Segmented';
import {
  centeringReducer,
  createDefaultState,
  isDefaultState,
  parseStored,
  solveState,
  STORAGE_KEY,
  toStored,
} from './state';
import { StatusMessage } from '../../shared/console/StatusMessage';
import { useKeypad, useScrolledAway } from '../../shared/console/useDock';

const MODES: readonly { value: CenteringMode; label: string }[] = [
  { value: 'hole', label: 'Diera' },
  { value: 'boss', label: 'Čap' },
];

export function CenteringModule() {
  const [initial] = useState(() => readStored(STORAGE_KEY, parseStored, createDefaultState()));
  const [state, dispatch] = useReducer(centeringReducer, initial);
  const [cell, setCell] = useState<{ id: string | null; field: Field }>({
    id: null,
    field: 'reading',
  });
  const [saveFailed, setSaveFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const resultGone = useScrolledAway(root, '.ctr-readout');

  useEffect(() => {
    // Opening the module alone must not overwrite what is stored.
    if (state !== initial) setSaveFailed(!writeStored(STORAGE_KEY, toStored(state)));
  }, [state, initial]);

  const result = solveState(state);
  const fit = result.ok ? assessFit(result) : null;
  // The keypad always has a target: the chosen point, or the first one.
  const activeIndex = Math.max(
    0,
    state.points.findIndex((point) => point.id === cell.id),
  );
  const active = state.points[activeIndex]!;

  // An angle typed on the keypad has no blur to finish it.
  const keypad = useKeypad(() => dispatch({ type: 'commitAngle', id: active.id }));
  const last = keypad.phone && activeIndex === state.points.length - 1;

  const activate = (id: string, field: Field) => {
    // An angle typed on the keypad has no blur to finish it.
    if (cell.field === 'angle' && (active.id !== id || field !== 'angle')) {
      dispatch({ type: 'commitAngle', id: active.id });
    }
    setCell({ id, field });
  };

  const inputOf = (id: string, field: Field) =>
    document.querySelector<HTMLInputElement>(`[data-cell="${id}-${field}"]`);
  /** On short screens the row being typed into may sit behind the docked keypad. */
  const reveal = (id: string) => inputOf(id, cell.field)?.scrollIntoView({ block: 'nearest' });

  const selectNext = () => {
    const next = state.points[(activeIndex + 1) % state.points.length]!;
    activate(next.id, cell.field);
    // Focus follows only if it already is in a cell, or typing would go astray.
    if (document.activeElement?.hasAttribute('data-cell')) {
      inputOf(next.id, cell.field)?.focus({ preventScroll: true });
    }
    reveal(next.id);
  };

  return (
    <div className="ctr" ref={root} data-keypad={keypad.room || undefined}>
      {resultGone && <CompactResult result={result} />}
      <div className="ctr-side">
        <ResultPanel state={state} result={result} />
        {saveFailed && (
          <div className="ctr-alert" role="alert">
            <StatusMessage tone="warning">
              Merania sa nepodarilo uložiť. Po zatvorení aplikácie sa stratia.
            </StatusMessage>
          </div>
        )}
        <PointList
          state={state}
          activeId={active.id}
          activeField={keypad.open ? cell.field : null}
          onActivate={(id, field) => {
            activate(id, field);
            keypad.show();
          }}
          onPick={(id) => activate(id, 'reading')}
          residuals={result.ok ? result.residuals : null}
          worstId={fit?.worstId ?? null}
          dispatch={dispatch}
        >
          <Segmented
            label="Meraný prvok"
            options={MODES}
            value={state.mode}
            onChange={(mode) => dispatch({ type: 'setMode', mode })}
          />
        </PointList>
        <Keypad
          point={active}
          number={activeIndex + 1}
          field={cell.field}
          open={keypad.open}
          onClose={keypad.close}
          last={last}
          onNext={last ? keypad.close : selectNext}
          onEdit={() => reveal(active.id)}
          dispatch={dispatch}
        />
      </div>

      <section className="ctr-stage" aria-labelledby="ctr-dial-title">
        <h2 id="ctr-dial-title" className="ctr-hidden">
          Rozloženie bodov
        </h2>
        <div className="ctr-dial-box">
          <Dial
            points={state.points}
            activeId={active.id}
            result={result.ok ? result : null}
            onSelect={(id) => activate(id, 'reading')}
            onDrag={(id, angleDeg) => {
              activate(id, 'angle');
              dispatch({ type: 'dragAngle', id, angleDeg });
            }}
          />
        </div>
        <div className="ctr-tools">
          <Legend />
          <HoldButton
            label="Vymazať"
            hint="Podržte 2 s pre vymazanie"
            doneMessage="Merania sú vymazané"
            disabled={isDefaultState(state)}
            onConfirm={() => dispatch({ type: 'clear' })}
          />
        </div>
      </section>
    </div>
  );
}
