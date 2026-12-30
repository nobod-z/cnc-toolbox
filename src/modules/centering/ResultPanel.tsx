import { isUnfinished, parseNumber } from './input';
import { formatMm, type CenteringMode, type CenteringResult } from './math';
import { Segmented } from './Segmented';
import { findDuplicateAngles, type CenteringState, type PointInput } from './state';
import { StatusMessage, type Tone } from './StatusMessage';

/** From this deviation the fit is flagged as a measuring error or an oval part. */
export const RESIDUAL_LIMIT_UM = 20;

const MODES: readonly { value: CenteringMode; label: string }[] = [
  { value: 'hole', label: 'Diera' },
  { value: 'boss', label: 'Čap' },
];

interface Message {
  tone: Tone;
  text: string;
}

function numbersOf(points: readonly PointInput[], matches: (point: PointInput) => boolean): string {
  return points.flatMap((point, i) => (matches(point) ? [i + 1] : [])).join(', ');
}

function inputMessages(points: readonly PointInput[], pointIds: readonly string[]): Message[] {
  if (pointIds.length === 0) {
    return [{ tone: 'danger', text: 'Hodnoty sú príliš veľké na výpočet.' }];
  }
  const missing = numbersOf(points, (point) => isUnfinished(point.reading));
  const invalid = numbersOf(
    points,
    (point) => !isUnfinished(point.reading) && parseNumber(point.reading) === null,
  );
  const badAngle = numbersOf(
    points,
    (point) => point.angleDraft !== null && parseNumber(point.angleDraft) === null,
  );
  const messages: Message[] = [];
  if (invalid) messages.push({ tone: 'danger', text: `Neplatná odchýlka, bod: ${invalid}.` });
  if (badAngle) messages.push({ tone: 'info', text: `Zadajte uhol, bod: ${badAngle}.` });
  if (missing) messages.push({ tone: 'info', text: `Zadajte odchýlku, bod: ${missing}.` });
  return messages;
}

function describe({ points }: CenteringState, result: CenteringResult): Message[] {
  const singular = !result.ok && result.error.code === 'SINGULAR_GEOMETRY';
  const duplicates = findDuplicateAngles(points.map((point) => point.angleDeg));
  const messages: Message[] = [];

  if (!result.ok) {
    if (result.error.code === 'NON_FINITE_INPUT') {
      messages.push(...inputMessages(points, result.error.pointIds));
    } else if (result.error.code === 'TOO_FEW_POINTS') {
      messages.push({ tone: 'info', text: 'Zadajte aspoň 3 body.' });
    } else if (duplicates.length === 0) {
      messages.push({
        tone: 'danger',
        text: 'Body sú príliš blízko pri sebe, stred sa nedá určiť. Rozložte ich po obvode.',
      });
    }
  }

  for (const [a, b] of duplicates) {
    messages.push({
      tone: singular ? 'danger' : 'warning',
      text: `Body ${a + 1} a ${b + 1} majú rovnaký uhol (rozdiel pod 0,5°).${
        singular ? ' Stred sa nedá určiť, jeden z nich posuňte.' : ''
      }`,
    });
  }

  if (result.ok && result.narrowArcWarning) {
    messages.push({
      tone: 'warning',
      text: 'Body sú nevhodne rozložené, výsledok môže byť nepresný.',
    });
  }
  return messages;
}

interface ResultPanelProps {
  state: CenteringState;
  result: CenteringResult;
  onModeChange: (mode: CenteringMode) => void;
}

export function ResultPanel({ state, result, onModeChange }: ResultPanelProps) {
  const messages = describe(state, result);
  // Rounded as displayed, so the flag always agrees with the printed value.
  const residual =
    result.ok && result.maxResidualUm !== null ? Math.round(result.maxResidualUm * 10) / 10 : null;
  const noticeable = residual !== null && residual >= RESIDUAL_LIMIT_UM;

  return (
    <section className="ctr-panel ctr-result" aria-labelledby="ctr-result-title">
      <h2 id="ctr-result-title">Posun vretena</h2>
      <div className="ctr-result-main">
        <dl className="ctr-readout">
          <div>
            <dt>X</dt>
            <dd>
              {result.ok ? formatMm(result.shiftXMm) : '—'} <span>mm</span>
            </dd>
          </div>
          <div>
            <dt>Y</dt>
            <dd>
              {result.ok ? formatMm(result.shiftYMm) : '—'} <span>mm</span>
            </dd>
          </div>
        </dl>
        <Segmented label="Meraný prvok" options={MODES} value={state.mode} onChange={onModeChange} />
      </div>

      {residual !== null && (
        <p className="ctr-residual" data-noticeable={noticeable || undefined}>
          Ovalita / max. chyba <strong>{residual.toFixed(1)} µm</strong>
        </p>
      )}

      <div className="ctr-messages" role="status">
        {noticeable && (
          <StatusMessage tone="warning">
            Body nesedia na kružnicu. Skontrolujte merania a ovalitu dielu.
          </StatusMessage>
        )}
        {messages.map((message) => (
          <StatusMessage key={message.text} tone={message.tone}>
            {message.text}
          </StatusMessage>
        ))}
      </div>
    </section>
  );
}
