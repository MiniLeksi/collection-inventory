// The room's window onto the wall: the wall is drawn at its own size and scaled to the height there is, and walked
// along sideways (scrolling, the mouse wheel, or Tab, which brings each book into view).
import { useEffect, useRef, useState, type ReactNode } from 'react';

/** How much of the wall's height the stage holds, and its scale. */
function useScale(height: number) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setScale(el.clientHeight / height || 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [height]);
  return [ref, scale] as const;
}

/** A turn of the mouse wheel walks along the wall; at either end the page scrolls as usual. */
function useWheelWalk(ref: React.RefObject<HTMLDivElement | null>) {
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

export function RoomStage({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  const [ref, scale] = useScale(height);
  useWheelWalk(ref);
  return (
    <div ref={ref} className="room" role="region" aria-label="The Library">
      <div className="room__size" style={{ width: width * scale, height: height * scale }}>
        <div className="room__wall" style={{ width, height, transform: `scale(${scale})` }}>
          {children}
        </div>
      </div>
    </div>
  );
}
