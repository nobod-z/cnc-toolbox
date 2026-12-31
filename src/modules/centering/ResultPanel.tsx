import { assessFit } from './fit';
import { isUnfinished, parseNumber } from './input';
import { formatMm, type CenteringResult } from './math';
import { describeShift } from './shift';
import { findDuplicateAngles, type CenteringState, type PointInput } from './state';
import { StatusMessage, type Tone } from './StatusMessage';

/** A real minus is as wide as the plus, so the sign cannot be overlooked. */
const displayMm = (value: number) => formatMm(value).replace('-', '−');

/** Dots and dashes instead of one bar, which would read as a minus sign. */
export function NoValue() {
  return (
    <>
      <span className="ctr-none" aria-hidden="true">
        –.–––
      </span>
      <span className="ctr-hidden">bez hodnoty</span>
    </>
  );
}

/** Seven characters and more need a smaller size to stay on one line. */
function Coordinate({ value }: { value: number | null }) {
  const text = value === null ? null : displayMm(value);
  return (
    <span className="ctr-value" data-long={(text && text.length > 6) || undefined}>
      {text ?? <NoValue />}
    </span>
  );
}

/** Both coordinates in one line, for when the full result is scrolled away. */
export function CompactResult({ result }: { result: CenteringResult }) {
  return (
    <div className="ctr-compact" aria-hidden="true">
      <span>
        X <Coordinate value={result.ok ? result.shiftXMm : null} />
      </span>
      <span>
        Y <Coordinate value={result.ok ? result.shiftYMm : null} />
      </span>
      <span className="ctr-unit">mm</span>
    </div>
  );
}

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
}

export function ResultPanel({ state, result }: ResultPanelProps) {
  const messages = describe(state, result);
  const fit = result.ok ? assessFit(result) : null;
  const noticeable = fit?.noticeable ?? false;
  const worst = state.points.findIndex((point) => point.id === fit?.worstId) + 1;
  const shift = result.ok ? describeShift(result) : null;
  const doubtful = noticeable || messages.some((message) => message.tone === 'warning');
  const status = !result.ok
    ? { key: 'none', label: 'Bez výsledku' }
    : doubtful
      ? { key: 'check', label: 'Overiť' }
      : { key: 'ok', label: 'Vypočítané' };

  return (
    <section className="ctr-result" aria-labelledby="ctr-result-title">
      <div className="ctr-result-head">
        <h2 id="ctr-result-title">Posun vretena</h2>
        <span className="ctr-state" data-state={status.key}>
          {status.label}
        </span>
      </div>

      <dl className="ctr-readout">
        <div>
          <dt>X</dt>
          <dd>
            <Coordinate value={result.ok ? result.shiftXMm : null} />
            <span className="ctr-unit">mm</span>
          </dd>
        </div>
        <div>
          <dt>Y</dt>
          <dd>
            <Coordinate value={result.ok ? result.shiftYMm : null} />
            <span className="ctr-unit">mm</span>
          </dd>
        </div>
      </dl>

      <div className="ctr-details">
        <dl className="ctr-meta">
          <div>
            <dt>Veľkosť</dt>
            <dd>{result.ok ? `${shift?.magnitude ?? '0.000'} mm` : <NoValue />}</dd>
          </div>
          <div>
            <dt>Smer</dt>
            <dd>{shift ? `${shift.angle}°` : <NoValue />}</dd>
          </div>
          {fit && (
            <div data-noticeable={noticeable || undefined}>
              <dt>Chyba preloženia</dt>
              <dd>{fit.maxUm.toFixed(1)} µm</dd>
            </div>
          )}
        </dl>

        <div className="ctr-messages" role="status">
          {noticeable && (
            <StatusMessage tone="warning">
              {worst > 0
                ? `Skontrolujte bod ${worst}. Body nesedia na kružnicu.`
                : 'Body nesedia na kružnicu. Skontrolujte merania a ovalitu dielu.'}
            </StatusMessage>
          )}
          {messages.map((message) => (
            <StatusMessage key={message.text} tone={message.tone}>
              {message.text}
            </StatusMessage>
          ))}
        </div>
      </div>
    </section>
  );
}
