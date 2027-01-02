import type { CSSProperties, MouseEvent } from 'react';
import { nearestMarker, placeMarkers, RING } from './holes';
import type { PcdHole } from './math';

interface DialProps {
  /** Empty while there is no valid result. */
  holes: readonly PcdHole[];
  selected: number;
  /** Indices of the drilled holes. */
  done: readonly number[];
  onSelect: (index: number) => void;
}

/**
 * Bolt circle seen from above, drawn around its own center, not around machine zero.
 * The table is the keyboard alternative to tapping a hole.
 */
export function Dial({ holes, selected, done, onSelect }: DialProps) {
  const markers = placeMarkers(holes.map((hole) => hole.angleDeg));

  // A click, not a pointer press: swiping across the dial must scroll the page.
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    const matrix = event.currentTarget.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const index = nearestMarker(markers, point.x, -point.y);
    if (index !== null) onSelect(index);
  };

  // SVG has no z-index: the selected hole is drawn last, so neighbors never cover it.
  const drawOrder = markers
    .map((marker, index) => ({ marker, index }))
    .sort((a, b) => Number(a.index === selected) - Number(b.index === selected));

  return (
    <svg
      className="ctr-dial"
      viewBox="-180 -180 360 332"
      role="img"
      aria-label={
        holes.length > 0
          ? `Pohľad zhora, počet dier: ${holes.length}, vybraná diera ${selected + 1}, hotové diery: ${done.length}`
          : 'Pohľad zhora, bez dier'
      }
      onClick={onClick}
    >
      <circle className="ctr-dial-face" r={RING} />
      {/* Machine +Y points up while SVG y points down: y is negated in this file only. */}
      <path className="ctr-dial-line" d="M-146 0H146M0 146V-146" />
      <path className="ctr-reticle" d="M-14 0H14M0 -14V14" />
      <circle className="ctr-reticle" r="7" />

      <text x="162" y="-8">
        +X
      </text>
      <text className="ctr-dial-note" x="162" y="16">
        C0°
      </text>
      <text x="0" y="-160">
        +Y
      </text>
      {/* From 18 to 40 degrees at radius 156. */}
      <path className="ctr-dial-ccw" d="M148.4 -48.2A156 156 0 0 0 119.5 -100.3" />
      <path
        className="ctr-dial-ccw-head"
        d="M0 -5L2.5 1.5H-2.5z"
        transform="translate(119.5 -100.3) rotate(-40)"
      />
      <text className="ctr-dial-note" x="112" y="-128">
        CCW
      </text>

      {drawOrder.map(({ marker, index }) => {
        const active = index === selected;
        const isDone = done.includes(index);
        const numbered = active || marker.numbered;
        return (
          <g
            key={index}
            className="pcd-hole"
            data-active={active || undefined}
            data-done={isDone || undefined}
            data-numbered={numbered || undefined}
            transform={`translate(${marker.x} ${-marker.y})`}
          >
            {active && <circle className="pcd-hole-ring" r="17" />}
            <circle className="pcd-hole-mark" r={active ? 13 : marker.radius} />
            {numbered && <text>{index + 1}</text>}
            {/* Crowded dots have no room for a check; there the filled dot says it. */}
            {isDone && numbered && (
              <g
                className="pcd-hole-check"
                // Direction to the center; the distance depends on the dial size (pcd.css).
                style={{ '--dx': -marker.x / RING, '--dy': marker.y / RING } as CSSProperties}
              >
                <circle r="7" />
                <path d="M-4.5 0.5L-1.5 3.5L4.5 -3.5" />
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
