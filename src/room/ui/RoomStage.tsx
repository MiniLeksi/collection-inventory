// The room's window onto the wall: the wall is drawn at its own size and scaled to the height there is, and walked
// along sideways (scrolling, the mouse wheel, or Tab, which brings each book into view). It tells what is drawn which
// stretch of the wall is near the window (spec L12, decision 134), so that far bookcases are not drawn. Zoomed in, the
// wall is taller than its window and is looked round in (spec Z1 to Z4); zoomed out, the window is as low as the wall.
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { useRoomZoom } from '../../looks/roomZoom';
import { climbed, useKeepPlace, usePan } from './closer';
import { nearSpan, NearWatch } from './near';
import { NearContext } from './useNear';

/** The scale the wall is drawn at: its whole height fits the stage, times how close the owner is. Measured before the
    first paint, then on resizing; further away than the whole wall, the stage itself is lower (room.css). */
function useScale(ref: RefObject<HTMLDivElement | null>, { height, zoom }: { height: number; zoom: number }) {
  const [fit, setFit] = useState(1);
  const low = Math.min(1, zoom);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setFit(el.clientHeight / height || 1);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, height, low]);
  return fit * Math.max(1, zoom);
}

/** Tells what stands on the wall whether it is near the window, again after each scroll and resize. */
function useNearWatch(ref: RefObject<HTMLDivElement | null>, scale: number): NearWatch {
  const [watch] = useState(() => new NearWatch());
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => watch.walkTo(nearSpan({ scrollLeft: el.scrollLeft, clientWidth: el.clientWidth, scale }));
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [ref, scale, watch]);
  return watch;
}

/** A turn of the mouse wheel walks along the wall (with Shift, up and down it); at either end the page scrolls as usual. */
function useWheelWalk(ref: RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const walk = (e: WheelEvent) => {
      if (climbed(el, e) || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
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

/** Screen pixels for one room unit: the wall's scale and the app's own zoom (F8) together (B-045). */
export function pixelsPerUnit(room: HTMLElement | null | undefined): number {
  const wall = room?.querySelector<HTMLElement>('.room__wall');
  return (wall && wall.getBoundingClientRect().width / wall.offsetWidth) || Number(room?.dataset.scale) || 1;
}

interface Props {
  width: number;
  height: number;
  /** The room's name for the screen reader. */
  name: string;
  /** What stands on the wall; what is drawn only near the window asks with useNear. */
  children: ReactNode;
}

export function RoomStage({ width, height, name, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const zoom = useRoomZoom();
  const scale = useScale(ref, { height, zoom });
  useKeepPlace(ref, scale); // first: what is near is worked out from where it leaves the wall
  const watch = useNearWatch(ref, scale);
  useWheelWalk(ref);
  const pan = usePan();
  return (
    <div ref={ref} className={`room${zoom > 1 ? ' room--close' : ''}`} role="region" aria-label={name} data-scale={scale} style={{ '--low': Math.min(1, zoom) } as CSSProperties} {...pan}>
      <div className="room__size" style={{ width: width * scale, height: height * scale }}>
        <div className="room__wall" style={{ width, height, transform: `scale(${scale})` }}>
          <NearContext value={watch}>{children}</NearContext>
        </div>
      </div>
    </div>
  );
}
