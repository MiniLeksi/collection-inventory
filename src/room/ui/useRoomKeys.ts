// The Library's keys (package P6, spec M1, M4 and M5): ← → move the book that has the focus, Delete and Backspace put
// it in the unpacking box after asking, Ctrl Z and Ctrl Y undo and redo anywhere on the page while the Library is open.
// The focus stays on a book that moves on in the page by itself: React moves its button without losing it (checked in
// e2e/p6-moving.spec.ts, "pressed past its neighbour").
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Item } from '../../domain/item';
import { libraryHome, type Library } from '../library';
import type { RoomPart } from '../parts';
import { boxQuestion, intoBox, stepAlong } from '../moving';
import type { RoomSession, RoomView } from '../session';
import { writtenOn } from './BookButton';
import { bookCommand, historyCommand, typing } from './roomKeys';

interface Keys {
  session: RoomSession;
  view: RoomView;
  items: readonly Item[];
  library: Library | null;
  confirm: (question: string) => boolean;
}

/** Ctrl Z and Ctrl Y on the whole page, except while typing in a field. */
function useHistoryKeys(session: RoomSession) {
  useEffect(() => {
    const onKey = (e: globalThis.KeyboardEvent) => {
      const command = e.defaultPrevented || typing(e.target) ? null : historyCommand(e);
      if (!command) return;
      e.preventDefault();
      void (command === 'undo' ? session.undo() : session.redo());
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [session]);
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

/** The key handler for the books. */
export function useRoomKeys({ session, view, items, library, confirm }: Keys) {
  const { run, busy } = useQueue();
  useHistoryKeys(session);
  const intoTheBox = (id: string, parts: readonly RoomPart[]) => {
    const thing = library?.things.find((t) => t.id === id);
    const question = thing && boxQuestion(libraryHome(items, parts).shown, { id, name: writtenOn(thing) });
    if (!question || confirm(question)) run(session.act(intoBox(id)));
  };
  return (e: KeyboardEvent<HTMLDivElement>) => {
    const id = (e.target as HTMLElement).dataset?.book;
    const command = bookCommand(e);
    if (!id || !command || view.kind !== 'open') return;
    e.preventDefault();
    if (e.repeat && busy()) return;
    if (command.kind === 'step') run(session.act(stepAlong({ id, d: command.d, held: e.repeat })));
    else intoTheBox(id, view.parts);
  };
}
