import { useEffect, useReducer, useState } from 'react';
import { readStored, writeStored } from '../../shared/storage';
import './centering.css';
import type { CenteringMode } from './math';
import { Dial } from './Dial';
import { HoldButton } from './HoldButton';
import { Keypad } from './Keypad';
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

  const selectNext = () => {
    const next = state.points[(activeIndex + 1) % state.points.length]!;
    setActiveId(next.id);
    // Focus follows only if it already is in a reading, or typing would go astray.
    if (document.activeElement?.hasAttribute('data-reading')) {
      document
        .querySelector<HTMLInputElement>(`[data-reading="${next.id}"]`)
        ?.focus({ preventScroll: true });
    }
  };

  return (
    <div className="ctr">
      <div className="ctr-column">
        <ResultPanel state={state} result={result} />
        {saveFailed && (
          <div role="alert">
            <StatusMessage tone="warning">
              Merania sa nepodarilo uložiť. Po zatvorení aplikácie sa stratia.
            </StatusMessage>
          </div>
        )}
        <section className="ctr-panel" aria-labelledby="ctr-dial-title">
        <h2 id="ctr-dial-title">Rozloženie bodov</h2>
        <div className="ctr-presets" role="group" aria-label="Rýchle rozloženie, vymaže odchýlky">
          {PRESETS.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="ctr-button"
              aria-pressed={matchesPreset(state.points, preset)}
              onClick={() => dispatch({ type: 'applyPreset', angles: preset.angles })}
            >
              {preset.label}
            </button>
          ))}
        </div>
        <Dial
          points={state.points}
          activeId={active.id}
          snap={state.snap}
          result={result.ok ? result : null}
          onSelect={setActiveId}
          onDrag={(id, angleDeg) => dispatch({ type: 'dragAngle', id, angleDeg })}
        />
        <Segmented
          label="Krok pri ťahaní"
          options={SNAPS}
          value={state.snap}
          onChange={(snap) => dispatch({ type: 'setSnap', snap })}
        />
        </section>
      </div>

      <div className="ctr-column">
        <PointList
          state={state}
          activeId={active.id}
          onActivate={setActiveId}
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
          onNext={selectNext}
          dispatch={dispatch}
        />
        <HoldButton
          label="Vymazať"
          hint="Podržte 2 s pre vymazanie"
          doneMessage="Merania sú vymazané"
          disabled={isDefaultState(state)}
          onConfirm={() => dispatch({ type: 'clear' })}
        />
        <details className="ctr-panel ctr-legend">
          <summary>Legenda</summary>
          <ul>
            <li>
              <strong>Jednotky:</strong> odchýlky sa zadávajú v µm, posun je v mm. 1 µm = 0,001 mm.
            </li>
            <li>
              <strong>Znamienko:</strong> + znamená viac stlačený dotyk odchýlkomera.
            </li>
            <li>
              <strong>Orientácia:</strong> pohľad zhora, +X vpravo, +Y hore. C0° leží na +X, uhly
              rastú proti smeru hodinových ručičiek (CCW).
            </li>
            <li>
              <strong>Posun:</strong> o koľko posunúť vreteno z aktuálnej polohy do stredu prvku.
              Šípka ukazuje smer, jej dĺžka je orientačná.
            </li>
            <li>
              <strong>Diera:</strong> vreteno sa posúva od miesta s väčšou odchýlkou.
            </li>
            <li>
              <strong>Čap:</strong> vreteno sa posúva k miestu s väčšou odchýlkou.
            </li>
            <li>
              <strong>Ovalita / max. chyba:</strong> najväčšia odchýlka bodu od vypočítanej kružnice,
              dostupná od 4 bodov.
            </li>
          </ul>
        </details>
      </div>
    </div>
  );
}
