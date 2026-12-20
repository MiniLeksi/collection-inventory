// The Library (spec L1 to L12 and M1 to M16, packages P5a, P5b and P6): the owner's manga and books on the bookcases
// of the gothic room. It draws what room/library.ts makes of the stored rooms; every change goes through the state
// layer (room/session.ts), which saves it. Every book is a button on the page, but only the bookcases near the window
// are drawn (decision 134). Books are moved with the keys, the Move buttons, or dragged (decisions 137 and 139 to 142);
// the bookcases and wall shelves are changed in the Carpentry panel and with their keys (package P7a, LibraryWood.tsx),
// and how one book looks in its own panel (package P8, BookLook.tsx).
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { crateOf } from '../aim';
import { shapeOf } from '../bookcase';
import { gapAfter } from '../carpenter';
import { libraryOf, type Library, type LibraryThing } from '../library';
import { stepAlong } from '../moving';
import type { RoomSession, RoomView } from '../session';
import type { WoodRef } from '../woodPanel';
import { FLOOR, wallWidth } from '../wall';
import { ArrangeBar, HistoryBar } from './ArrangeBar';
import { BookButton, writtenOn } from './BookButton';
import { SidePanel, useBookLook } from './BookLook';
import { BookcaseArt } from './BookcaseArt';
import { DragLayer } from './DragLayer';
import type { DragStore } from './dragShow';
import { bookcaseChosen, useCarpentry } from './LibraryWood';
import { isNear } from './near';
import { useQuestion } from './RoomQuestion';
import { RoomStage } from './RoomStage';
import { Door, DOOR, Scenery } from './Scenery';
import { useBookDrag } from './useBookDrag';
import { useRoomKeys } from './useRoomKeys';
import { useRoomSession } from './useRoomSession';
import { Plate, ShelfButton } from './WoodButtons';
import { inReadingOrder } from './woodOrder';
import './room.css';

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
  /** The book being carried and what lies on it: drawn faint in their places. */
  held: ReadonlySet<string>;
  drag: DragStore;
  /** The wood chosen for the Carpentry panel: its plate or shelf is shown as chosen. */
  wood: WoodRef | null;
}

/** The same function on every draw, calling the latest one given: so a book is not drawn again just because its parent was. */
function useSteady<T extends unknown[]>(f: (...args: T) => void): (...args: T) => void {
  const latest = useRef(f);
  useEffect(() => {
    latest.current = f;
  });
  return useCallback((...args: T) => latest.current(...args), []);
}

