// The Library (spec L1 to L12 and M1 to M16, packages P5a, P5b and P6): the owner's manga and books on the bookcases
// of the gothic room. It draws what room/library.ts makes of the stored rooms; every change goes through the state
// layer (room/session.ts), which saves it. Every book is a button on the page, but only the bookcases near the window
// are drawn (decision 134). Books are moved with the keys, the Move buttons, or dragged (decisions 137 and 139 to 142);
// the bookcases and wall shelves are changed in the Carpentry panel and with their keys (package P7a, LibraryWood.tsx),
// and how one book looks in its own panel (package P8, BookLook.tsx). What waits in the unpacking box is shown in its
// panel (package P9, BoxPanel.tsx and useBox.ts).
import { createPortal } from 'react-dom';
import { useCallback, useEffect, useMemo, useRef, useState, type FocusEvent, type PointerEvent, type ReactNode, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { gapAfter } from '../carpenter';
import { libraryOf, type Library, type LibraryThing } from '../library';
import { stepAlong } from '../moving';
import type { RoomSession, RoomView } from '../session';
import { type RoomName } from '../wall';
import { DecorPanel } from './DecorPanel';
import { useDecor } from './useDecor';
import { ArrangeBar, CALLED, PanelButtons, UndoRedo } from './ArrangeBar';
import { BoxPanel } from './BoxPanel';
import { writtenOn } from './BookButton';
import { SidePanel, useBookLook } from './BookLook';
import { ChoirRoom } from './ChoirRoom';
import { useWheelZoom } from './closer';
import { SummoningRoom } from './SummoningRoom';
import { useCollection } from './useCollection';
import { LookingFor, useArriveAt, useWalk } from './useSeek';
import { useCarpentry } from './LibraryWood';
import { useQuestion } from './RoomQuestion';
import { useBookDrag } from './useBookDrag';
import { useBox, type BoxDeps } from './useBox';
import { useRoomKeys } from './useRoomKeys';
import { choosingWords, TogetherList } from './TogetherBar';
import { useTogether } from './useTogether';
import { useRoomSession } from './useRoomSession';
import { RoomWall, summary, topOf } from './RoomWall';
import { RoomsNav } from './RoomsNav';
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

/** And after several were (spec MT8). */
const ALL_CARRIED = 'They are in the unpacking box, still chosen. Open it and drag one of them: all go along.';

interface ArrangeProps {
  session: RoomSession;
  open: Extract<RoomView, { kind: 'open' }> | null;
  thing: LibraryThing | null;
  intoTheBox: (id: string) => void;
  carpentry: ReturnType<typeof useCarpentry>;
  look: ReturnType<typeof useBookLook>;
}

type ArrangingProps = Omit<ArrangeProps, 'open'> & { carry: () => void; room: RoomName; together: ReturnType<typeof useTogether>; library: Library; onDoor: ScreenProps['onDoor'] };

/** The buttons for the chosen book, on the same session as the keys and the drag (spec M14, W6 and K1). */
function Arrange({ session, thing, intoTheBox, carry, room, together, library, onDoor, carpentry, look }: ArrangingProps) {
  const to = room === 'lib' ? 'Crypt' : 'Library';
  const onCarry = () => void together.carry().then((went) => went && onDoor(ALL_CARRIED, [...together.ids]));
  return (
    <ArrangeBar
      room={room === 'lib' ? 'Library' : 'Crypt'}
      carry={{ to, onCarry: carry }}
      onLook={look.onLook}
      several={{ toggle: () => together.toggle(thing?.id), on: together.on, count: together.ids.size, list: <TogetherList together={together} boards={boardsOfWall(library.wall)} to={to} onCarry={onCarry} onLook={look.onLook} /> }}
      chosen={thing && writtenOn(thing)}
      what={thing ? CALLED[thing.item.type] : room === 'lib' ? 'book' : 'figure'}
      onStep={(d, held) => (thing ? session.act(stepAlong({ id: thing.id, d, held })) : Promise.resolve())}
      onBox={() => thing && intoTheBox(thing.id)}
      onGap={() => thing && void carpentry.run(() => gapAfter({ id: thing.id }))}
    />
  );
}

type TopProps = ArrangingProps & { open: ArrangeProps['open']; box: ReturnType<typeof useBox>; decor: ReturnType<typeof useDecor>; rooms: ReactNode; text: string };

/** The line above the room: how many books, or what to do while choosing several; what was said last; and the buttons (spec AB1). */
function TopLine({ open, box, decor, rooms, text, ...arranging }: TopProps) {
  const { session, carpentry, library, together, room } = arranging;
  return (
    <div className="library__top">
      {rooms}
      {/* What the door or a change says stands beside the count, so the room does not move and nothing drops below the fold. */}
      <p className="muted">
        {together.on ? <span aria-live="polite">{choosingWords(together.ids.size, room)}</span> : summary(library)}
        {text && ' · '}
        <span role="status">{text}</span>
      </p>
      <div className="tools">
        <Arrange {...arranging} />
        <PanelButtons
          unpack={{ waiting: library.boxed, open: box.open, toggle: () => box.toggle('bar') }}
          carpentry={!!carpentry.wood}
          onCarpentry={carpentry.toggle}
          decorate={decor.open}
          onDecorate={decor.toggle}
        />
        <UndoRedo canUndo={!!open?.canUndo} canRedo={!!open?.canRedo} onUndo={() => void session.undo()} onRedo={() => void session.redo()} />
      </div>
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
function useArranging(root: RefObject<HTMLDivElement | null>, { session, view, items, library, room, start }: { session: RoomSession; view: RoomView; items: readonly Item[]; library: Library | null; room: RoomName; start?: readonly string[] }) {
  const [note, setNote] = useState<Note | null>(null);
  const say = useCallback((text: string) => setNote({ in: session.current, text }), [session]);
  const { question, ask } = useQuestion();
  const together = useTogether(root, { session, view, items, library, ask, say, start });
  const drag = useBookDrag(root, { session, view, items, library, viewTop: library ? topOf(library) : 0, say, together });
  const keys = useRoomKeys({ session, view, items, library, ask, dragging: drag.dragging });
  const carpentry = useCarpentry(root, { session, items, room, ask, dragging: drag.dragging });
  return { note, say, question, ask, drag, together, keys, carpentry };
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
  const decor = useDecor(root, { session, ask, shutOthers: () => (shutOthers(), box.open && box.close()), ...haunted });
  if (decor.open && (carpentry.wood || look.shown)) decor.shut();
  const box = useBox(root, { session, library, ask, dragging, otherOpen: !!carpentry.wood || !!look.shown || decor.open, shutOthers: () => (shutOthers(), decor.shut()) });
  return { look, box, decor };
}

/** What stands beside the room: the unpacking box or Decorate while open, else the other panels (which may be shut). */
function Beside({ box, decor, library, drag, picked, children }: { picked: ReadonlySet<string>; box: ReturnType<typeof useBox>; decor: ReturnType<typeof useDecor>; library: Library; drag: ReturnType<typeof useBookDrag>; children: ReactNode }) {
  if (decor.open) return <DecorPanel chosen={library.hangings.find(({ h }) => h.id === decor.chosen)?.h ?? null} standing={library.decorations.find((d) => d.id === decor.chosen) ?? null} pictures={library.pictures} boards={boardsOfWall(library.wall)} moves={decor.panel} haunting={decor.haunting} room={library.wall.room} />;
  if (!box.open) return children;
  return <BoxPanel box={box} things={library.box} unread={library.unread} boards={boardsOfWall(library.wall)} held={drag.held} picked={picked} drag={drag.store} />;
}

/** What the room says after a thing was carried through the door (spec CR5). */
const CARRIED = 'It is in the unpacking box. Drag it to a place here.';

/**
 * The Library and the Crypt, and the door between them (spec CR1), the Choir (spec CH1) and the Summoning (spec SU1),
 * each reached from the rooms on the top line. Walking writes nothing; each room opens afresh.
 */
export function LibraryRoom(props: LibraryRoomProps) {
  const { walk, go, goTo, through, setSeek, called } = useWalk(props.items);
  const { room, arrival, chosen, target, seek } = walk;
  const nav = <RoomsNav here={room} onGo={go} />;
  useWheelZoom();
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
        <RoomScreen key={room} room={room} arrival={arrival} start={chosen} target={target} called={called} onDoor={through} rooms={rooms} {...rest} />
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

type ScreenProps = LibraryRoomProps & { room: RoomName; arrival: string; start?: readonly string[]; target?: string; called: ReadonlySet<string>; onDoor: (arrival?: string, chosen?: readonly string[]) => void; rooms: ReactNode };

function RoomScreen({ room, arrival, start, target, called, onDoor, rooms, items: read, selectedId, onOpen, onClose, onItemsChanged }: ScreenProps) {
  const { session, view } = useRoomSession(read, room);
  const items = useCollection(read, view, onItemsChanged);
  const ref = useRef<HTMLDivElement>(null);
  useFocusBack(ref, selectedId);
  const library = useMemo(() => (view.kind === 'open' ? libraryOf(items, view.parts, room) : null), [items, view, room]);
  const { note, say, question, ask, drag, together, keys, carpentry } = useArranging(ref, { session, view, items, library, room, start });
  useArrival(arrival, { view, say });
  useArriveAt(ref, { ready: !!library, target, called });
  const { thing, choose } = useChosen(library);
  const { look, box, decor } = usePanels(ref, { session, room, library, ask, carpentry, thing, chosen: together.books, selectedId, onClose, dragging: drag.dragging });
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
      onKeyDown={(e) => (e.key === 'Escape' && selectedId ? onClose() : together.onKey(e) || box.onKey(e) || look.onKey(e) || carpentry.onKey(e) || keys.onKey(e))}
    >
      <TopLine
        {...{ session, open, box, decor, rooms, thing, room, together, library, onDoor, carpentry, look }}
        text={said(view, note)}
        intoTheBox={keys.intoTheBox}
        carry={() => void (thing && keys.carry(thing.id).then((went) => went && onDoor(CARRIED)))}
      />
      {open?.failed && <Failed text={open.say} />}
      <div className="library__body">
        <RoomWall library={library} selectedId={selectedId} onOpen={look.opening(onOpen)} onDoor={() => onDoor()} held={drag.held} called={called} picked={together.ids} drag={drag.store} chosen={thing?.id} wood={carpentry.wood} chest={{ open: box.open, onPress: () => box.toggle('crate') }} hanging={{ moves: decor.onWall, scale: decor.scale }} smoke={decor.haunting.on.smoke} />
        <Beside box={box} decor={decor} library={library} drag={drag} picked={together.ids}>
          <SidePanel root={ref} library={library} look={look} carpentry={carpentry} say={say} said={open?.say ?? ''} />
        </Beside>
      </div>
      {question}
    </div>
  );
}
