import { useEffect, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { createHoldTimer } from './hold';

const HOLD_MS = 2000;
const HINT_MS = 3000;

interface HoldButtonProps {
  label: string;
  hint: string;
  doneMessage: string;
  disabled: boolean;
  onConfirm: () => void;
}

/** Destructive action that runs only after an uninterrupted 2 s hold. */
export function HoldButton({ label, hint, doneMessage, disabled, onConfirm }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const [message, setMessage] = useState('');
  const [holdTimer] = useState(() => createHoldTimer(HOLD_MS));
  const [messageTimer] = useState(() => createHoldTimer(HINT_MS));

  const show = (text: string) => {
    setMessage(text);
    messageTimer.cancel();
    messageTimer.start(() => setMessage(''));
  };

  const start = () => {
    if (disabled) return;
    messageTimer.cancel();
    setMessage('');
    setHolding(true);
    holdTimer.start(() => {
      setHolding(false);
      show(doneMessage);
      onConfirm();
    });
  };

  const cancel = () => {
    if (!holdTimer.cancel()) return;
    setHolding(false);
    show(hint);
  };

  useEffect(() => {
    // Covers a pointer hold without focus, where the button itself gets no blur.
    const stop = () => {
      if (holdTimer.cancel()) setHolding(false);
    };
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('blur', stop);
      holdTimer.cancel();
      messageTimer.cancel();
    };
  }, [holdTimer, messageTimer]);

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    // Touch implicitly captures the pointer on the element that was hit, which may
    // be a child of the button. That would suppress pointerleave when sliding off.
    const hit = event.target as Element;
    if (hit.hasPointerCapture(event.pointerId)) hit.releasePointerCapture(event.pointerId);
    start();
  };

  const isHoldKey = (event: KeyboardEvent) => event.key === 'Enter' || event.key === ' ';

  return (
    <div className="ctr-hold">
      {/* aria-disabled keeps keyboard focus in place after the state is cleared. */}
      <button
        type="button"
        className="ctr-button ctr-hold-button"
        data-holding={holding || undefined}
        aria-disabled={disabled}
        aria-description={hint}
        onPointerDown={onPointerDown}
        onPointerUp={cancel}
        onPointerLeave={cancel}
        onPointerCancel={cancel}
        onContextMenu={(event) => event.preventDefault()}
        onKeyDown={(event) => {
          if (!isHoldKey(event)) return;
          event.preventDefault();
          if (!event.repeat) start();
        }}
        onKeyUp={(event) => {
          if (isHoldKey(event)) cancel();
        }}
        onBlur={cancel}
      >
        <span className="ctr-hold-fill" aria-hidden="true" />
        <span className="ctr-hold-label">{label}</span>
      </button>
      <span className="ctr-hold-hint" role="status">
        {message}
      </span>
    </div>
  );
}
