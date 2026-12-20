// The room's window onto the wall: the wall is drawn at its own size and scaled to the height there is, and walked
// along sideways (scrolling, the mouse wheel, or Tab, which brings each book into view). It tells what is drawn which
// stretch of the wall is near the window (spec L12, decision 134), so that far bookcases are not drawn.
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { nearSpan, NOWHERE, sameSpan, type Span } from './near';

/** How much of the wall's height the stage holds, and its scale. Measured before the first paint, then on resizing. */
function useScale(ref: RefObject<HTMLDivElement | null>, height: number) {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setScale(el.clientHeight / height || 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, height]);
  return scale;
}

/** The stretch of wall near the window, again after each scroll and resize; a new value only when it changes. */
function useNear(ref: RefObject<HTMLDivElement | null>, scale: number): Span {
  const [span, setSpan] = useState(NOWHERE);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const next = nearSpan({ scrollLeft: el.scrollLeft, clientWidth: el.clientWidth, scale });
      setSpan((now) => (sameSpan(now, next) ? now : next));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [ref, scale]);
  return span;
}

/** A turn of the mouse wheel walks along the wall; at either end the page scrolls as usual. */
function useWheelWalk(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const walk = (e: WheelEvent) => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      const before = el.scrollLeft;
      el.scrollLeft += e.deltaY;
      if (el.scrollLeft !== before) e.preventDefault();
    };
    el.addEventListener('wheel', walk, { passive: false });
    return () => el.removeEventListener('wheel', walk);
  }, [ref]);
}

/** The middle of the stretch of wall in the window, in room units (0 before the window has a width). */
export function middleOfView(room: HTMLElement | null | undefined): number {
  const scale = Number(room?.dataset.scale) || 1;
  return room ? (room.scrollLeft + room.clientWidth / 2) / scale : 0;
}

interface Props {
  width: number;
  height: number;
  /** The room's name for the screen reader. */
  name: string;
  /** What stands on the wall, given the stretch of it that is near the window. */
  children: (near: Span) => ReactNode;
}

export function RoomStage({ width, height, name, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const scale = useScale(ref, height);
  const near = useNear(ref, scale);
  useWheelWalk(ref);
  return (
    <div ref={ref} className="room" role="region" aria-label={name} data-scale={scale}>
      <div className="room__size" style={{ width: width * scale, height: height * scale }}>
        <div className="room__wall" style={{ width, height, transform: `scale(${scale})` }}>
          {children(near)}
        </div>
      </div>
    </div>
  );
}
