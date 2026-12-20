// The wood the owner can choose in the room (package P7a, spec W1 and W7): each bookcase's name plate and each wall
// shelf or plinth is a button, also when far from the window (only its drawing waits, as for the books), so Tab and a
// screen reader reach it. Pressing one, or Tab reaching it, chooses it for the Carpentry panel; the arrows move it.
import { memo, type FocusEvent } from 'react';
import { shapeOf, type Bookcase } from '../bookcase';
import { depthOf, type WallShelf } from '../wall';

/** Brings the whole plate or shelf into the window when it gets the focus, as a book does (B-017). */
const wholeInView = (e: FocusEvent<HTMLButtonElement>) => e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

/** The name plate of a bookcase: its name, written on it, starts what it is called aloud (WCAG 2.5.3). */
export const Plate = memo(function Plate({ bookcase, viewTop, chosen }: { bookcase: Bookcase; viewTop: number; chosen: boolean }) {
  const shape = shapeOf(bookcase);
  return (
    <button
      type="button"
      className="room__plate"
      data-bookcase={bookcase.id}
      aria-label={`${bookcase.name}, bookcase. Change it`}
      aria-current={chosen ? 'true' : undefined}
      style={{ left: bookcase.x + shape.W / 2 - 100, top: 97 + shape.up - viewTop }}
      onFocus={wholeInView}
    >
      {bookcase.name}
    </button>
  );
});

/** A wall shelf or plinth, drawn as its board (a plinth all the way down), and a button. */
export const ShelfButton = memo(function ShelfButton({ shelf, viewTop, chosen }: { shelf: WallShelf; viewTop: number; chosen: boolean }) {
  return (
    <button
      type="button"
      className={`room__shelf ${shelf.plinth ? 'room__shelf--plinth' : ''}`}
      data-shelf={shelf.id}
      aria-label={`${shelf.name}. Change it`}
      aria-current={chosen ? 'true' : undefined}
      style={{ left: shelf.x - 8, top: shelf.y - viewTop, width: shelf.w + 16, height: depthOf(shelf) }}
      onFocus={wholeInView}
    />
  );
});

/** The wood a press or the focus is on, read from the button's data, or null for anything else. */
export function woodAt(target: EventTarget | null): { kind: 'bookcase'; id: string } | { kind: 'shelf'; id: string } | null {
  const el = (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-bookcase], [data-shelf]');
  if (!el) return null;
  return el.dataset.bookcase ? { kind: 'bookcase', id: el.dataset.bookcase } : { kind: 'shelf', id: el.dataset.shelf! }; // one of the two is there
}
