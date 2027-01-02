const STATUS_LABELS = { ok: 'Vypočítané', check: 'Overiť', none: 'Bez výsledku' };

export type ResultStatus = keyof typeof STATUS_LABELS;

export function StatusLabel({ status }: { status: ResultStatus }) {
  return (
    <span className="ctr-state" data-state={status}>
      {STATUS_LABELS[status]}
    </span>
  );
}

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

/** Formatted coordinates; null while there is no result. */
interface ReadoutProps {
  x: string | null;
  y: string | null;
}

/** Seven characters and more need a smaller size to stay on one line. */
function Coordinate({ text }: { text: string | null }) {
  return (
    <span className="ctr-value" data-long={(text && text.length > 6) || undefined}>
      {text ?? <NoValue />}
    </span>
  );
}

export function Readout({ x, y }: ReadoutProps) {
  return (
    <dl className="ctr-readout">
      <div>
        <dt>X</dt>
        <dd>
          <Coordinate text={x} />
          <span className="ctr-unit">mm</span>
        </dd>
      </div>
      <div>
        <dt>Y</dt>
        <dd>
          <Coordinate text={y} />
          <span className="ctr-unit">mm</span>
        </dd>
      </div>
    </dl>
  );
}

/** Both coordinates in one line, for when the full result is scrolled away. */
export function CompactReadout({ x, y }: ReadoutProps) {
  return (
    <div className="ctr-compact" aria-hidden="true">
      <span>
        X <Coordinate text={x} />
      </span>
      <span>
        Y <Coordinate text={y} />
      </span>
      <span className="ctr-unit">mm</span>
    </div>
  );
}
