import { useEffect, useRef, type PointerEvent } from 'react';
import { snapAngle } from './input';
import type { CenteringSuccess } from './math';
import { describeShift, type Shift } from './shift';
import type { PointInput, Snap } from './state';

/* All sizes are in viewBox units; the dial is drawn around (0, 0). */
/** Half width; also the space above the center, which holds the +Y label. */
const VIEW = 180;
/** Less space below: no label there, only room for a handle and its hit area. */
const VIEW_BELOW = 152;
const RADIUS = 120;
/** At 320px screens one unit is about 0.73px, so this still gives a 44px target. */
const HIT_RADIUS = 31;
/** Pointer travel in CSS pixels before a press counts as a drag. */
const DRAG_THRESHOLD_PX = 4;
const ARROW_MIN = 46;
const ARROW_MAX = 88;
const ARROW_UNITS_PER_MM = 1000;

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

/** Machine +Y points up while SVG y points down, so y is negated here only. */
function polar(angleDeg: number, radius: number): { x: number; y: number } {
  const t = (angleDeg * Math.PI) / 180;
  return { x: radius * Math.cos(t), y: -radius * Math.sin(t) };
}

/** Pointer position in dial units with +Y up, or null while the SVG is not rendered. */
function toDial(svg: SVGSVGElement, clientX: number, clientY: number) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: -point.y };
}

function ShiftVector({ result, shift }: { result: CenteringSuccess; shift: Shift | null }) {
  if (!shift) return <circle className="ctr-shift-zero" r="7" />;
  const length = Math.min(
    ARROW_MAX,
    Math.max(ARROW_MIN, result.shiftRadiusMm * ARROW_UNITS_PER_MM),
  );
  return (
    <g className="ctr-shift" transform={`rotate(${-result.shiftAngleDeg})`}>
      <path className="ctr-shift-line" d={`M0 0H${length - 16}`} />
      <path className="ctr-shift-head" d={`M${length} 0l-20 -10v20z`} />
    </g>
  );
}

/** Magnitude next to the center, opposite the arrow, so the two never overlap. */
function ShiftLabel({ angleDeg, magnitude }: { angleDeg: number; magnitude: string }) {
  const text = `${magnitude} mm`;
  const width = text.length * 9 + 12;
  const t = (angleDeg * Math.PI) / 180;
  const distance = 16 + Math.abs(Math.cos(t)) * (width / 2) + Math.abs(Math.sin(t)) * 13;
  const { x, y } = polar(angleDeg + 180, distance);
  return (
    <g className="ctr-shift-label" transform={`translate(${x} ${y})`}>
      <rect x={-width / 2} y="-13" width={width} height="26" rx="2" />
      <text className="ctr-shift-value">{text}</text>
    </g>
  );
}

interface DialProps {
  points: readonly PointInput[];
  activeId: string | null;
  snap: Snap;
  /** null while there is no valid result; no vector is drawn then. */
  result: CenteringSuccess | null;
  onSelect: (id: string) => void;
  onDrag: (id: string, angleDeg: number) => void;
}

