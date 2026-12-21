// What hangs on the wall, drawn in the room (package P13b, spec DE9): posters, webs and stickers on the wall behind
// what stands there, stickers on things above them. Each is a button: press it to choose it, drag it (or use the
// arrows, Shift for one unit) to move it, Delete to put it away.
import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { Drawn, Point } from '../drawnHangings';
import { isSticker, specOf } from '../hangings';
import { HangArt } from './HangArt';
import './decor.css';

export interface HangingMoves {
  onChoose: (id: string) => void;
  onDrag: (move: { id: string; from: Point; to: Point }) => void;
  onStep: (move: { id: string; dx: number; dy: number }) => void;
  onPutAway: (id: string) => void;
  chosen: string | null;
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** How far the pointer has to go before a press is a drag. */
const DRAG_AFTER = 4;

/** A press that moves is a drag; one that does not chooses it. */
function usePointer(placed: Drawn, scale: () => number, moves: HangingMoves) {
  const [drag, setDrag] = useState<{ x: number; y: number; start: Point; moved: boolean } | null>(null);
  const id = placed.h.id;
  const down = (e: PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    setDrag({ x: 0, y: 0, start: { x: e.clientX, y: e.clientY }, moved: false });
  };
  const move = (e: PointerEvent) => {
    if (!drag) return;
    const [x, y] = [e.clientX - drag.start.x, e.clientY - drag.start.y];
    setDrag({ ...drag, x: x / scale(), y: y / scale(), moved: drag.moved || Math.abs(x) + Math.abs(y) > DRAG_AFTER });
  };
  const up = () => {
    if (drag?.moved) moves.onDrag({ id, from: placed.grip, to: { x: placed.grip.x + drag.x, y: placed.grip.y + drag.y } });
    else if (drag) moves.onChoose(id);
    setDrag(null);
  };
  const handlers = { onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: () => setDrag(null) };
  return { drag, handlers };
}

/** The arrows move it (Shift: one unit), Delete puts it away. */
const keysFor = (id: string, moves: HangingMoves) => (e: KeyboardEvent) => {
  const arrow = ARROWS[e.key];
  if (arrow) {
    const by = e.shiftKey ? 1 : 6;
    moves.onStep({ id, dx: arrow[0] * by, dy: arrow[1] * by });
  } else if (e.key === 'Delete' || e.key === 'Backspace') moves.onPutAway(id);
  else return;
  e.preventDefault();
  e.stopPropagation();
};

function One({ placed, viewTop, scale, moves }: { placed: Drawn; viewTop: number; scale: () => number; moves: HangingMoves }) {
  const { h } = placed;
  const { drag, handlers } = usePointer(placed, scale, moves);
  const name = specOf(h).name;
  return (
    <button
      type="button"
      data-hang={h.id}
      className={`hanging${isSticker(h) ? ' hanging--sticker' : ''}${moves.chosen === h.id ? ' hanging--chosen' : ''}`}
      aria-label={`${name}. Drag it, or press to change it`}
      aria-pressed={moves.chosen === h.id}
      title={name}
      style={{
        left: placed.left + (drag?.x ?? 0),
        top: placed.top - viewTop + (drag?.y ?? 0),
        width: placed.w,
        height: placed.height,
        transform: placed.angle ? `rotate(${placed.angle}deg)` : undefined,
        zIndex: drag?.moved ? 9 : undefined,
      }}
      {...handlers}
      // Enter and Space (a press with no pointer) choose it; a click after a pointer press was handled above.
      onClick={(e) => e.detail === 0 && moves.onChoose(h.id)}
      onKeyDown={keysFor(h.id, moves)}
    >
      <HangArt kind={h.kind} flipped={h.flipped} />
    </button>
  );
}

/** The hangings on the wall (`stuck` false) or those lying on something (`stuck` true). */
export function Hangings({ drawn, stuck, viewTop, scale, moves }: { drawn: readonly Drawn[]; stuck: boolean; viewTop: number; scale: () => number; moves: HangingMoves }) {
  return drawn.filter((p) => !!p.h.on === stuck).map((p) => <One key={p.h.id} placed={p} viewTop={viewTop} scale={scale} moves={moves} />);
}
