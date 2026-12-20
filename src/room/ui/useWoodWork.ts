// The Carpentry panel's state and the way every piece of carpentry is made on screen (package P7a, spec W1, W7 to
// W9): which wood is chosen, the divider wished for, and `run`, which makes an action through the session, asks the
// room's own question when the rules ask first, and makes it again with the question agreed to. Also the keys on a
// bookcase's plate and a wall shelf.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { moveWallShelf, putAwayWallShelf, stepTheBookcase, takeAwayBookcase } from '../carpenter';
import type { Wish } from '../carpentry';
import type { Act, Said } from '../editing';
import { libraryOf } from '../library';
import type { RoomName } from '../wall';
import type { RoomSession } from '../session';
import { refOf, type WoodRef } from '../woodPanel';
import type { Question } from './RoomQuestion';
import { woodCommand } from './roomKeys';

/** How many times in a row the room asks again when the room changed while the owner answered (a sync). */
const MOST_ASKS = 3;

/** An action to make: given the question the owner agreed to, when it asked first. */
export type Make = (agreed?: string) => Act;

interface Kit {
  session: RoomSession;
  items: readonly Item[];
  room: RoomName;
  ask: (q: Question) => Promise<boolean>;
}

const bookcaseOfRef = (ref: WoodRef | null) => (ref?.kind === 'row' || ref?.kind === 'divider' ? ref.bookcase : ref?.kind === 'bookcase' ? ref.id : undefined);

/** The action made through the session, asking first where the rules ask (spec W8). Resolves to what was said last. */
async function madeAsked({ session, ask }: Kit, make: Make): Promise<Said> {
  let said = await session.act(make());
  for (let i = 0; said.ask && i < MOST_ASKS; i++) {
    const q = said.ask;
    if (!(await ask({ text: q.question, yes: q.yes, no: q.no }))) return { ...said, ask: undefined };
    said = await session.act(make(q.question));
  }
  return said;
}

/** The wood chosen, the wish, and `run`. A new bookcase or wall shelf is chosen and brought into view. */
export function useWoodWork(kit: Kit) {
  const { session, items, ask, room } = kit;
  const [wood, setWood] = useState<WoodRef | null>(null);
  const [wish, setWish] = useState<Wish | null>(null);
  const toShowRef = useRef<string | null>(null);
  const run = useCallback(
    async (make: Make): Promise<Said> => {
      const said = await madeAsked({ session, items, room, ask }, make);
      if (said.wish !== undefined) setWish(said.wish);
      else if (said.changed) setWish(null);
      const view = session.current;
      if (said.made && view.kind === 'open') {
        const wall = libraryOf(items, view.parts, room).wall;
        setWood((now) => now && (refOf(wall, { made: said.made!, within: bookcaseOfRef(now) }) ?? now)); // a panel closed while saving stays closed (B-021)
        if (wall.bookcases.some((c) => c.id === said.made) || wall.shelves.some((b) => b.id === said.made)) toShowRef.current = said.made;
      }
      return said;
    },
    [session, items, room, ask],
  );
  return { wood, setWood, wish, run, toShowRef };
}

/** After a new bookcase or wall shelf is drawn, its button gets the focus, which walks the room to it. */
export function useShowMade(root: RefObject<HTMLElement | null>, toShowRef: RefObject<string | null>) {
  useEffect(() => {
    const id = toShowRef.current;
    const el = id ? root.current?.querySelector<HTMLElement>(`[data-bookcase="${CSS.escape(id)}"], [data-shelf="${CSS.escape(id)}"]`) : null;
    if (!el) return;
    toShowRef.current = null;
    el.focus();
  });
}

/** Busy while a key's change is being saved: a held key waits for it, so the wood stops when the key is let go. */
function useBusy() {
  const pending = useRef(0);
  const track = (job: Promise<unknown>) => {
    pending.current++;
    void job.finally(() => pending.current--);
  };
  return { track, busy: () => pending.current > 0 };
}

/** The action a key makes on a bookcase or a wall shelf, or null when the key is not the wood's. */
function woodKeyAct(e: KeyboardEvent<HTMLElement>): Make | null {
  const { bookcase, shelf } = (e.target as HTMLElement).dataset ?? {};
  const command = bookcase || shelf ? woodCommand(e) : null;
  if (!command) return null;
  if (bookcase) {
    if (command.kind === 'away') return (agreed) => takeAwayBookcase({ id: bookcase, agreed });
    return command.dx ? () => stepTheBookcase({ id: bookcase, dx: command.dx, held: e.repeat }) : null; // ↑ ↓ move no bookcase
  }
  const id = shelf!; // a wall shelf: `bookcase || shelf` above
  return command.kind === 'away' ? () => putAwayWallShelf({ id }) : () => moveWallShelf({ id, dx: command.dx, dy: command.dy });
}

/** The keys on a bookcase's plate and a wall shelf (spec W7). True when the press was the wood's. */
export function useWoodKeys(run: (make: Make) => Promise<Said>, dragging: () => boolean) {
  const { track, busy } = useBusy();
  return (e: KeyboardEvent<HTMLElement>): boolean => {
    const make = dragging() ? null : woodKeyAct(e);
    if (!make) return false;
    e.preventDefault();
    if (!(e.repeat && busy())) track(run(make));
    return true;
  };
}
