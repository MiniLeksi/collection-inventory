// One thing on a shelf, as a button: a spine, or a cover when it faces out (spec L4 to L6). Its picture is turned to
// match how it stands: lying, leaning, upside down. Pressing it opens the item's details; dragging it moves it
// (useBookDrag). Far from the window it is the button alone, with nothing drawn and no picture read (spec L12, decision 134).
import { memo, type FocusEvent } from 'react';
import type { Item } from '../../domain/item';
import { usePhotoUrl } from '../../ui/photoUrl';
import type { LibraryThing } from '../library';
import { drawnBox } from '../sitting';
import { lettering } from '../spines';
import { faceWidth } from '../things';
import { FigureArt, photoOf } from './FigureArt';
import { useNear } from './useNear';

/** The picture's own size, before it is turned. */
function pictureSize({ spot, size, item }: LibraryThing): [number, number] {
  const cover = spot.pose === 'face';
  return [cover ? faceWidth({ id: item.id, shape: 'book', name: '', ...size, cd: item.type === 'CD' }) : size.w, size.h];
}

function turnOf({ spot }: LibraryThing): number {
  const lying = spot.pose === 'flat';
  return (lying ? -90 : (spot.angle ?? 0)) + (spot.flipped ? 180 : 0);
}

function Emblem({ path, size }: { path: string; size: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" className="spine__emblem">
      <path fillRule="evenodd" d={path} fill="currentColor" />
    </svg>
  );
}

function Spine({ thing, url }: { thing: LibraryThing; url?: string }) {
  const { title, number, emblem } = thing.spine;
  const t = lettering(thing.size, { title, number });
  if (url) return <img className="book__photo" src={url} alt="" draggable={false} />;
  return (
    <span className="spine">
      <span className={`spine__title ${t.columns === 2 ? 'spine__title--two' : ''}`} style={{ fontSize: t.titleSize, maxWidth: thing.size.w - 4 }}>
        {title}
      </span>{' '}
      {number && (
        <b className={`spine__number ${t.numberDown ? 'spine__number--down' : ''}`} style={{ fontSize: t.numberSize }}>
          {number}
        </b>
      )}
      <Emblem path={emblem} size={Math.min(17, thing.size.w - 6)} />
    </span>
  );
}

function CoverFront({ thing, url }: { thing: LibraryThing; url?: string }) {
  const { title, number, emblem } = thing.spine;
  if (url) return <img className="book__photo" src={url} alt="" draggable={false} />;
  return (
    <span className="book__cover">
      <span className="cover-front__title">{title}</span>{' '}
      <b className="cover-front__number">{number}</b>
      <Emblem path={emblem} size={36} />
    </span>
  );
}

/** Drawn only near the window, so its picture is read only then (spec L12). */
export function Picture({ thing }: { thing: LibraryThing }) {
  const figure = thing.item.type === 'Figure' || thing.item.type === 'Funko Pop';
  const cover = thing.spot.pose === 'face';
  const url = usePhotoUrl(figure ? photoOf(thing) : cover ? thing.item.photos?.[0] : thing.spine.ownPhoto);
  const [w, h] = pictureSize(thing);
  const room = drawnBox(thing);
  const placed = { width: w, height: h, left: (room.w - w) / 2, top: (room.h - h) / 2, transform: `rotate(${turnOf(thing)}deg)` };
  const style = figure ? placed : { ...placed, background: thing.spine.colour, color: thing.spine.ink };
  return (
    // A drawing: the button's own name says what it is, in words that read in order.
    <span className={`book__body ${figure ? 'book__body--figure' : ''}`} style={style} aria-hidden="true">
      {figure ? <FigureArt thing={thing} url={url} /> : cover ? <CoverFront thing={thing} url={url} /> : <Spine thing={thing} url={url} />}
    </span>
  );
}

interface Props {
  thing: LibraryThing;
  viewTop: number;
  selected: boolean;
  /** Carried by the pointer: what follows the pointer is drawn instead, and the button stays here, faint (spec M9). */
  held: boolean;
  /** Looked for in the Summoning (spec SU6). */
  called?: boolean;
  /** Chosen to move together with others (spec MT1). */
  picked?: boolean;
  onOpen: (item: Item) => void;
}

/**
 * Brings the whole book into the window. Chrome leaves a book that is partly in view where it is when it gets the
 * focus, half hidden at the window's edge (B-017). jsdom has no scrollIntoView, hence the `?.`.
 */
const wholeInView = (e: FocusEvent<HTMLButtonElement>) => e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

/** What is written on the spine, as it is said aloud: the name, then the number ("Berserk 1"). */
export const writtenOn = (thing: LibraryThing) => [thing.spine.name, thing.spine.number].filter(Boolean).join(' ');

/** True when two flat records hold the same values (the item itself is compared as the same object). */
const sameFlat = (a: object, b: object) => {
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  const keys = Object.keys(x);
  return keys.length === Object.keys(y).length && keys.every((k) => x[k] === y[k]);
};

/**
 * True when a thing looks and is named the same: its place, pose, shelf, lettering and size. Every change of the room
 * makes all things anew, so without this all 2,000 books would be drawn again after each step (decision 143).
 */
export function sameThing(a: LibraryThing, b: LibraryThing): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.item !== b.item || a.board !== b.board || a.owned !== b.owned || a.drop !== b.drop) return false;
  return sameFlat(a.box, b.box) && sameFlat(a.spot, b.spot) && sameFlat(a.spine, b.spine) && sameFlat(a.size, b.size);
}

const sameProps = (a: Props, b: Props) => {
  const { thing, ...rest } = a;
  const { thing: other, ...others } = b;
  return sameThing(thing, other) && sameFlat(rest, others);
};

/** Its class, with one more for each thing that is true of it: book--held, book--sits. */
const classOf = (states: Record<string, boolean | undefined>) => ['book', ...Object.keys(states).filter((k) => states[k]).map((k) => `book--${k}`)].join(' ');

/**
 * Drawn again only when what it shows changes, not each time the room is read again. Near the window its spine or cover
 * is drawn; otherwise only the button is there, for Tab and screen readers.
 */
export const BookButton = memo(function BookButton({ thing, viewTop, selected, held, called, picked, onOpen }: Props) {
  const { board, owned, item } = thing;
  const box = drawnBox(thing);
  const drawn = useNear(box.x, box.w);
  // The name starts with what is written on the spine, so that saying it aloud finds the book (WCAG 2.5.3).
  const label = `${writtenOn(thing)}, ${board}${owned ? '' : ', on your wishlist'}`;
  return (
    <button
      type="button"
      className={classOf({ wished: !owned, held, called, picked, sits: thing.drop !== undefined })}
      data-book={thing.id}
      data-called={called || undefined}
      aria-label={label}
      title={label}
      aria-current={selected ? 'true' : undefined}
      aria-pressed={picked || undefined}
      style={{ left: box.x, top: box.y - viewTop, width: box.w, height: box.h }}
      onClick={() => onOpen(item)}
      onFocus={wholeInView}
    >
      {drawn && <Picture thing={thing} />}
    </button>
  );
}, sameProps);
