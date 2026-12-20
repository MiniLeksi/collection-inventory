// One thing on a shelf, as a button: a spine, or a cover when it faces out (spec L4 to L6). Its picture is turned to
// match how it stands: lying, leaning, upside down. Only looking: pressing it opens the item's details. Far from the
// window it is the button alone, with nothing drawn and no picture read (spec L12, decision 134).
import { memo, type FocusEvent } from 'react';
import type { Item } from '../../domain/item';
import { usePhotoUrl } from '../../ui/photoUrl';
import type { LibraryThing } from '../library';
import { lettering } from '../spines';
import { faceWidth } from '../things';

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

/** A figure or a Pop carried into the Library: its name until its own drawing comes (P10). */
function Figure({ item }: { item: Item }) {
  return <span className="book__figure">{item.names[0]}</span>;
}

/** Drawn only near the window, so its picture is read only then (spec L12). */
function Picture({ thing }: { thing: LibraryThing }) {
  const cover = thing.spot.pose === 'face';
  const url = usePhotoUrl(cover ? thing.item.photos?.[0] : thing.spine.ownPhoto);
  const [w, h] = pictureSize(thing);
  const style = { width: w, height: h, left: (thing.box.w - w) / 2, top: (thing.box.h - h) / 2, transform: `rotate(${turnOf(thing)}deg)`, background: thing.spine.colour, color: thing.spine.ink };
  const figure = thing.item.type === 'Figure' || thing.item.type === 'Funko Pop';
  return (
    // A drawing: the button's own name says what it is, in words that read in order.
    <span className="book__body" style={style} aria-hidden="true">
      {figure ? <Figure item={thing.item} /> : cover ? <CoverFront thing={thing} url={url} /> : <Spine thing={thing} url={url} />}
    </span>
  );
}

interface Props {
  thing: LibraryThing;
  viewTop: number;
  selected: boolean;
  /** Near the window: its spine or cover is drawn. Otherwise only the button is there, for Tab and screen readers. */
  drawn: boolean;
  onOpen: (item: Item) => void;
}

/**
 * Brings the whole book into the window. Chrome leaves a book that is partly in view where it is when it gets the
 * focus, half hidden at the window's edge (B-017). jsdom has no scrollIntoView, hence the `?.`.
 */
const wholeInView = (e: FocusEvent<HTMLButtonElement>) => e.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

/** What is written on the spine, as it is said aloud: the name, then the number ("Berserk 1"). */
export const writtenOn = (thing: LibraryThing) => [thing.spine.name, thing.spine.number].filter(Boolean).join(' ');

/** Drawn again only when one of its props changes, not each time the drawn stretch of the wall moves. */
export const BookButton = memo(function BookButton({ thing, viewTop, selected, drawn, onOpen }: Props) {
  const { box, board, owned, item } = thing;
  // The name starts with what is written on the spine, so that saying it aloud finds the book (WCAG 2.5.3).
  const label = `${writtenOn(thing)}, ${board}${owned ? '' : ', on your wishlist'}`;
  return (
    <button
      type="button"
      className={`book ${owned ? '' : 'book--wished'}`}
      data-book={thing.id}
      aria-label={label}
      title={label}
      aria-current={selected ? 'true' : undefined}
      style={{ left: box.x, top: box.y - viewTop, width: box.w, height: box.h }}
      onClick={() => onOpen(item)}
      onFocus={wholeInView}
    >
      {drawn && <Picture thing={thing} />}
    </button>
  );
});
