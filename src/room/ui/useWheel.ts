// The Choir's wheel turning on screen (package P11a, spec CH5 and CH6): where it stands now and where it is going,
// with a smooth turn between (none when the owner asks the system for less motion). Scrolling, dragging and the
// arrow keys all set where it is going; when the scrolling or dragging stops it settles with two CDs in front.
import { useCallback, useEffect, useRef, useState, type PointerEvent, type WheelEvent } from 'react';
import { settled, spun, stepped, turnedTo } from '../wheelTurn';

/** Pixels of dragging for one CD. */
const PER_CD = 130;
/** How long after the last scroll the wheel settles, in milliseconds. */
const SETTLE = 180;

export const lessMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Where the wheel stands (`at`, drawn) and where it is going (`goal`), and `go` to send it somewhere. */
function useTurning() {
  const [at, setAt] = useState(0.5);
  const [goal, setGoal] = useState(0.5);
  const now = useRef(0.5);
  const to = useRef(0.5);
  const frame = useRef(0);
  const go = useCallback((where: number) => {
    to.current = where;
    setGoal(where);
    if (lessMotion() || typeof requestAnimationFrame === 'undefined') {
      now.current = where;
      setAt(where);
      return;
    }
    if (frame.current) return;
    const tick = () => {
      frame.current = 0;
      const next = now.current + (to.current - now.current) * 0.16;
      now.current = Math.abs(to.current - next) < 0.002 ? to.current : next;
      setAt(now.current);
      if (now.current !== to.current) frame.current = requestAnimationFrame(tick);
    };
    frame.current = requestAnimationFrame(tick);
  }, []);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  const going = useCallback(() => to.current, []);
  return { at, goal, go, going };
}

interface Drag {
  id: number;
  x: number;
  from: number;
  moved: boolean;
}

/** Dragging sideways turns the wheel; the click that ends a drag opens nothing. */
function useDragTurn({ go, going, settle, empty }: { go: (to: number) => void; going: () => number; settle: () => void; empty: () => boolean }) {
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const onPointerDown = (e: PointerEvent) => {
    dragged.current = false;
    if (e.button !== 0 || empty()) return;
    drag.current = { id: e.pointerId, x: e.clientX, from: going(), moved: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) < 5) return;
    if (!d.moved) (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    d.moved = true;
    go(d.from - dx / PER_CD);
  };
  const onPointerUp = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    dragged.current = d.moved;
    if (d.moved) settle();
  };
  /** True once, right after a drag. */
  const wasDragged = useCallback(() => {
    const was = dragged.current;
    dragged.current = false;
    return was;
  }, []);
  return { wasDragged, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp } };
}

export function useWheel(order: readonly string[]) {
  const { at, goal, go, going } = useTurning();
  const calm = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef(order);
  useEffect(() => {
    latest.current = order;
  }, [order]);
  useEffect(() => () => clearTimeout(calm.current), []);
  const settle = useCallback(() => go(settled(going())), [go, going]);
  const step = useCallback((d: 1 | -1) => go(stepped(going(), d)), [go, going]);
  /** Turns until this CD faces you; `inOrder` is the order to find it in when it has only just changed. */
  const turnTo = useCallback((id: string, inOrder?: readonly string[]) => go(turnedTo(inOrder ?? latest.current, going(), id)), [go, going]);
  /** Where it will stand when it stops. */
  const goingTo = useCallback(() => settled(going()), [going]);
  const empty = useCallback(() => !latest.current.length, []);
  const drag = useDragTurn({ go, going, settle, empty });
  const onWheel = (e: WheelEvent) => {
    if (empty() || e.ctrlKey) return; // with Ctrl it zooms (closer.ts)
    go(going() + spun({ dx: e.deltaX, dy: e.deltaY, mode: e.deltaMode }));
    clearTimeout(calm.current);
    calm.current = setTimeout(settle, SETTLE);
  };
  const still = at === goal && goal % 1 !== 0;
  return { at, still, step, turnTo, goingTo, wasDragged: drag.wasDragged, handlers: { onWheel, ...drag.handlers } };
}
