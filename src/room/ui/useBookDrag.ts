// Dragging a book (or a decoration, spec DD7) with the mouse or a finger (package P6 stage 2, spec M9 to M13, decisions 139 to 141): the browser's
// pointer events, the hold timer, Esc, a lost focus and touch scrolling, turned into gesture inputs (room/ui/gesture.ts)
// whose effects the Carrier carries out (room/ui/carrier.ts). The book stays a button in its place on the page, so
// Tab, the focus and screen readers never lose it; what follows the pointer is a drawing of it (DragLayer).
import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import { Carrier, type Now } from './carrier';
import { HOLD_MS, IDLE, next, type Gesture, type Input } from './gesture';

export { NOTHING_MOVED } from './carrier';

const isTouch = (e: PointerEvent) => e.pointerType === 'touch';
/** The thing under a press: a book on a shelf, or a thing or a whole series in the unpacking box. */
const bookOf = (e: Event) => {
  const el = (e.target as Element | null)?.closest?.('[data-book], [data-box], [data-stack]') as HTMLElement | null;
  return el?.dataset.book ?? el?.dataset.box ?? el?.dataset.stack ?? null;
};
/** What can be picked up: those, and a decoration, which is never chosen with them (spec DD7). */
const carriedBy = (e: Event) => bookOf(e) ?? (e.target as Element | null)?.closest?.<HTMLElement>('[data-deco]')?.dataset.deco ?? null;

/** One gesture at a time, fed by the listeners and carried out by the Carrier. */
class Driver {
  gesture: Gesture = IDLE;
  timer = 0;
  /** The click the browser sends after a drag ends opens nothing. */
  clickAfterDrop = false;

  constructor(readonly carrier: Carrier) {}

  send(input: Input): void {
    const was = this.gesture.kind;
    const r = next(this.gesture, input);
    this.gesture = this.carrier.apply(r.effect) ? r.gesture : IDLE;
    if (was === 'carrying' && input.type === 'up') this.clickAfterDrop = true;
  }

  get carrying(): boolean {
    return this.gesture.kind === 'carrying';
  }

  /** Stops whatever is going on: a drag puts its book back (spec M12). */
  stop = (): void => {
    clearTimeout(this.timer);
    if (this.gesture.kind !== 'idle') this.send({ type: 'stop' });
  };
}

/** Pressing, moving and letting go; a finger that rests HOLD_MS picks the book up. */
function pressing(d: Driver) {
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const id = e.target instanceof Element && e.target.closest('.room, .boxlist') ? carriedBy(e) : null;
    d.clickAfterDrop = false;
    d.send({ type: 'down', pointer: e.pointerId, touch: isTouch(e), id, at: { x: e.clientX, y: e.clientY } });
    clearTimeout(d.timer);
    if (d.gesture.kind === 'pressed' && isTouch(e)) d.timer = window.setTimeout(() => d.send({ type: 'held', pointer: e.pointerId }), HOLD_MS);
  };
  const move = (e: PointerEvent) => {
    if (d.gesture.kind === 'idle') return;
    // The mouse let go outside the window: the browser never said so (the prototype's check).
    if (e.pointerType === 'mouse' && e.buttons === 0) return d.send({ type: 'up', pointer: e.pointerId });
    const was = d.gesture.kind;
    d.send({ type: 'move', pointer: e.pointerId, at: { x: e.clientX, y: e.clientY } });
    // Picked up: the pointer stays with the book even outside the window (the browser's pointer capture).
    if (was === 'pressed' && d.carrying && e.target instanceof Element) e.target.setPointerCapture?.(e.pointerId);
  };
  const up = (e: PointerEvent) => {
    clearTimeout(d.timer);
    d.send({ type: 'up', pointer: e.pointerId });
  };
  return { down, move, up };
}

/** Esc, a lost pointer, the click after a drop or for choosing several (spec MT1), touch scrolling and the long-press menu while carrying. */
function guarding(d: Driver) {
  const escape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !d.carrying) return;
    e.preventDefault();
    e.stopPropagation(); // Esc puts the book back; it does not also close the details
    d.stop();
  };
  const lost = (e: PointerEvent) => {
    if (d.gesture.kind === 'carrying' && d.gesture.pointer === e.pointerId) d.stop();
  };
  const click = (e: MouseEvent) => {
    const id = d.clickAfterDrop ? null : bookOf(e);
    if (!d.clickAfterDrop && !(id && d.carrier.pressed(id, { add: e.ctrlKey || e.metaKey, upTo: e.shiftKey }))) return;
    d.clickAfterDrop = false;
    e.stopPropagation();
    e.preventDefault();
  };
  // A finger carrying a book must not scroll the wall too; while it only rests, the wall may still scroll.
  const touchMove = (e: TouchEvent) => {
    if (d.carrying) e.preventDefault();
  };
  // A long press is not a right click.
  const menu = (e: Event) => {
    if (d.gesture.kind !== 'idle' && carriedBy(e)) e.preventDefault();
  };
  return { escape, lost, click, touchMove, menu };
}

type Listen = [EventTarget, string, EventListener, AddEventListenerOptions?];

function listeners(el: HTMLElement, d: Driver): Listen[] {
  const p = pressing(d);
  const g = guarding(d);
  return [
    [el, 'pointerdown', p.down as EventListener],
    [window, 'pointermove', p.move as EventListener],
    [window, 'pointerup', p.up as EventListener],
    [window, 'pointercancel', d.stop],
    [el, 'lostpointercapture', g.lost as EventListener, { capture: true }],
    [window, 'keydown', g.escape as EventListener, { capture: true }],
    [window, 'blur', d.stop],
    [el, 'click', g.click as EventListener, { capture: true }],
    [el, 'touchmove', g.touchMove as EventListener, { passive: false }],
    [el, 'contextmenu', g.menu],
  ];
}

/** The drag on the Library: what is held (drawn faint in its place), the store DragLayer draws from, and whether a drag is on. */
export function useBookDrag(root: RefObject<HTMLElement | null>, now: Now) {
  const [held, setHeld] = useState<ReadonlySet<string>>(new Set());
  const carrier = useMemo(() => new Carrier(() => root.current, setHeld), [root]);
  const driver = useMemo(() => new Driver(carrier), [carrier]);
  useEffect(() => carrier.see(now));
  // The room's element is there only once the Library is open, so the listeners wait for it.
  const ready = !!now.library;
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const on = listeners(el, driver);
    for (const [target, type, f, o] of on) target.addEventListener(type, f, o);
    return () => {
      clearTimeout(driver.timer);
      carrier.dispose();
      for (const [target, type, f, o] of on) target.removeEventListener(type, f, o);
    };
  }, [root, carrier, driver, ready]);
  // Anything else that changes the room while a book is carried (a sync, new books) stops the drag (spec M12).
  const view = now.view;
  useEffect(() => {
    if (carrier.changedUnder(view)) driver.stop();
  }, [carrier, driver, view]);
  const dragging = useCallback(() => driver.carrying, [driver]);
  return { store: carrier.store, held, dragging };
}
