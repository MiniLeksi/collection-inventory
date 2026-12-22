// Coming closer to a room and looking round while close (spec Z1 to Z4, decision 194), for any stage that scrolls:
// the point zoomed to stays where it is on the screen, Shift with the wheel goes up and down, and the bare wall can be
// dragged along with the mouse. A finger pans by itself.
import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from 'react';
import { useRoomZoom, wheelRoomZoom, zoomAim, zoomRooms, type ScreenPoint } from '../../looks/roomZoom';

/** Where to scroll so that what was at `at` (from the stage's corner) is there again, drawn at `to` instead of `from`. */
export const scrollFor = ({ scroll, at, from, to }: { scroll: number; at: number; from: number; to: number }): number => ((scroll + at) / from) * to - at;

/** Screen pixels for each of the stage's own: the app's own zoom (F8). */
export function screenPer(el: HTMLElement): number {
  return el.getBoundingClientRect().width / el.offsetWidth || 1;
}

/** Ctrl with the wheel, or a pinch, anywhere on the page comes closer in the room, not in the browser. */
export function useWheelZoom(): void {
  useEffect(() => {
    const zoom = (e: WheelEvent) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      zoomRooms((z) => wheelRoomZoom(z, e.deltaY), { x: e.clientX, y: e.clientY });
    };
    window.addEventListener('wheel', zoom, { passive: false });
    return () => window.removeEventListener('wheel', zoom);
  }, []);
}

interface Seen {
  zoom: number;
  scale: number;
  left: number;
  top: number;
}

/** A screen point, from the stage's corner; null when it is not on the stage. */
function onStage(el: HTMLElement, p: ScreenPoint): ScreenPoint | null {
  const [r, per] = [el.getBoundingClientRect(), screenPer(el)];
  const at = { x: (p.x - r.left) / per, y: (p.y - r.top) / per };
  return at.x >= 0 && at.y >= 0 && at.x <= el.clientWidth && at.y <= el.clientHeight ? at : null;
}

/** Where the thing with the focus stood on the stage before the zoom, if it was in view (it is drawn anew already). */
function focusedAt(el: HTMLElement, { before, scale }: { before: Seen; scale: number }): ScreenPoint | null {
  const thing = document.activeElement;
  if (!thing || thing === el || !el.contains(thing)) return null;
  const [r, s, per] = [thing.getBoundingClientRect(), el.getBoundingClientRect(), screenPer(el)];
  const was = (now: number, scroll: number, seen: number) => ((now / per + scroll) / scale) * before.scale - seen;
  const at = { x: was(r.left + r.width / 2 - s.left, el.scrollLeft, before.left), y: was(r.top + r.height / 2 - s.top, el.scrollTop, before.top) };
  return at.x >= 0 && at.y >= 0 && at.x <= el.clientWidth && at.y <= el.clientHeight ? at : null;
}

/**
 * After a zoom, what the mouse pointed at stays under it; with the keys or buttons, the thing that has the focus, or
 * else the middle. Before the first paint, so nothing jumps. `scale` is what the stage's inside is drawn at.
 */
export function useKeepPlace(ref: RefObject<HTMLElement | null>, scale: number): void {
  const zoom = useRoomZoom();
  const seen = useRef<Seen>({ zoom, scale, left: 0, top: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const before = seen.current;
    if (before.zoom !== zoom && before.scale > 0 && scale > 0) {
      const aim = zoomAim();
      const at = (aim ? onStage(el, aim) : focusedAt(el, { before, scale })) ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
      // Where it was scrolled before: a stage that got smaller inside has lost it already.
      el.scrollLeft = scrollFor({ scroll: before.left, at: at.x, from: before.scale, to: scale });
      el.scrollTop = scrollFor({ scroll: before.top, at: at.y, from: before.scale, to: scale });
    }
    seen.current = { zoom, scale, left: el.scrollLeft, top: el.scrollTop };
  }, [ref, zoom, scale]);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const note = () => {
      seen.current = { ...seen.current, left: el.scrollLeft, top: el.scrollTop };
    };
    el.addEventListener('scroll', note, { passive: true });
    return () => el.removeEventListener('scroll', note);
  }, [ref]);
}

/** Whether there is more of the room above or below the stage. A leftover part of a pixel is not more. */
export const isTall = (el: HTMLElement): boolean => el.scrollHeight - el.clientHeight > 1;

/** Shift with the wheel goes up and down while the room is taller than its stage. True when it did. */
export function climbed(el: HTMLElement, e: WheelEvent): boolean {
  if (!e.shiftKey || e.ctrlKey || !isTall(el)) return false;
  el.scrollTop += e.deltaY || e.deltaX; // some browsers turn the wheel sideways themselves while Shift is held
  e.preventDefault();
  return true;
}

/** True for a press on the stage's own scroll bars, which is not a press on the wall. */
export function onBars(el: HTMLElement, p: { clientX: number; clientY: number }): boolean {
  const at = onStage(el, { x: p.clientX, y: p.clientY });
  return el.clientWidth > 0 && !at;
}

/** Dragging the bare wall with the mouse looks along it, both ways. What stands on it has its own drag. */
export function usePan() {
  const drag = useRef<{ id: number; x: number; y: number; left: number; top: number; per: number } | null>(null);
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (e.button !== 0 || e.pointerType === 'touch' || (e.target as Element).closest('button, input, select, a') || onBars(el, e)) return;
    el.setPointerCapture?.(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, left: el.scrollLeft, top: el.scrollTop, per: screenPer(el) };
  };
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    e.currentTarget.scrollLeft = d.left - (e.clientX - d.x) / d.per;
    if (isTall(e.currentTarget)) e.currentTarget.scrollTop = d.top - (e.clientY - d.y) / d.per;
  };
  const stop = () => {
    drag.current = null;
  };
  return { onPointerDown, onPointerMove, onPointerUp: stop, onPointerCancel: stop, onLostPointerCapture: stop };
}
