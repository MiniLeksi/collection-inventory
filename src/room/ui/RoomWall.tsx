// The room's wall as the Library draws it (split from LibraryRoom.tsx): the built-in things, the bookcases and books,
// what hangs and what stands, the chest and the door, and the haunting over them.
import { useMemo } from 'react';
import type { Item } from '../../domain/item';
import { crateOf } from '../aim';
import { shapeOf } from '../bookcase';
import type { Library } from '../library';
import type { WoodRef } from '../woodPanel';
import { FLOOR } from '../wall';
import { BookButton } from './BookButton';
import { BookcaseArt } from './BookcaseArt';
import { DecoDefs, Decorations } from './Decorations';
import { DragLayer } from './DragLayer';
import type { DragStore } from './dragShow';
import { GlassDoors } from './GlassDoors';
import { HangDefs } from './HangArt';
import { Hangings, type HangingMoves } from './Hangings';
import { Bats, Dust, Glass } from './Haunt';
import { bookcaseChosen } from './LibraryWood';
import { RoomStage } from './RoomStage';
import { Chest, Door, DOOR, Scenery } from './Scenery';
import { useSteady } from './useCollection';
import { Plate, ShelfButton } from './WoodButtons';
import { inReadingOrder } from './woodOrder';
import './room.css';

const books = (n: number) => `${n} ${n === 1 ? 'book' : 'books'} on the shelves`;
const figures = (n: number) => `${n} ${n === 1 ? 'figure or Pop' : 'figures and Pops'} on the shelves`;

export function summary({ things, boxed, wall }: Library): string {
  const crypt = wall.room === 'crypt';
  if (!things.length && !boxed) return crypt ? 'Your figures and Funko Pops will stand here.' : 'Your manga and books will stand here.';
  const count = (crypt ? figures : books)(things.length);
  return boxed ? `${count} · ${boxed} waiting in the unpacking box` : count;
}

/** The highest point to show: the ceiling side of the tallest bookcase or pile, or what hangs on the wall. */
export function topOf({ wall, things, hangings }: Library): number {
  return Math.floor(Math.min(0, ...wall.bookcases.map((c) => shapeOf(c).up + 14), ...things.map((t) => t.box.y - 20), ...hangings.filter(({ h }) => !h.on).map(({ top }) => top - 10)));
}

export interface RoomProps {
  library: Library;
  selectedId?: string;
  onOpen: (item: Item) => void;
  onDoor: () => void;
  /** The book being carried and what lies on it: drawn faint in their places. */
  held: ReadonlySet<string>;
  /** Those called in the Summoning: they glow (spec SU6). */
  called: ReadonlySet<string>;
  /** Those chosen to move together (spec MT1). */
  picked: ReadonlySet<string>;
  drag: DragStore;
  /** The thing the keys and buttons act on, and so the glass cabinet to open (spec W16). */
  chosen?: string;
  /** The wood chosen for the Carpentry panel: its plate or shelf is shown as chosen. */
  wood: WoodRef | null;
  /** The unpacking box: whether it is open, and what pressing the chest does. */
  chest: { open: boolean; onPress: () => void };
  /** Choosing, dragging and putting away what hangs on the wall (package P13b). */
  hanging: { moves: HangingMoves; scale: () => number };
  smoke: boolean;
}

type WoodProps = Pick<RoomProps, 'library' | 'selectedId' | 'held' | 'called' | 'picked' | 'wood' | 'onOpen'> & { viewTop: number };

/** The bookcases near the window, then what Tab goes through in reading order: plates, shelves and the books. */
function Wood({ library, viewTop, selectedId, held, called, picked, wood, onOpen: open }: WoodProps) {
  const stops = useMemo(() => inReadingOrder({ things: library.things, bookcases: library.wall.bookcases, shelves: library.wall.shelves }), [library]);
  const inCase = bookcaseChosen(wood);
  const shelf = wood?.kind === 'shelf' ? wood.id : undefined;
  return (
    <>
      {library.wall.bookcases.map((c) => (
        <BookcaseArt key={c.id} bookcase={c} viewTop={viewTop} />
      ))}
      {stops.map((stop) => {
        if (stop.kind === 'bookcase') return <Plate key={`plate:${stop.bookcase.id}`} bookcase={stop.bookcase} viewTop={viewTop} chosen={stop.bookcase.id === inCase} />;
        if (stop.kind === 'shelf') return <ShelfButton key={`shelf:${stop.shelf.id}`} shelf={stop.shelf} viewTop={viewTop} chosen={stop.shelf.id === shelf} />;
        const t = stop.thing;
        return <BookButton key={t.id} thing={t} viewTop={viewTop} selected={t.id === selectedId} held={held.has(t.id)} called={called.has(t.id)} picked={picked.has(t.id)} onOpen={open} />;
      })}
    </>
  );
}

export function RoomWall({ library, selectedId, onOpen, onDoor, held, called, picked, drag, chosen, wood, chest, hanging, smoke }: RoomProps) {
  const viewTop = topOf(library);
  const end = library.width;
  const open = useSteady(onOpen);
  const door = useSteady(onDoor);
  return (
    <RoomStage width={end + DOOR} height={FLOOR + 32 - viewTop} name={library.wall.room === 'lib' ? 'The Library' : 'The Crypt'}>
      <div className="room__dado" style={{ top: 420 - viewTop }} />
      <div className="room__floor" style={{ top: 790 - viewTop }} />
      <Scenery wall={library.wall} viewTop={viewTop} />
      <HangDefs />
      <DecoDefs />
      <Glass room={library.wall.room} bay={library.wall.built.bay} top={-viewTop} />
      <Hangings drawn={library.hangings} stuck={false} viewTop={viewTop} {...hanging} />
      <Wood library={library} viewTop={viewTop} {...{ selectedId, held, called, picked, wood }} onOpen={open} />
      <Decorations decorations={library.decorations} viewTop={viewTop} chosen={hanging.moves.chosen} smoke={smoke} onChoose={hanging.moves.onChoose} />
      <GlassDoors library={library} viewTop={viewTop} chosen={[chosen, hanging.moves.chosen]} wood={wood} boxOpen={chest.open} drag={drag} />
      <Chest wall={library.wall} viewTop={viewTop} waiting={library.boxed} open={chest.open} onPress={chest.onPress} />
      <Hangings drawn={library.hangings} stuck viewTop={viewTop} {...hanging} />
      <Door to={library.wall.room === 'lib' ? 'Crypt' : 'Library'} end={end} viewTop={viewTop} onOpen={door} />
      <DragLayer store={drag} viewTop={viewTop} crate={crateOf(library.wall)} />
      <Dust room={library.wall.room} />
      <Bats />
    </RoomStage>
  );
}
