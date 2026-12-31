import { useEffect, useReducer, useState } from 'react';
import { readStored, writeStored } from '../../shared/storage';
import './centering.css';
import type { CenteringMode } from './math';
import { Dial } from './Dial';
import { HoldButton } from './HoldButton';
import { Keypad } from './Keypad';
import { Legend } from './Legend';
import { PointList } from './PointList';
import { ResultPanel } from './ResultPanel';
import { Segmented } from './Segmented';
import {
  centeringReducer,
  createDefaultState,
  isDefaultState,
  matchesPreset,
  parseStored,
  PRESETS,
  solveState,
  STORAGE_KEY,
  toStored,
  type Snap,
} from './state';
import { StatusMessage } from './StatusMessage';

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
  const [activeId, setActiveId] = useState<string | null>(null);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    // Opening the module alone must not overwrite what is stored.
    if (state !== initial) setSaveFailed(!writeStored(STORAGE_KEY, toStored(state)));
  }, [state, initial]);

  const result = solveState(state);
  // The keypad always has a target: the chosen point, or the first one.
  const activeIndex = Math.max(
    0,
    state.points.findIndex((point) => point.id === activeId),
  );
  const active = state.points[activeIndex]!;

  /** On short screens the row being typed into may sit behind the docked keypad. */
  const reveal = (id: string) =>
    document.querySelector(`[data-reading="${id}"]`)?.scrollIntoView({ block: 'nearest' });

  const selectNext = () => {
    const next = state.points[(activeIndex + 1) % state.points.length]!;
    setActiveId(next.id);
    // Focus follows only if it already is in a reading, or typing would go astray.
    if (document.activeElement?.hasAttribute('data-reading')) {
      document
        .querySelector<HTMLInputElement>(`[data-reading="${next.id}"]`)
        ?.focus({ preventScroll: true });
    }
    reveal(next.id);
  };

  return (
    <div className="ctr">
      <div className="ctr-side">
        <ResultPanel state={state} result={result} />
        {saveFailed && (
          <div className="ctr-alert" role="alert">
            <StatusMessage tone="warning">
              Merania sa nepodarilo uložiť. Po zatvorení aplikácie sa stratia.
            </StatusMessage>
          </div>
        )}
        <PointList state={state} activeId={active.id} onActivate={setActiveId} dispatch={dispatch}>
          <Segmented
            label="Meraný prvok"
            options={MODES}
            value={state.mode}
            onChange={(mode) => dispatch({ type: 'setMode', mode })}
          />
          <div className="ctr-presets" role="group" aria-label="Rýchle rozloženie, vymaže odchýlky">
            {PRESETS.map((preset) => (
              <button
                key={preset.label}
                type="button"
                className="ctr-option"
                aria-pressed={matchesPreset(state.points, preset)}
                onClick={() => dispatch({ type: 'applyPreset', angles: preset.angles })}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </PointList>
        <Keypad
          point={active}
          number={activeIndex + 1}
          onNext={selectNext}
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
            snap={state.snap}
            result={result.ok ? result : null}
            onSelect={setActiveId}
            onDrag={(id, angleDeg) => dispatch({ type: 'dragAngle', id, angleDeg })}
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
