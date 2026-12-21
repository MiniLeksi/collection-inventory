// The Library (spec L1 to L12 and M1 to M16, packages P5a, P5b and P6): the owner's manga and books on the bookcases
// of the gothic room. It draws what room/library.ts makes of the stored rooms; every change goes through the state
// layer (room/session.ts), which saves it. Every book is a button on the page, but only the bookcases near the window
// are drawn (decision 134). Books are moved with the keys, the Move buttons, or dragged (decisions 137 and 139 to 142);
// the bookcases and wall shelves are changed in the Carpentry panel and with their keys (package P7a, LibraryWood.tsx),
// and how one book looks in its own panel (package P8, BookLook.tsx). What waits in the unpacking box is shown in its
// panel (package P9, BoxPanel.tsx and useBox.ts).
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentProps, type FocusEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { crateOf } from '../aim';
import { shapeOf } from '../bookcase';
import { gapAfter } from '../carpenter';
import { libraryOf, type Library, type LibraryThing } from '../library';
import { stepAlong } from '../moving';
import type { RoomSession, RoomView } from '../session';
import type { WoodRef } from '../woodPanel';
import { FLOOR, type RoomName } from '../wall';
import { DecorPanel } from './DecorPanel';
import { Hangings, type HangingMoves } from './Hangings';
import { Bats, Dust, Glass } from './Haunt';
import { HangDefs } from './HangArt';
import { useDecor } from './useDecor';
import { ArrangeBar, HistoryBar } from './ArrangeBar';
import { BoxPanel } from './BoxPanel';
import { BookButton, writtenOn } from './BookButton';
import { SidePanel, useBookLook } from './BookLook';
import { BookcaseArt } from './BookcaseArt';
import { ChoirRoom } from './ChoirRoom';
import { SummoningRoom } from './SummoningRoom';
import { useCollection, useSteady } from './useCollection';
import { LookingFor, useArriveAt, useWalk } from './useSeek';
import { DragLayer } from './DragLayer';
import type { DragStore } from './dragShow';
import { bookcaseChosen, useCarpentry } from './LibraryWood';
import { isNear } from './near';
import { useQuestion } from './RoomQuestion';
import { RoomStage } from './RoomStage';
import { Chest, Door, DOOR, Scenery } from './Scenery';
import { useBookDrag } from './useBookDrag';
import { useBox, type BoxDeps } from './useBox';
import { useRoomKeys } from './useRoomKeys';
import { useRoomSession } from './useRoomSession';
import { RoomsNav } from './RoomsNav';
import { Plate, ShelfButton } from './WoodButtons';
import { inReadingOrder } from './woodOrder';
import { boardsOfWall } from '../wall';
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
const figures = (n: number) => `${n} ${n === 1 ? 'figure or Pop' : 'figures and Pops'} on the shelves`;

function summary({ things, boxed, wall }: Library): string {
  const crypt = wall.room === 'crypt';
  if (!things.length && !boxed) return crypt ? 'Your figures and Funko Pops will stand here.' : 'Your manga and books will stand here.';
  const count = (crypt ? figures : books)(things.length);
  return boxed ? `${count} · ${boxed} waiting in the unpacking box` : count;
}

/** The highest point to show: the ceiling side of the tallest bookcase or pile, or what hangs on the wall. */
function topOf({ wall, things, hangings }: Library): number {
  return Math.floor(Math.min(0, ...wall.bookcases.map((c) => shapeOf(c).up + 14), ...things.map((t) => t.box.y - 20), ...hangings.filter(({ h }) => !h.on).map(({ top }) => top - 10)));
}

interface RoomProps {
  library: Library;
  selectedId?: string;
  onOpen: (item: Item) => void;
  onDoor: () => void;
  /** The book being carried and what lies on it: drawn faint in their places. */
  held: ReadonlySet<string>;
  /** Those called in the Summoning: they glow (spec SU6). */
  called: ReadonlySet<string>;
  drag: DragStore;
  /** The wood chosen for the Carpentry panel: its plate or shelf is shown as chosen. */
  wood: WoodRef | null;
  /** The unpacking box: whether it is open, and what pressing the chest does. */
  chest: { open: boolean; onPress: () => void };
  /** Choosing, dragging and putting away what hangs on the wall (package P13b). */
  hanging: { moves: HangingMoves; scale: () => number };
}

