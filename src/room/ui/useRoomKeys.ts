// The Library's keys (package P6, spec M1, M4, M5 and M12): ← → move the book that has the focus, Delete and Backspace
// put it in the unpacking box after asking (the room's own question), Ctrl Z and Ctrl Y undo and redo anywhere on the
// page while the Library is open. While a book is carried by the pointer, the keys move nothing.
// The focus stays on a book that moves on in the page by itself: React moves its button without losing it (checked in
// e2e/p6-moving.spec.ts, "pressed past its neighbour").
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Item } from '../../domain/item';
import { libraryHome, type Library } from '../library';
import { boxQuestion, intoBox, stepAlong } from '../moving';
import type { RoomSession, RoomView } from '../session';
import { writtenOn } from './BookButton';
import type { Question } from './RoomQuestion';
import { bookCommand, historyCommand, typing } from './roomKeys';

interface Keys {
  session: RoomSession;
  view: RoomView;
  items: readonly Item[];
  library: Library | null;
  ask: (question: Question) => Promise<boolean>;
  /** True while a book is carried by the pointer; the same function on every render. */
  dragging: () => boolean;
}

/** Ctrl Z and Ctrl Y on the whole page, except while typing in a field or carrying a book. */
export function useHistoryKeys(session: RoomSession, dragging: () => boolean) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const command = e.defaultPrevented || typing(e.target) || dragging() ? null : historyCommand(e);
      if (!command) return;
      e.preventDefault();
      void (command === 'undo' ? session.undo() : session.redo());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session, dragging]);
}

/** A held key waits for the last step, so the book stops when the key is let go. */
function useQueue() {
  const pending = useRef(0);
  const run = (job: Promise<unknown>) => {
    pending.current++;
    void job.finally(() => pending.current--);
  };
  return { run, busy: () => pending.current > 0 };
}

/** What the screen calls a book or a decoration. */
function nameOf(library: Library | null, id: string): string | undefined {
  const thing = library?.things.find((t) => t.id === id);
  return thing ? writtenOn(thing) : library?.decorations.find((d) => d.id === id)?.name;
}

/** Into the unpacking box, asking first when it (or what lies on it) is something the owner has. True when it went in. */
async function askAndBox({ session, view, items, library, ask }: Omit<Keys, 'dragging'>, id: string): Promise<boolean> {
  if (view.kind !== 'open') return false;
  const name = nameOf(library, id);
  const question = name && boxQuestion(libraryHome(items, view.parts, library!.wall.room).shown, { id, name });
  if (question && !(await ask({ text: question }))) return false;
  return (await session.act(intoBox(id))).changed;
}

/** The book or decoration the key was pressed on. */
const thingAt = (el: HTMLElement) => el.dataset?.book ?? el.dataset?.deco;

/** The key handler for the books, and putting a book in the box (for the button too). */
export function useRoomKeys(keys: Keys) {
  const { session, view, dragging } = keys;
  const { run, busy } = useQueue();
  useHistoryKeys(session, dragging);
  const intoTheBox = (id: string) => run(askAndBox(keys, id));
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const id = thingAt(e.target as HTMLElement);
    const command = bookCommand(e);
    if (!id || !command || view.kind !== 'open' || dragging()) return;
    e.preventDefault();
    if (e.repeat && busy()) return;
    if (command.kind === 'step') run(session.act(stepAlong({ id, d: command.d, held: e.repeat })));
    else if (command.kind === 'box') intoTheBox(id); // L, the book's panel, is BookLook's
  };
  /** Into the box to be taken through the door (spec CR5): resolves to whether it went in. */
  const carry = (id: string) => askAndBox(keys, id);
  return { onKey, intoTheBox, carry };
}
