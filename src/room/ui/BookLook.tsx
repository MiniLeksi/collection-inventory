// The look panel on screen (package P8, spec K1 to K9; a figure's or a Pop's: FP1), joined to the room: opened from the
// bar or with L, it shows the chosen book beside the room, in place of the Carpentry panel; with several chosen it shows
// all of them (K13, FP7). Every change goes through the same session as the rest of the room (room/session.ts).
import { useState, type KeyboardEvent, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { bookPanel, hasBookLook } from '../bookPanel';
import { dyeables } from '../dye';
import { figurePanel } from '../figurePanel';
import { groupPanel, type ChosenBooks } from '../groupPanel';
import { thingOfItem } from '../itemThings';
import type { Library, LibraryThing } from '../library';
import { boardsOfWall } from '../wall';
import { writtenOn } from './BookButton';
import { Carpentry, type useCarpentry } from './LibraryWood';
import { seatOf, shapeOf } from './photoShapes';
import { bookCommand } from './roomKeys';
import { WoodPanel } from './WoodPanel';

interface Deps {
  /** The book chosen for the bar's buttons: the panel shows it. */
  thing: LibraryThing | null;
  /** While any are chosen, those among them that have a look (null when none has): the panel shows them instead. */
  chosen?: ChosenBooks | null;
  selectedId?: string;
  onClose: () => void;
  carpentry: ReturnType<typeof useCarpentry>;
  dragging: () => boolean;
}

/** Where the panel was opened from, so the focus can go back there. */
type From = 'bar' | 'book';

/** What the panel shows: one book, or all that are chosen. */
export type Shown = { one: LibraryThing } | { all: ChosenBooks };

/** One chosen on a shelf is that book; else all that are chosen; with none chosen, the book pressed last. */
function shownOf({ thing, chosen }: Pick<Deps, 'thing' | 'chosen'>): Shown | null {
  if (chosen === undefined) return thing ? { one: thing } : null;
  if (!chosen) return null;
  const one = chosen.shelved.length === 1 && !chosen.boxed.length;
  return one ? { one: chosen.last } : { all: chosen };
}

/** Whether the panel is open and for which books, the way to open it from the list above the room, and the keys that open and shut it. */
export function useBookLook(root: RefObject<HTMLDivElement | null>, { thing, chosen, selectedId, onClose, carpentry, dragging }: Deps) {
  const [from, setFrom] = useState<From | null>(null);
  const could = shownOf({ thing, chosen });
  const shown = from ? could : null;
  // One panel at a time: choosing wood, or a thing that has no look, shuts this one for good.
  if (from && (carpentry.wood || !shown)) setFrom(null);
  const open = (opened: From) => {
    carpentry.setWood(null);
    if (selectedId) onClose(); // the details would leave no room for it
    setFrom(opened);
  };
  const close = () => {
    setFrom(null);
    const at = (selector: string) => root.current?.querySelector<HTMLElement>(selector);
    ((from === 'book' && at(`[data-book="${CSS.escape(thing?.id ?? '')}"]`)) || at('[data-this]'))?.focus();
  };
  /** Pressed on this one, L opens the panel for all that are chosen, else for this one. */
  const couldFrom = (id: string) => !!could && (!!chosen || thing?.id === id);
  /** Esc shuts it from anywhere in the Library (the focus stays); L on a book opens it. True when the key was its own. */
  const onKey = (e: KeyboardEvent<HTMLElement>): boolean => {
    if (e.key === 'Escape' && from) {
      setFrom(null);
      return true;
    }
    const id = (e.target as HTMLElement).dataset?.book;
    if (bookCommand(e)?.kind !== 'look' || !id || dragging()) return false;
    e.preventDefault();
    if (couldFrom(id)) open('book');
    return true;
  };
  /** While the panel is open, a press on a book chooses it and opens no details (spec K1). */
  const opening = (details: (item: Item) => void) => (shown ? () => {} : details);
  const shut = () => setFrom(null);
  return { shown, onLook: could ? () => open('bar') : undefined, close, shut, onKey, opening };
}

interface Props {
  root: RefObject<HTMLDivElement | null>;
  library: Library;
  look: ReturnType<typeof useBookLook>;
  carpentry: ReturnType<typeof useCarpentry>;
  say: (text: string) => void;
  /** What the room said last. */
  said: string;
}

/** The panel beside the room: the book's while it is open, else the Carpentry panel (which may be shut). */
export function SidePanel({ root, library, look, carpentry, say, said }: Props) {
  const { shown } = look;
  if (!shown) return <Carpentry root={root} library={library} carpentry={carpentry} />;
  const common = { takeFocus: true, run: carpentry.run, say, choose: () => {}, onClose: look.close };
  const chosen = 'all' in shown ? shown.all : { shelved: [shown.one], boxed: [], last: shown.one, others: 0 };
  if (!hasBookLook(chosen.last)) {
    const panel = figurePanel(chosen, { name: writtenOn(chosen.last), boards: boardsOfWall(library.wall), ratioOf: shapeOf, seatOf });
    return <WoodPanel panel={panel} shown={'all' in shown ? 'chosen' : `figure:${shown.one.id}`} {...common} />;
  }
  if ('all' in shown) return <WoodPanel panel={groupPanel(shown.all)} shown="chosen" {...common} />;
  const thing = shown.one;
  const kit = { base: thingOfItem(thing.item), name: writtenOn(thing), boards: boardsOfWall(library.wall), dye: dyeables(thing, library), say: said };
  return <WoodPanel panel={bookPanel(thing, kit)} shown={`book:${thing.id}`} {...common} />;
}
