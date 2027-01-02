import type { Dispatch } from 'react';
import { normalizeAngle } from '../../shared/console/input';
import { Keypad as ConsoleKeypad } from '../../shared/console/Keypad';
import { appendKey, eraseKey } from '../../shared/console/keys';
import type { Field } from './PointList';
import type { CenteringAction, PointInput } from './state';

interface KeypadProps {
  point: PointInput;
  number: number;
  field: Field;
  open: boolean;
  onClose: () => void;
  /** Phones only: the last point of the column, where "next" becomes done. */
  last: boolean;
  onNext: () => void;
  /** Called when a key other than "next" is pressed. */
  onEdit: () => void;
  dispatch: Dispatch<CenteringAction>;
}

/** Types into the active cell. */
export function Keypad({
  point,
  number,
  field,
  open,
  onClose,
  last,
  onNext,
  onEdit,
  dispatch,
}: KeypadProps) {
  const isAngle = field === 'angle';
  const edit = (action: CenteringAction) => {
    dispatch(action);
    onEdit();
  };
  const setText = (text: string) =>
    edit({ type: isAngle ? 'typeAngle' : 'setReading', id: point.id, text });
  // The first key replaces a finished angle; appending to 120 would never be wanted.
  const typed = isAngle ? (point.angleDraft ?? '') : point.reading;

  return (
    <ConsoleKeypad
      title={`Bod ${number} · ${isAngle ? 'uhol' : 'odchýlka'}`}
      open={open}
      onClose={onClose}
      signDisabled={isAngle}
      stepDisabled={!isAngle}
      onKey={(key) => setText(appendKey(typed, key))}
      onSign={() => edit({ type: 'toggleSign', id: point.id })}
      onErase={() =>
        setText(eraseKey(isAngle ? (point.angleDraft ?? String(point.angleDeg)) : typed))
      }
      onStep={(step) =>
        edit({ type: 'dragAngle', id: point.id, angleDeg: normalizeAngle(point.angleDeg + step) })
      }
      nextLabel={last ? 'Hotovo' : 'Ďalší bod'}
      onNext={onNext}
    />
  );
}