/** Table seen from above. The angle inputs are the keyboard alternative to dragging. */
export function Dial({ points, activeId, snap, result, onSelect, onDrag }: DialProps) {
  const drag = useRef<{
    pointerId: number;
    id: string;
    startX: number;
    startY: number;
    moving: boolean;
  } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  // The page scrolls from anywhere on the dial except a handle. CSS touch-action
  // cannot express that for SVG children, so the touch is cancelled here, after
  // pointerdown has found a handle. React's own touch listeners are passive.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const holdPage = (event: TouchEvent) => {
      if (drag.current && event.cancelable) event.preventDefault();
    };
    const options = { passive: false };
    svg.addEventListener('touchstart', holdPage, options);
    svg.addEventListener('touchmove', holdPage, options);
    return () => {
      svg.removeEventListener('touchstart', holdPage);
      svg.removeEventListener('touchmove', holdPage);
    };
  }, []);

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current || event.button !== 0) return;
    const position = toDial(event.currentTarget, event.clientX, event.clientY);
    if (!position) return;

    // Nearest handle wins, so overlapping handles stay usable.
    let nearest: { id: string; distance: number } | null = null;
    for (const point of points) {
      const handle = polar(point.angleDeg, RADIUS);
      const distance = Math.hypot(position.x - handle.x, position.y + handle.y);
      if (distance <= HIT_RADIUS && (!nearest || distance < nearest.distance)) {
        nearest = { id: point.id, distance };
      }
    }
    if (!nearest) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      id: nearest.id,
      startX: event.clientX,
      startY: event.clientY,
      moving: false,
    };
    onSelect(nearest.id);
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moving) {
      const travel = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
      if (travel < DRAG_THRESHOLD_PX) return;
      current.moving = true;
    }
    const position = toDial(event.currentTarget, event.clientX, event.clientY);
    // At the very center the direction has no meaning.
    if (!position || Math.hypot(position.x, position.y) < 1) return;
    const angleDeg = (Math.atan2(position.y, position.x) * 180) / Math.PI;
    onDrag(current.id, snapAngle(angleDeg, snap));
  };

  const endDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  // SVG has no z-index: the active handle is drawn last, so close neighbors never cover it.
  const drawOrder = points
    .map((point, i) => ({ point, number: i + 1 }))
    .sort((a, b) => Number(a.point.id === activeId) - Number(b.point.id === activeId));

  const shift = result && describeShift(result);
  const summary = [
    ...points.map((point, i) => `bod ${i + 1}: ${point.angleDeg}°`),
    ...(shift ? [`posun vretena ${shift.magnitude} mm, smer ${shift.angle}°`] : []),
  ].join(', ');
  const arcStart = polar(18, 156);
  const arcEnd = polar(40, 156);

  return (
    <svg
      ref={svgRef}
      className="ctr-dial"
      viewBox={`${-VIEW} ${-VIEW} ${2 * VIEW} ${VIEW + VIEW_BELOW}`}
      role="img"
      aria-label={`Pohľad zhora na stôl, ${summary}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <circle className="ctr-dial-face" r={RADIUS} />
      {TICKS.map((angle) => {
        const major = angle % 30 === 0;
        const inner = polar(angle, RADIUS - (major ? 13 : 6));
        const outer = polar(angle, RADIUS);
        return (
          <line
            key={angle}
            className={major ? 'ctr-tick ctr-tick-major' : 'ctr-tick'}
            x1={inner.x}
            y1={inner.y}
            x2={outer.x}
            y2={outer.y}
          />
        );
      })}
      <path className="ctr-dial-line" d="M-146 0H146M0 146V-146" />
      <path className="ctr-reticle" d="M-22 0H-6M6 0H22M0 -22V-6M0 6V22" />
      <circle className="ctr-reticle" r="12" />

      <text className="ctr-dial-axis" x="162" y="-8">
        +X
      </text>
      <text className="ctr-dial-note" x="162" y="16">
        C0°
      </text>
      <text className="ctr-dial-axis" x="0" y="-160">
        +Y
      </text>
      <path
        className="ctr-dial-ccw"
        d={`M${arcStart.x} ${arcStart.y}A156 156 0 0 0 ${arcEnd.x} ${arcEnd.y}`}
      />
      <path
        className="ctr-dial-ccw-head"
        d="M0 -11L6 3H-6z"
        transform={`translate(${arcEnd.x} ${arcEnd.y}) rotate(-40)`}
      />
      <text className="ctr-dial-note" x="112" y="-128">
        CCW
      </text>

      {result && <ShiftVector result={result} shift={shift} />}

      {drawOrder.map(({ point, number }) => {
        const { x, y } = polar(point.angleDeg, RADIUS);
        const active = point.id === activeId;
        return (
          <g
            key={point.id}
            className="ctr-handle"
            data-active={active || undefined}
            transform={`translate(${x} ${y})`}
          >
            <circle className="ctr-handle-hit" r={HIT_RADIUS} />
            {active && <circle className="ctr-handle-ring" r="24" />}
            <circle className="ctr-handle-mark" r={active ? 19 : 15} />
            <text>{number}</text>
          </g>
        );
      })}
      {result && shift && <ShiftLabel angleDeg={result.shiftAngleDeg} magnitude={shift.magnitude} />}
    </svg>
  );
}
