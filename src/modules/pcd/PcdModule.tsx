import { useEffect, useRef, useState } from 'react';
import '../../shared/console/console.css';
import { HoldButton } from '../../shared/console/HoldButton';
import { Keypad } from '../../shared/console/Keypad';
import { createHoldTimer } from '../../shared/console/hold';
import { appendKey, eraseKey } from '../../shared/console/keys';
import { CompactReadout } from '../../shared/console/Readout';
import { StatusMessage } from '../../shared/console/StatusMessage';
import { useKeypad, useScrolledAway } from '../../shared/console/useDock';
import { readStored, writeStored } from '../../shared/storage';
import { Dial } from './Dial';
import { DoneIcon } from './DoneIcon';
import type { DragTarget } from './drag';
import { Fields } from './Fields';
import { HoleTable } from './HoleTable';
import './pcd.css';
import { axesOf, ResultPanel } from './ResultPanel';
import {
  assess,
  changeGeometry,
  createDefaultState,
  FIELD_NAMES,
  fieldsOf,
  flipSign,
  isDefaultState,
  parseStored,
  solveState,
  stepAngle,
  STORAGE_KEY,
  toggleDone,
  type Field,
  type PcdState,
} from './state';

const LOCK_HINT = 'Ťahanie je zamknuté, máte hotové diery. Ručná zmena uhla zruší ich označenie.';
const LOCK_HINT_MS = 5000;

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function PcdModule() {
  const [initial] = useState(() => readStored(STORAGE_KEY, parseStored, createDefaultState()));
  const [state, setState] = useState<PcdState>(initial);
  const [chosenField, setChosenField] = useState<Field>('diameterMm');
  /** The first key replaces a finished value; appending to 0 would never be wanted. */
  const [replaceNext, setReplaceNext] = useState(true);
  const [chosenHole, setChosenHole] = useState(0);
  const [saveFailed, setSaveFailed] = useState(false);
  const [lockHint, setLockHint] = useState(false);
  const [hintTimer] = useState(() => createHoldTimer(LOCK_HINT_MS));
  const root = useRef<HTMLDivElement>(null);
  const resultGone = useScrolledAway(root, '.ctr-readout');

  useEffect(() => {
    // Opening the module alone must not overwrite what is stored.
    if (state !== initial) setSaveFailed(!writeStored(STORAGE_KEY, state));
  }, [state, initial]);

  useEffect(() => () => void hintTimer.cancel(), [hintTimer]);

  const result = solveState(state);
  const { messages, invalid } = assess(state, result);
  const holes = result.ok ? result.holes : [];
  // Fewer holes than before must not leave the selection pointing at nothing.
  const selected = Math.min(chosenHole, Math.max(0, holes.length - 1));
  const hole = holes[selected] ?? null;

  const fields = fieldsOf(state.mode);
  // The span field disappears with the arc; the keypad still needs a target.
  const field = fields.includes(chosenField) ? chosenField : 'startAngleDeg';
  const isAngle = field === 'startAngleDeg' || field === 'spanDeg';

  // Reopening a finished value replaces it again.
  const keypad = useKeypad(() => setReplaceNext(true));
  const last = keypad.phone && field === fields.at(-1);

  const activate = (next: Field) => {
    if (next !== field) setReplaceNext(true);
    setChosenField(next);
  };
  const inputOf = (name: Field) => document.querySelector<HTMLInputElement>(`[data-cell="${name}"]`);
  const type = (name: Field, text: string, finished = false) => {
    setState((current) => changeGeometry(current, { [name]: text }));
    setReplaceNext(finished);
  };
  /** Typing on the keypad; the field may sit behind the dock on short screens. */
  const press = (text: string, finished = false) => {
    type(field, text, finished);
    inputOf(field)?.scrollIntoView({ block: 'nearest' });
  };

  const selectNext = () => {
    const next = fields[(fields.indexOf(field) + 1) % fields.length]!;
    activate(next);
    // Focus follows only if it already is in a field, or typing would go astray.
    if (document.activeElement?.hasAttribute('data-cell')) {
      inputOf(next)?.focus({ preventScroll: true });
    }
    inputOf(next)?.scrollIntoView({ block: 'nearest' });
  };

  const dragHole = (index: number, target: DragTarget, text: string) => {
    // A stray swipe must not wipe a drilled series.
    if (state.done.length > 0) {
      setLockHint(true);
      hintTimer.cancel();
      hintTimer.start(() => setLockHint(false));
      return;
    }
    setChosenHole(index);
    activate(target);
    type(target, text, true);
  };

  const toggle = (index: number) => setState((current) => toggleDone(current, index));

  const selectOnDial = (index: number) => {
    setChosenHole(index);
    // Only the panel beside the dial may scroll; on phones the page would jump away.
    if (window.matchMedia('(min-width: 900px)').matches) {
      root.current
        ?.querySelectorAll('.pcd-holes tbody th button')
        [index]?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div className="ctr pcd" ref={root} data-keypad={keypad.room || undefined}>
      {resultGone && <CompactReadout {...axesOf(hole)} />}
      <div className="ctr-side">
        <ResultPanel hole={hole} messages={messages} />
        {saveFailed && (
          <div className="ctr-alert" role="alert">
            <StatusMessage tone="warning">
              Zadanie sa nepodarilo uložiť. Po zatvorení aplikácie sa stratí.
            </StatusMessage>
          </div>
        )}
        <Fields
          state={state}
          activeField={keypad.open ? field : null}
          invalid={invalid}
          onMode={(mode) => {
            setState((current) => changeGeometry(current, { mode }));
            // Hiding the span field can move the keypad to another one.
            setReplaceNext(true);
          }}
          onActivate={(next) => {
            activate(next);
            keypad.show();
          }}
          onType={type}
        />
        <HoleTable
          holes={holes}
          selected={selected}
          done={state.done}
          onSelect={setChosenHole}
          onToggleDone={toggle}
        />
        <Keypad
          title={capitalize(FIELD_NAMES[field])}
          open={keypad.open}
          onClose={keypad.close}
          signDisabled={field === 'diameterMm' || field === 'count' || field === 'spanDeg'}
          pointDisabled={field === 'count'}
          stepDisabled={!isAngle}
          onKey={(key) => press(appendKey(replaceNext ? '' : state[field], key))}
          onSign={() => {
            const text = flipSign(state[field]);
            press(text, replaceNext && text !== '-');
          }}
          onErase={() => press(eraseKey(state[field]))}
          onStep={(step) => press(stepAngle(field, state[field], step), true)}
          nextLabel={last ? 'Hotovo' : 'Ďalšie pole'}
          onNext={last ? keypad.close : selectNext}
        />
      </div>

      <section className="ctr-stage" aria-labelledby="pcd-dial-title">
        <h2 id="pcd-dial-title" className="ctr-hidden">
          Rozloženie dier
        </h2>
        <div className="ctr-dial-box">
          <Dial
            state={state}
            holes={holes}
            selected={selected}
            done={state.done}
            onSelect={selectOnDial}
            onDrag={dragHole}
          />
        </div>
        {/* Always present: screen readers announce the text, and showing it moves nothing. */}
        <p className="pcd-lock-hint" role="status">
          {lockHint && state.done.length > 0 ? LOCK_HINT : ''}
        </p>
        <div className="pcd-mark">
          {/* The label stays the same in both states; aria-pressed tells them apart. */}
          <button
            type="button"
            className="ctr-button pcd-mark-button"
            disabled={!hole}
            aria-pressed={state.done.includes(selected)}
            onClick={() => toggle(selected)}
          >
            <DoneIcon done={state.done.includes(selected)} />
            {hole ? `Diera ${hole.number} hotová` : 'Diera hotová'}
          </button>
        </div>
        <div className="ctr-tools">
          <HoldButton
            label="Vymazať"
            hint="Podržte 2 s pre vymazanie"
            doneMessage="Zadanie je vymazané"
            disabled={isDefaultState(state)}
            onConfirm={() => {
              setState(createDefaultState());
              setChosenField('diameterMm');
              setReplaceNext(true);
              setChosenHole(0);
            }}
          />
        </div>
      </section>
    </div>
  );
}
