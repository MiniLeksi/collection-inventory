// What follows the pointer while a book is carried (package P6 stage 2, spec M9 and M10): the book and what lies on
// it, always drawn, however far along the wall; the outline where it would land; the unpacking box lit when letting
// go would put it in. A drawing only: the books stay buttons in their places for Tab and screen readers.
import { useSyncExternalStore } from 'react';
import { Picture } from './BookButton';
import type { DragStore } from './dragShow';

interface Props {
  store: DragStore;
  viewTop: number;
  /** Where the unpacking box stands, in room units. */
  crate: { x: number; y: number; w: number; h: number };
}

export function DragLayer({ store, viewTop, crate }: Props) {
  const show = useSyncExternalStore(store.subscribe, () => store.current);
  if (!show) return null;
  const [held] = show.things;
  if (!held) return null;
  return (
    <div className="drag" aria-hidden="true">
      {show.outline?.map((b, i) => (
        <span key={i} className="drag__outline" style={{ left: b.x, top: b.y - viewTop, width: b.w, height: b.h }} />
      ))}
      {show.toBox && <span className="drag__box" style={{ left: crate.x, top: crate.y - 50 - viewTop, width: crate.w, height: 150 }} />}
      <div className="drag__carried" style={{ transform: `translate(${show.at.x - held.box.x}px, ${show.at.y - held.box.y - viewTop}px)` }}>
        {show.things.map((t) => (
          <span key={t.id} className="book drag__book" style={{ left: t.box.x, top: t.box.y, width: t.box.w, height: t.box.h }}>
            <Picture thing={t} />
          </span>
        ))}
      </div>
    </div>
  );
}
