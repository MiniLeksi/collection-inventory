// The Library, looking only (spec L1 to L12, packages P5a and P5b): the owner's manga and books on the bookcases of the
// gothic room. It reads the saved rooms and draws what room/library.ts says; it never writes. Every book is a button on
// the page, but only the bookcases near the window are drawn (decision 134).
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { loadRoom } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { useDb } from '../../ui/DbContext';
import { shapeOf } from '../bookcase';
import { libraryOf, type Library } from '../library';
import type { RoomPart } from '../parts';
import { FLOOR, wallWidth } from '../wall';
import { BookButton } from './BookButton';
import { BookcaseArt } from './BookcaseArt';
import { isNear } from './near';
import { RoomStage } from './RoomStage';
import { Door, DOOR, Scenery } from './Scenery';
import './room.css';

type Load = { kind: 'loading' } | { kind: 'error' } | { kind: 'ready'; parts: RoomPart[] };

/** The saved rooms, read again whenever the collection is (so what arrives through sync shows). */
function useRoomParts(items: readonly Item[]) {
  const db = useDb();
  const [load, setLoad] = useState<Load>({ kind: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let gone = false;
    loadRoom(db).then(
      (parts) => !gone && setLoad({ kind: 'ready', parts }),
      () => !gone && setLoad({ kind: 'error' }),
    );
    return () => {
      gone = true;
    };
  }, [db, items, attempt]);
  const retry = () => {
    setLoad({ kind: 'loading' });
    setAttempt((n) => n + 1);
  };
  return { load, retry };
}

/** When the details close and nothing else has the focus, it goes back to the book they were opened from. */
function useFocusBack(room: RefObject<HTMLDivElement | null>, selectedId: string | undefined) {
  const last = useRef<string>(undefined);
  useEffect(() => {
    const id = selectedId ?? last.current;
    last.current = selectedId;
    if (selectedId || !id || (document.activeElement && document.activeElement !== document.body)) return;
    [...(room.current?.querySelectorAll<HTMLElement>('[data-book]') ?? [])].find((b) => b.dataset.book === id)?.focus();
  }, [room, selectedId]);
}

const books = (n: number) => `${n} ${n === 1 ? 'book' : 'books'} on the shelves`;

function summary({ things, boxed }: Library): string {
  if (!things.length && !boxed) return 'Your manga and books will stand here.';
  return boxed ? `${books(things.length)} · ${boxed} waiting in the unpacking box` : books(things.length);
}

/** The highest point to show: the ceiling side of the tallest bookcase or pile. */
function topOf({ wall, things }: Library): number {
  return Math.floor(Math.min(0, ...wall.bookcases.map((c) => shapeOf(c).up + 14), ...things.map((t) => t.box.y - 20)));
}

interface RoomProps {
  library: Library;
  selectedId?: string;
  onOpen: (item: Item) => void;
  onDoor: () => void;
}

/** The same function on every draw, calling the latest one given: so a book is not drawn again just because its parent was. */
function useSteady<T extends unknown[]>(f: (...args: T) => void): (...args: T) => void {
  const latest = useRef(f);
  useEffect(() => {
    latest.current = f;
  });
  return useCallback((...args: T) => latest.current(...args), []);
}

function Room({ library, selectedId, onOpen, onDoor }: RoomProps) {
  const viewTop = topOf(library);
  const end = wallWidth(library.wall);
  const open = useSteady(onOpen);
  return (
    <RoomStage width={end + DOOR} height={FLOOR + 32 - viewTop}>
      {(near) => (
        <>
          <div className="room__dado" style={{ top: 420 - viewTop }} />
          <div className="room__floor" style={{ top: 790 - viewTop }} />
          <Scenery wall={library.wall} viewTop={viewTop} waiting={library.boxed} />
          {library.wall.bookcases
            .filter((c) => isNear(near, c.x, shapeOf(c).W))
            .map((c) => (
              <BookcaseArt key={c.id} bookcase={c} viewTop={viewTop} />
            ))}
          {library.things.map((t) => (
            <BookButton key={t.id} thing={t} viewTop={viewTop} selected={t.id === selectedId} drawn={isNear(near, t.box.x, t.box.w)} onOpen={open} />
          ))}
          <Door end={end} viewTop={viewTop} onOpen={onDoor} />
        </>
      )}
    </RoomStage>
  );
}

export interface LibraryRoomProps {
  items: readonly Item[];
  /** The item whose details are open, if any. */
  selectedId?: string;
  onOpen: (item: Item) => void;
  onClose: () => void;
}

export function LibraryRoom({ items, selectedId, onOpen, onClose }: LibraryRoomProps) {
  const { load, retry } = useRoomParts(items);
  const [door, setDoor] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useFocusBack(ref, selectedId);
  const library = useMemo(() => (load.kind === 'ready' ? libraryOf(items, load.parts) : null), [items, load]);
  if (load.kind === 'error')
    return (
      <div className="state state--error" role="alert">
        <p className="state__title">The Library could not be opened. Nothing was lost.</p>
        <button className="button button--primary" type="button" onClick={retry}>
          Retry
        </button>
      </div>
    );
  if (!library) return <p className="muted">Opening the Library…</p>;
  return (
    <div ref={ref} className="library" onKeyDown={(e) => e.key === 'Escape' && selectedId && onClose()}>
      {/* What the door says stands beside the count, so the room does not move and nothing drops below the fold. */}
      <p className="muted">
        {summary(library)}
        {door && ' · '}
        <span role="status">{door ? 'The Crypt comes later. Your figures and Funko Pops are safe in their own tabs.' : ''}</span>
      </p>
      <Room library={library} selectedId={selectedId} onOpen={onOpen} onDoor={() => setDoor(true)} />
    </div>
  );
}
