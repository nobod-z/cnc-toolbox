import { useEffect, useReducer, useRef, useState } from 'react';
import { readStored, writeStored } from '../../shared/storage';
import './centering.css';
import { Dial } from './Dial';
import { assessFit } from './fit';
import { HoldButton } from './HoldButton';
import { Keypad } from './Keypad';
import { Legend } from './Legend';
import type { CenteringMode } from './math';
import { PointList, type Field } from './PointList';
import { CompactResult, ResultPanel } from './ResultPanel';
import { Segmented } from './Segmented';
import {
  centeringReducer,
  createDefaultState,
  findPreset,
  isDefaultState,
  parseStored,
  PRESETS,
  solveState,
  STORAGE_KEY,
  toStored,
  type Snap,
} from './state';
import { StatusMessage } from './StatusMessage';
import { useFoldForDial, useScrolledAway } from './useDock';

const MODES: readonly { value: CenteringMode; label: string }[] = [
  { value: 'hole', label: 'Diera' },
  { value: 'boss', label: 'Čap' },
];

const SNAPS: readonly { value: Snap; label: string }[] = [
  { value: 5, label: '5°' },
  { value: 15, label: '15°' },
  { value: null, label: 'Voľne' },
];

export function CenteringModule() {
  const [initial] = useState(() => readStored(STORAGE_KEY, parseStored, createDefaultState()));
  const [state, dispatch] = useReducer(centeringReducer, initial);
  const [cell, setCell] = useState<{ id: string | null; field: Field }>({
    id: null,
    field: 'reading',
  });
  const [folded, setFolded] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLElement>(null);
  const resultGone = useScrolledAway(root, '.ctr-readout');

  useEffect(() => {
    // Opening the module alone must not overwrite what is stored.
    if (state !== initial) setSaveFailed(!writeStored(STORAGE_KEY, toStored(state)));
  }, [state, initial]);

  // On short phones the open keypad would cover the dial, so it steps aside once.
  useFoldForDial(stage, () => setFolded(true));

  const result = solveState(state);
  const fit = result.ok ? assessFit(result) : null;
  const preset = findPreset(state.points);
  // The keypad always has a target: the chosen point, or the first one.
  const activeIndex = Math.max(
    0,
    state.points.findIndex((point) => point.id === cell.id),
  );
  const active = state.points[activeIndex]!;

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
    <div className="ctr" ref={root}>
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
          activeField={cell.field}
          onActivate={(id, field) => {
            activate(id, field);
            setFolded(false);
          }}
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
          <div className="ctr-presets" role="group" aria-label="Rýchle rozloženie, vymaže odchýlky">
            {PRESETS.map((option) => (
              <button
                key={option.label}
                type="button"
                className="ctr-option"
                aria-pressed={option === preset}
                onClick={() => dispatch({ type: 'applyPreset', angles: option.angles })}
              >
                {option.label}
              </button>
            ))}
            {/* States a fact, so it is no button: there is nothing to apply. */}
            {!preset && (
              <span className="ctr-option" data-selected>
                Vlastné
              </span>
            )}
          </div>
        </PointList>
        <Keypad
          point={active}
          number={activeIndex + 1}
          field={cell.field}
          folded={folded}
          onFold={setFolded}
          onNext={selectNext}
          onEdit={() => reveal(active.id)}
          dispatch={dispatch}
        />
      </div>

      <section ref={stage} className="ctr-stage" aria-labelledby="ctr-dial-title">
        <h2 id="ctr-dial-title" className="ctr-hidden">
          Rozloženie bodov
        </h2>
        <div className="ctr-dial-box">
          <Dial
            points={state.points}
            activeId={active.id}
            snap={state.snap}
            result={result.ok ? result : null}
            onSelect={(id) => activate(id, 'reading')}
            onDrag={(id, angleDeg) => {
              activate(id, 'angle');
              dispatch({ type: 'dragAngle', id, angleDeg });
            }}
          />
        </div>
        <div className="ctr-tools">
          <Segmented
            label="Krok pri ťahaní"
            options={SNAPS}
            value={state.snap}
            onChange={(snap) => dispatch({ type: 'setSnap', snap })}
          />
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
