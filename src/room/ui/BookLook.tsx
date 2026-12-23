// The book panel on screen (package P8, spec K1 to K9), joined to the room: opened from the bar or with L, it shows the
// chosen book beside the room, in place of the Carpentry panel. Every change goes through the same session as the rest
// of the room (room/session.ts).
import { useState, type KeyboardEvent, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { bookPanel, hasBookLook } from '../bookPanel';
import { dyeables } from '../dye';
import { thingOfItem } from '../itemThings';
import type { Library, LibraryThing } from '../library';
import { boardsOfWall } from '../wall';
import { writtenOn } from './BookButton';
import { Carpentry, type useCarpentry } from './LibraryWood';
import { bookCommand } from './roomKeys';
import { WoodPanel } from './WoodPanel';

interface Deps {
  /** The book chosen for the bar's buttons: the panel shows it. */
  thing: LibraryThing | null;
  selectedId?: string;
  onClose: () => void;
  carpentry: ReturnType<typeof useCarpentry>;
  dragging: () => boolean;
}

/** Where the panel was opened from, so the focus can go back there. */
type From = 'bar' | 'book';

/** Whether the panel is open and for which book, its button on the bar, and the keys that open and shut it. */
export function useBookLook(root: RefObject<HTMLDivElement | null>, { thing, selectedId, onClose, carpentry, dragging }: Deps) {
  const [from, setFrom] = useState<From | null>(null);
  const book = thing && hasBookLook(thing) ? thing : null;
  const shown = from ? book : null;
  // One panel at a time: choosing wood, or a thing that has no look, shuts this one for good.
  if (from && (carpentry.wood || !shown)) setFrom(null);
  const open = (opened: From) => {
    carpentry.setWood(null);
    if (selectedId) onClose(); // the details would leave no room for it
    setFrom(opened);
  };
  const close = () => {
    setFrom(null);
    root.current?.querySelector<HTMLElement>(from === 'bar' ? '[data-look]' : `[data-book="${CSS.escape(shown?.id ?? '')}"]`)?.focus();
  };
  /** Esc shuts it from anywhere in the Library (the focus stays); L on a book opens it. True when the key was its own. */
  const onKey = (e: KeyboardEvent<HTMLElement>): boolean => {
    if (e.key === 'Escape' && from) {
      setFrom(null);
      return true;
    }
    const id = (e.target as HTMLElement).dataset?.book;
    if (bookCommand(e)?.kind !== 'look' || !id || dragging()) return false;
    e.preventDefault();
    if (book?.id === id) open('book');
    return true;
  };
  /** While the panel is open, a press on a book chooses it and opens no details (spec K1). */
  const opening = (details: (item: Item) => void) => (shown ? () => {} : details);
  const shut = () => setFrom(null);
  return { thing: shown, button: book ? { open: !!shown, onLook: () => open('bar') } : undefined, close, shut, onKey, opening };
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
  const thing = look.thing;
  if (!thing) return <Carpentry root={root} library={library} carpentry={carpentry} />;
  const kit = { base: thingOfItem(thing.item), name: writtenOn(thing), boards: boardsOfWall(library.wall), dye: dyeables(thing, library), say: said };
  return <WoodPanel panel={bookPanel(thing, kit)} shown={`book:${thing.id}`} takeFocus run={carpentry.run} say={say} choose={() => {}} onClose={look.close} />;
}