function Room({ library, selectedId, onOpen, onDoor, held, drag, wood }: RoomProps) {
  const viewTop = topOf(library);
  const end = wallWidth(library.wall);
  const open = useSteady(onOpen);
  const door = useSteady(onDoor);
  const stops = useMemo(() => inReadingOrder({ things: library.things, bookcases: library.wall.bookcases, shelves: library.wall.shelves }), [library]);
  const inCase = bookcaseChosen(wood);
  const shelf = wood?.kind === 'shelf' ? wood.id : undefined;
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
          {stops.map((stop) => {
            if (stop.kind === 'bookcase') return <Plate key={`plate:${stop.bookcase.id}`} bookcase={stop.bookcase} viewTop={viewTop} chosen={stop.bookcase.id === inCase} />;
            if (stop.kind === 'shelf') return <ShelfButton key={`shelf:${stop.shelf.id}`} shelf={stop.shelf} viewTop={viewTop} chosen={stop.shelf.id === shelf} />;
            const t = stop.thing;
            return <BookButton key={t.id} thing={t} viewTop={viewTop} selected={t.id === selectedId} drawn={isNear(near, t.box.x, t.box.w)} held={held.has(t.id)} onOpen={open} />;
          })}
          <Door end={end} viewTop={viewTop} onOpen={door} />
          <DragLayer store={drag} viewTop={viewTop} crate={crateOf(library.wall)} />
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

const DOOR_SAYS = 'The Crypt comes later. Your figures and Funko Pops are safe in their own tabs.';

/** Something the room says that the session does not: the door's answer, a drag stopped. It holds until the next change. */
interface Note {
  in: RoomView;
  text: string;
}

/** What the room says beside the count: a note of the view shown now, or what the last change did. */
function said(view: RoomView, note: Note | null): string {
  if (note?.in === view) return note.text;
  return view.kind === 'open' && !view.failed ? view.say : '';
}

function Broken({ onRetry }: { onRetry: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">The Library could not be opened. Nothing was lost.</p>
      <button className="button button--primary" type="button" onClick={onRetry}>
        Retry
      </button>
    </div>
  );
}

/** The book chosen for the buttons: the last one pressed or reached by Tab, while it is still on the shelves. */
function useChosen(library: Library | null) {
  const [chosen, setChosen] = useState<string>();
  const thing = library?.things.find((t) => t.id === chosen) ?? null;
  const choose = (e: FocusEvent | PointerEvent) => {
    const id = (e.target as HTMLElement).closest?.<HTMLElement>('[data-book]')?.dataset.book;
    if (id && id !== chosen) setChosen(id);
  };
  return { thing, choose };
}

interface ArrangeProps {
  session: RoomSession;
  open: Extract<RoomView, { kind: 'open' }> | null;
  thing: LibraryThing | null;
  intoTheBox: (id: string) => void;
  carpentry: ReturnType<typeof useCarpentry>;
  look: ReturnType<typeof useBookLook>;
}

/** The buttons for the chosen book, on the same session as the keys and the drag (spec M14, W6 and K1). */
function Arrange({ session, thing, intoTheBox, carpentry, look }: Omit<ArrangeProps, 'open'>) {
  return (
    <ArrangeBar
      look={look.button}
      chosen={thing && writtenOn(thing)}
      onStep={(d, held) => (thing ? session.act(stepAlong({ id: thing.id, d, held })) : Promise.resolve())}
      onBox={() => thing && intoTheBox(thing.id)}
      onGap={() => thing && void carpentry.run(() => gapAfter({ id: thing.id }))}
    />
  );
}

/** The line above the room: how many books, what the last change said, and Carpentry, Undo and Redo (spec M5, W1). */
function TopLine({ session, open, carpentry, children }: Pick<ArrangeProps, 'session' | 'open' | 'carpentry'> & { children: ReactNode }) {
  return (
    <div className="library__top">
      {/* What the door or a change says stands beside the count, so the room does not move and nothing drops below the fold. */}
      <p className="muted">{children}</p>
      <HistoryBar
        canUndo={!!open?.canUndo}
        canRedo={!!open?.canRedo}
        onUndo={() => void session.undo()}
        onRedo={() => void session.redo()}
        carpentry={!!carpentry.wood}
        onCarpentry={carpentry.toggle}
      />
    </div>
  );
}

/** A change that could not be saved: said at once, and the room shows what is stored. */
const Failed = ({ text }: { text: string }) => (
  <p className="field__error" role="alert">
    {text}
  </p>
);

/** The buttons, the keys, the drag and the carpentry, all on one session. */
function useArranging(root: RefObject<HTMLDivElement | null>, { session, view, items, library }: { session: RoomSession; view: RoomView; items: readonly Item[]; library: Library | null }) {
  const [note, setNote] = useState<Note | null>(null);
  const say = useCallback((text: string) => setNote({ in: session.current, text }), [session]);
  const { question, ask } = useQuestion();
  const drag = useBookDrag(root, { session, view, items, library, viewTop: library ? topOf(library) : 0, say });
  const keys = useRoomKeys({ session, view, items, library, ask, dragging: drag.dragging });
  const carpentry = useCarpentry(root, { session, items, ask, dragging: drag.dragging });
  return { note, say, question, drag, keys, carpentry };
}

export function LibraryRoom({ items, selectedId, onOpen, onClose }: LibraryRoomProps) {
  const { session, view } = useRoomSession(items);
  const ref = useRef<HTMLDivElement>(null);
  useFocusBack(ref, selectedId);
  const library = useMemo(() => (view.kind === 'open' ? libraryOf(items, view.parts) : null), [items, view]);
  const { note, say, question, drag, keys, carpentry } = useArranging(ref, { session, view, items, library });
  const { thing, choose } = useChosen(library);
  const look = useBookLook(ref, { thing, selectedId, onClose, carpentry, dragging: drag.dragging });
  if (view.kind === 'broken') return <Broken onRetry={() => void session.open()} />;
  if (!library) return <p className="muted">Opening the Library…</p>;
  const open = view.kind === 'open' ? view : null;
  const pick = (e: FocusEvent | PointerEvent) => {
    choose(e);
    carpentry.chooseFrom(e);
  };
  return (
    <div
      ref={ref}
      className="library"
      onFocus={pick}
      onPointerDown={pick}
      onKeyDown={(e) => (e.key === 'Escape' && selectedId ? onClose() : look.onKey(e) || carpentry.onKey(e) || keys.onKey(e))}
    >
      <TopLine session={session} open={open} carpentry={carpentry}>
        {summary(library)}
        {said(view, note) && ' · '}
        <span role="status">{said(view, note)}</span>
      </TopLine>
      {open?.failed && <Failed text={open.say} />}
      <Arrange session={session} thing={thing} intoTheBox={keys.intoTheBox} carpentry={carpentry} look={look} />
      <div className="library__body">
        <Room library={library} selectedId={selectedId} onOpen={look.opening(onOpen)} onDoor={() => say(DOOR_SAYS)} held={drag.held} drag={drag.store} wood={carpentry.wood} />
        <SidePanel root={ref} library={library} look={look} carpentry={carpentry} say={say} said={open?.say ?? ''} />
      </div>
      {question}
    </div>
  );
}
