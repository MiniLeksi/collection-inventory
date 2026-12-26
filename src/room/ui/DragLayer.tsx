// What follows the pointer while a book is carried (package P6 stage 2, spec M9 and M10): the book and what lies on
// it, always drawn, however far along the wall; the outline where it would land; the unpacking box lit when letting
// go would put it in. Outside the room (over the open box, or on the way to it) the drawing follows the pointer on the
// page itself (package P9). A drawing only: the books stay buttons in their places for Tab and screen readers.
import { useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { Picture } from './BookButton';
import { drawnBox } from '../sitting';
import { DecoArt } from './Decorations';
import type { Drawable, DragStore } from './dragShow';

interface Props {
  store: DragStore;
  viewTop: number;
  /** Where the unpacking box stands, in room units. */
  crate: { x: number; y: number; w: number; h: number };
}

const Likeness = ({ thing }: { thing: Drawable }) => ('item' in thing ? <Picture thing={thing} /> : <DecoArt kind={thing.kind} lit={thing.lit} flipped={thing.flipped} />);

/** Where it is drawn: a figure that sits hangs down over the edge in the hand too (spec FP8). */
const drawn = (thing: Drawable) => ('item' in thing ? drawnBox(thing) : thing.box);

/** How many go along, when a whole series is carried (spec U10). */
const Count = ({ of }: { of?: number }) => (of && of > 1 ? <span className="boxed__count">{of}</span> : null);

/** The thing held, under the pointer wherever it is on the page; the page's zoom is taken out of the screen's pixels. */
function Ghost({ thing, at, count }: { thing: Drawable; at: { x: number; y: number }; count?: number }) {
  const zoom = Number(document.documentElement.style.getPropertyValue('--zoom')) || 1;
  const { w, h } = drawn(thing);
  return createPortal(
    <div className="dragghost" aria-hidden="true" style={{ left: at.x / zoom - w / 2, top: at.y / zoom - h / 2 }}>
      <span className="book drag__book" style={{ width: w, height: h }}>
        <Likeness thing={thing} />
      </span>
      <Count of={count} />
    </div>,
    document.body,
  );
}

export function DragLayer({ store, viewTop, crate }: Props) {
  const show = useSyncExternalStore(store.subscribe, () => store.current);
  if (!show) return null;
  const [held] = show.things;
  if (!held) return null;
  if (show.pointer) return <Ghost thing={held} at={show.pointer} count={show.count} />;
  return (
    <div className="drag" aria-hidden="true">
      {show.outline?.map((b, i) => (
        <span key={i} className="drag__outline" style={{ left: b.x, top: b.y - viewTop, width: b.w, height: b.h }} />
      ))}
      {show.toBox && <span className="drag__box" style={{ left: crate.x, top: crate.y - 50 - viewTop, width: crate.w, height: 150 }} />}
      <div className="drag__carried" style={{ transform: `translate(${show.at.x - held.box.x}px, ${show.at.y - held.box.y - viewTop}px)` }}>
        {show.things.map((t) => {
          const { x, y, w, h } = drawn(t);
          return (
            <span key={t.id} className="book drag__book" style={{ left: x, top: y, width: w, height: h }}>
              <Likeness thing={t} />
            </span>
          );
        })}
        <Count of={show.count} />
      </div>
    </div>
  );
}