function Room({ library, selectedId, onOpen, onDoor, held, called, drag, wood, chest, hanging }: RoomProps) {
  const viewTop = topOf(library);
  const end = library.width;
  const open = useSteady(onOpen);
  const door = useSteady(onDoor);
  const stops = useMemo(() => inReadingOrder({ things: library.things, bookcases: library.wall.bookcases, shelves: library.wall.shelves }), [library]);
  const inCase = bookcaseChosen(wood);
  const shelf = wood?.kind === 'shelf' ? wood.id : undefined;
  return (
    <RoomStage width={end + DOOR} height={FLOOR + 32 - viewTop} name={library.wall.room === 'lib' ? 'The Library' : 'The Crypt'}>
      {(near) => (
        <>
          <div className="room__dado" style={{ top: 420 - viewTop }} />
          <div className="room__floor" style={{ top: 790 - viewTop }} />
          <Scenery wall={library.wall} viewTop={viewTop} />
          <HangDefs />
          <Glass room={library.wall.room} bay={library.wall.built.bay} top={-viewTop} />
          <Hangings drawn={library.hangings} stuck={false} viewTop={viewTop} {...hanging} />
          {library.wall.bookcases
            .filter((c) => isNear(near, c.x, shapeOf(c).W))
            .map((c) => (
              <BookcaseArt key={c.id} bookcase={c} viewTop={viewTop} />
            ))}
          {stops.map((stop) => {
            if (stop.kind === 'bookcase') return <Plate key={`plate:${stop.bookcase.id}`} bookcase={stop.bookcase} viewTop={viewTop} chosen={stop.bookcase.id === inCase} />;
            if (stop.kind === 'shelf') return <ShelfButton key={`shelf:${stop.shelf.id}`} shelf={stop.shelf} viewTop={viewTop} chosen={stop.shelf.id === shelf} />;
            const t = stop.thing;
            return <BookButton key={t.id} thing={t} viewTop={viewTop} selected={t.id === selectedId} drawn={isNear(near, t.box.x, t.box.w)} held={held.has(t.id)} called={called.has(t.id)} onOpen={open} />;
          })}
          <Chest wall={library.wall} viewTop={viewTop} waiting={library.boxed} open={chest.open} onPress={chest.onPress} />
          <Hangings drawn={library.hangings} stuck viewTop={viewTop} {...hanging} />
          <Door to={library.wall.room === 'lib' ? 'Crypt' : 'Library'} end={end} viewTop={viewTop} onOpen={door} />
          <DragLayer store={drag} viewTop={viewTop} crate={crateOf(library.wall)} />
          <Dust room={library.wall.room} />
          <Bats />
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
  /** An item was deleted from the unpacking box, or brought back: the collection is to be read again. */
  onItemsChanged?: () => void;
  /** Where the page keeps room for the rooms bar, beside its title; without it the bar is first on the room's top line. */
  roomsSlot?: HTMLElement | null;
}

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

const Opening = ({ room }: { room: RoomName }) => <p className="muted">Opening the {room === 'lib' ? 'Library' : 'Crypt'}…</p>;

function Broken({ room, onRetry }: { room: RoomName; onRetry: () => void }) {
  return (
    <div className="state state--error" role="alert">
      <p className="state__title">The {room === 'lib' ? 'Library' : 'Crypt'} could not be opened. Nothing was lost.</p>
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
function Arrange({ session, thing, intoTheBox, carry, room, carpentry, look }: Omit<ArrangeProps, 'open'> & { carry: () => void; room: RoomName }) {
  return (
    <ArrangeBar
      room={room === 'lib' ? 'Library' : 'Crypt'}
      carry={{ to: room === 'lib' ? 'Crypt' : 'Library', onCarry: carry }}
      look={look.button}
      chosen={thing && writtenOn(thing)}
      onStep={(d, held) => (thing ? session.act(stepAlong({ id: thing.id, d, held })) : Promise.resolve())}
      onBox={() => thing && intoTheBox(thing.id)}
      onGap={() => thing && void carpentry.run(() => gapAfter({ id: thing.id }))}
    />
  );
}

/** The line above the room: how many books, what the last change said, and Unpack, Carpentry, Undo and Redo (spec M5, W1, U2). */
function TopLine({ session, open, carpentry, unpack, decor, rooms, children }: Pick<ArrangeProps, 'session' | 'open' | 'carpentry'> & { unpack: ComponentProps<typeof HistoryBar>['unpack']; decor: { open: boolean; toggle: () => void }; rooms: ReactNode; children: ReactNode }) {
  return (
    <div className="library__top">
      {rooms}
      {/* What the door or a change says stands beside the count, so the room does not move and nothing drops below the fold. */}
      <p className="muted">{children}</p>
      <HistoryBar
        unpack={unpack}
        canUndo={!!open?.canUndo}
        canRedo={!!open?.canRedo}
        onUndo={() => void session.undo()}
        onRedo={() => void session.redo()}
        carpentry={!!carpentry.wood}
        onCarpentry={carpentry.toggle}
        decorate={decor.open}
        onDecorate={decor.toggle}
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
function useArranging(root: RefObject<HTMLDivElement | null>, { session, view, items, library, room }: { session: RoomSession; view: RoomView; items: readonly Item[]; library: Library | null; room: RoomName }) {
  const [note, setNote] = useState<Note | null>(null);
  const say = useCallback((text: string) => setNote({ in: session.current, text }), [session]);
  const { question, ask } = useQuestion();
  const drag = useBookDrag(root, { session, view, items, library, viewTop: library ? topOf(library) : 0, say });
  const keys = useRoomKeys({ session, view, items, library, ask, dragging: drag.dragging });
  const carpentry = useCarpentry(root, { session, items, room, ask, dragging: drag.dragging });
  return { note, say, question, ask, drag, keys, carpentry };
}

type PanelDeps = Pick<BoxDeps, 'session' | 'library' | 'ask' | 'dragging'> & Omit<Parameters<typeof useBookLook>[1], 'dragging'> & { room: RoomName };

/** The panels beside the room that are not Carpentry: the book's look, Decorate and the unpacking box, only one open at a time. */
function usePanels(root: RefObject<HTMLDivElement | null>, { session, library, ask, room, ...rest }: PanelDeps) {
  const look = useBookLook(root, rest);
  const { carpentry, selectedId, onClose, dragging } = rest;
  const shutOthers = () => {
    carpentry.setWood(null);
    look.shut();
    if (selectedId) onClose(); // the details would leave no room for it
  };
  const haunted = { room, bay: library?.wall.built.bay ?? 0, dragging };
  const decor = useDecor(root, { session, shutOthers: () => (shutOthers(), box.open && box.close()), ...haunted });
  if (decor.open && (carpentry.wood || look.thing)) decor.shut();
  const box = useBox(root, { session, library, ask, dragging, otherOpen: !!carpentry.wood || !!look.thing || decor.open, shutOthers: () => (shutOthers(), decor.shut()) });
  return { look, box, decor };
}

/** What stands beside the room: the unpacking box or Decorate while open, else the other panels (which may be shut). */
function Beside({ box, decor, library, drag, children }: { box: ReturnType<typeof useBox>; decor: ReturnType<typeof useDecor>; library: Library; drag: ReturnType<typeof useBookDrag>; children: ReactNode }) {
  if (decor.open) return <DecorPanel chosen={library.hangings.find(({ h }) => h.id === decor.chosen)?.h ?? null} moves={decor.panel} haunting={decor.haunting} room={library.wall.room} />;
  if (!box.open) return children;
  return <BoxPanel box={box} things={library.box} unread={library.unread} boards={boardsOfWall(library.wall)} held={drag.held} drag={drag.store} />;
}

/** What the room says after a thing was carried through the door (spec CR5). */
const CARRIED = 'It is in the unpacking box. Drag it to a place here.';

/**
 * The Library and the Crypt, and the door between them (spec CR1), the Choir (spec CH1) and the Summoning (spec SU1),
 * each reached from the rooms on the top line. Walking writes nothing; each room opens afresh.
 */
export function LibraryRoom(props: LibraryRoomProps) {
  const { walk, go, goTo, through, setSeek, called } = useWalk(props.items);
  const { room, arrival, target, seek } = walk;
  const nav = <RoomsNav here={room} onGo={go} />;
  const { roomsSlot, ...rest } = props;
  // What is looked for is said on the room's own top line: beside the page title it pushed the room below the fold.
  const rooms = (
    <>
      {roomsSlot ? null : nav}
      {seek && room !== 'hall' && <LookingFor seek={seek} onClear={() => setSeek('')} />}
    </>
  );
  return (
    <>
      {roomsSlot && createPortal(nav, roomsSlot)}
      {room === 'hall' ? (
        <SummoningRoom items={props.items} rooms={rooms} onCalled={setSeek} onGo={goTo} />
      ) : room === 'choir' ? (
        <ChoirRoom items={props.items} rooms={rooms} onItemsChanged={props.onItemsChanged} called={called} target={target} />
      ) : (
        <RoomScreen key={room} room={room} arrival={arrival} target={target} called={called} onDoor={through} rooms={rooms} {...rest} />
      )}
    </>
  );
}

/** Says what a thing carried here was told once the room is open, and not again. */
function useArrival(arrival: string, { view, say }: { view: RoomView; say: (text: string) => void }) {
  const told = useRef(false);
  useEffect(() => {
    if (!arrival || told.current || view.kind !== 'open') return;
    told.current = true;
    say(arrival);
  }, [arrival, view, say]);
}

type ScreenProps = LibraryRoomProps & { room: RoomName; arrival: string; target?: string; called: ReadonlySet<string>; onDoor: (arrival?: string) => void; rooms: ReactNode };

function RoomScreen({ room, arrival, target, called, onDoor, rooms, items: read, selectedId, onOpen, onClose, onItemsChanged }: ScreenProps) {
  const { session, view } = useRoomSession(read, room);
  const items = useCollection(read, view, onItemsChanged);
  const ref = useRef<HTMLDivElement>(null);
  useFocusBack(ref, selectedId);
  const library = useMemo(() => (view.kind === 'open' ? libraryOf(items, view.parts, room) : null), [items, view, room]);
  const { note, say, question, ask, drag, keys, carpentry } = useArranging(ref, { session, view, items, library, room });
  useArrival(arrival, { view, say });
  useArriveAt(ref, { ready: !!library, target, called });
  const { thing, choose } = useChosen(library);
  const { look, box, decor } = usePanels(ref, { session, room, library, ask, carpentry, thing, selectedId, onClose, dragging: drag.dragging });
  if (view.kind === 'broken') return <Broken room={room} onRetry={() => void session.open()} />;
  if (!library) return <Opening room={room} />;
  const open = view.kind === 'open' ? view : null;
  const pick = (e: FocusEvent | PointerEvent) => (choose(e), carpentry.chooseFrom(e));
  return (
    <div
      ref={ref}
      className="library"
      onFocus={pick}
      onPointerDown={pick}
      onKeyDown={(e) => (e.key === 'Escape' && selectedId ? onClose() : box.onKey(e) || look.onKey(e) || carpentry.onKey(e) || keys.onKey(e))}
    >
      <TopLine session={session} open={open} carpentry={carpentry} decor={decor} rooms={rooms} unpack={{ waiting: library.boxed, open: box.open, toggle: () => box.toggle('bar') }}>
        {summary(library)}
        {said(view, note) && ' · '}
        <span role="status">{said(view, note)}</span>
      </TopLine>
      {open?.failed && <Failed text={open.say} />}
      <Arrange session={session} thing={thing} intoTheBox={keys.intoTheBox} carry={() => void (thing && keys.carry(thing.id).then((went) => went && onDoor(CARRIED)))} room={room} carpentry={carpentry} look={look} />
      <div className="library__body">
        <Room library={library} selectedId={selectedId} onOpen={look.opening(onOpen)} onDoor={() => onDoor()} held={drag.held} called={called} drag={drag.store} wood={carpentry.wood} chest={{ open: box.open, onPress: () => box.toggle('crate') }} hanging={{ moves: decor.onWall, scale: decor.scale }} />
        <Beside box={box} decor={decor} library={library} drag={drag}>
          <SidePanel root={ref} library={library} look={look} carpentry={carpentry} say={say} said={open?.say ?? ''} />
        </Beside>
      </div>
      {question}
    </div>
  );
}
