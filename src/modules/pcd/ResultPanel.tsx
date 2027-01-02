import { displayMm } from '../../shared/console/format';
import { NoValue, Readout, StatusLabel } from '../../shared/console/Readout';
import { StatusMessage } from '../../shared/console/StatusMessage';
import { formatAngle } from './angle';
import type { PcdHole } from './math';
import type { Message } from './state';

/** The hole's coordinates as printed; null without a result. */
export const axesOf = (hole: PcdHole | null) => ({
  x: hole && displayMm(hole.xMm),
  y: hole && displayMm(hole.yMm),
});

interface ResultPanelProps {
  /** The selected hole, or null while there is no valid result. */
  hole: PcdHole | null;
  messages: readonly Message[];
}

export function ResultPanel({ hole, messages }: ResultPanelProps) {
  const doubtful = messages.some((message) => message.tone === 'warning');
  return (
    <section className="ctr-result" aria-labelledby="pcd-result-title">
      <div className="ctr-result-head">
        <h2 id="pcd-result-title">{hole ? `Poloha diery ${hole.number}` : 'Poloha diery'}</h2>
        <StatusLabel status={!hole ? 'none' : doubtful ? 'check' : 'ok'} />
      </div>
      <Readout {...axesOf(hole)} />
      <div className="ctr-details">
        <dl className="ctr-meta">
          <div>
            <dt>Uhol</dt>
            <dd>{hole ? `${formatAngle(hole.angleDeg)}°` : <NoValue />}</dd>
          </div>
        </dl>
        <div className="ctr-messages" role="status">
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
