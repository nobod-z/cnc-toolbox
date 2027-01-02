import { useEffect, useRef, type CSSProperties, type MouseEvent, type PointerEvent } from 'react';
import { draggedText, dragTargetOf, pickHandle, turnBetween, type DragTarget } from './drag';
import { nearestMarker, placeMarkers, RING } from './holes';
import type { PcdHole } from './math';
import type { PcdState } from './state';
import { parseNumber } from '../../shared/console/input';

/** Pointer travel in CSS pixels before a press counts as a drag. */
const DRAG_THRESHOLD_PX = 4;
/** Closer to the center than this the direction jumps wildly. */
const DEAD_RADIUS_PX = 12;

/** Direction of a screen offset, CCW from +X; screen y points down. */
const directionDeg = (dx: number, dy: number) => (Math.atan2(-dy, dx) * 180) / Math.PI;

/** Pointer position in dial units with +Y up, or null while the SVG is not rendered. */
function toDial(svg: SVGSVGElement, clientX: number, clientY: number) {
  const matrix = svg.getScreenCTM();
  if (!matrix) return null;
  const point = new DOMPoint(clientX, clientY).matrixTransform(matrix.inverse());
  return { x: point.x, y: -point.y };
}

/** The bolt circle from one hole counterclockwise to another, thick. */
function Arc({ from, spanDeg }: { from: { x: number; y: number }; spanDeg: number }) {
  // A path with equal ends draws nothing.
  if (spanDeg >= 360) return <circle className="pcd-arc" r={RING} />;
  const end = Math.atan2(from.y, from.x) + (spanDeg * Math.PI) / 180;
  const large = spanDeg > 180 ? 1 : 0;
  return (
    <path
      className="pcd-arc"
      d={`M${from.x} ${-from.y}A${RING} ${RING} 0 ${large} 0 ${RING * Math.cos(end)} ${-RING * Math.sin(end)}`}
    />
  );
}

interface DialProps {
  /** Source of the mode and of the angles a drag starts from. */
  state: PcdState;
  /** Empty while there is no valid result. */
  holes: readonly PcdHole[];
  selected: number;
  /** Indices of the drilled holes. */
  done: readonly number[];
  onSelect: (index: number) => void;
  /** Called with the new text while a hole is dragged. */
  onDrag: (index: number, field: DragTarget, text: string) => void;
}

/**
 * Bolt circle seen from above, drawn around its own center, not around machine zero.
 * Holes can be tapped, and some dragged. The table and the angle inputs are the
 * keyboard alternatives.
 */
export function Dial({ state, holes, selected, done, onSelect, onDrag }: DialProps) {
  const markers = placeMarkers(holes.map((hole) => hole.angleDeg));

  const drag = useRef<{
    pointerId: number;
    index: number;
    target: DragTarget;
    pressed: PcdState;
    startX: number;
    startY: number;
    /** Dial center at the press: a message may move the layout during the drag. */
    centerX: number;
    centerY: number;
    lastDeg: number;
    turnDeg: number;
    moving: boolean;
  } | null>(null);
  /** The click that ends a mouse drag must not select the hole under the release. */
  const dragged = useRef(false);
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

  const selectAt = (svg: SVGSVGElement, clientX: number, clientY: number) => {
    const position = toDial(svg, clientX, clientY);
    const index = position && nearestMarker(markers, position.x, position.y);
    if (index !== null) onSelect(index);
  };

  // A click, not a pointer press: swiping across the dial must scroll the page.
  const onClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!dragged.current) selectAt(event.currentTarget, event.clientX, event.clientY);
    dragged.current = false;
  };

  const onPointerDown = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current) return;
    dragged.current = false;
    if (event.button !== 0) return;
    const svg = event.currentTarget;
    const position = toDial(svg, event.clientX, event.clientY);
    const matrix = svg.getScreenCTM();
    if (!position || !matrix) return;
    const index = pickHandle(markers, position.x, position.y, state.mode, selected);
    if (index === null) return;
    // The dial is drawn around (0, 0).
    const center = new DOMPoint(0, 0).matrixTransform(matrix);
    svg.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      index,
      target: dragTargetOf(state.mode, index, markers.length, selected)!,
      pressed: state,
      startX: event.clientX,
      startY: event.clientY,
      centerX: center.x,
      centerY: center.y,
      lastDeg: directionDeg(event.clientX - center.x, event.clientY - center.y),
      turnDeg: 0,
      moving: false,
    };
  };

  const onPointerMove = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    if (!current.moving) {
      const travel = Math.hypot(event.clientX - current.startX, event.clientY - current.startY);
      if (travel < DRAG_THRESHOLD_PX) return;
      current.moving = true;
      dragged.current = true;
    }
    const dx = event.clientX - current.centerX;
    const dy = event.clientY - current.centerY;
    if (Math.hypot(dx, dy) < DEAD_RADIUS_PX) return;
    const deg = directionDeg(dx, dy);
    current.turnDeg += turnBetween(current.lastDeg, deg);
    current.lastDeg = deg;
    const text = draggedText(current.target, current.pressed, current.turnDeg);
    onDrag(current.index, current.target, text);
  };

  const endDrag = (event: PointerEvent<SVGSVGElement>) => {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  };

  const onPointerUp = (event: PointerEvent<SVGSVGElement>) => {
    const current = drag.current;
    if (!current || current.pointerId !== event.pointerId) return;
    drag.current = null;
    // A cancelled touch sends no click, so a tap on a handle selects here.
    if (!current.moving) {
      selectAt(event.currentTarget, event.clientX, event.clientY);
      // A mouse still sends its click.
      dragged.current = true;
    }
  };

  const arc = state.mode === 'arc' && holes.length > 0;

  // SVG has no z-index: the selected hole is drawn last, so neighbors never cover it.
  const drawOrder = markers
    .map((marker, index) => ({ marker, index }))
    .sort((a, b) => Number(a.index === selected) - Number(b.index === selected));

  return (
    <svg
      ref={svgRef}
      className="ctr-dial"
      viewBox="-180 -180 360 332"
      role="img"
      aria-label={
        holes.length > 0
          ? `Pohľad zhora, počet dier: ${holes.length}, vybraná diera ${selected + 1}, hotové diery: ${done.length}`
          : 'Pohľad zhora, bez dier'
      }
      onClick={onClick}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={endDrag}
      onLostPointerCapture={endDrag}
    >
      <circle
        className={arc ? 'ctr-dial-face pcd-dial-rest' : 'ctr-dial-face'}
        r={RING}
      />
      {arc && <Arc from={markers[0]!} spanDeg={parseNumber(state.spanDeg)!} />}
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
            data-movable={
              dragTargetOf(state.mode, index, markers.length, selected) ? true : undefined
            }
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
