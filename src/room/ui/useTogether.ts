// Choosing several things and what is done with all of them (spec MT1 to MT8, decision 199): which are chosen, a press
// that adds one or takes it out again, the keys, and the moves of the bar above the room (TogetherBar.tsx). Dragging
// them is useBookDrag's, with heldTogether.ts; the rules are room/together.ts.
import { useMemo, useState, type KeyboardEvent, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import type { Act, Said } from '../editing';
import { chosenBooks } from '../groupPanel';
import { libraryHome, type Library } from '../library';
import type { RoomSession, RoomView } from '../session';
import { packTogether, putTogether, togetherQuestion, upTo } from '../together';
import type { Question } from './RoomQuestion';
import { bookCommand } from './roomKeys';

export const USE_THE_BAR = 'Several are chosen: drag one of them, or choose a shelf for them above the room.';
export const IN_BOX_ALREADY = 'They are in the unpacking box already.';

interface Deps {
  session: RoomSession;
  view: RoomView;
  items: readonly Item[];
  library: Library | null;
  ask: (question: Question) => Promise<boolean>;
  say: (text: string) => void;
  /** Chosen in the other room and carried here (spec MT8). */
  start?: readonly string[];
}

/** The keys held while a thing was pressed. */
export interface PressKeys {
  add: boolean;
  upTo: boolean;
}

/** What is chosen: null while not choosing. Those no longer in the room or the box are left out. */
function useChoice(library: Library | null, start: readonly string[] = []) {
  const [chosen, setChosen] = useState<readonly string[] | null>(start.length ? start : null);
  const here = useMemo(() => new Set([...(library?.things ?? []), ...(library?.box ?? [])].map((t) => t.id)), [library]);
  const ids = useMemo(() => new Set((chosen ?? []).filter((id) => here.has(id))), [chosen, here]);
  /** A press on a thing: true when it was for choosing, and so opens nothing. */
  const press = (id: string, keys: PressKeys): boolean => {
    if (!library || !here.has(id) || !(chosen || keys.add || keys.upTo)) return false;
    // On what is chosen at that moment, not as last drawn: a quick second press must not lose the first.
    setChosen((was) => {
      const now = (was ?? []).filter((k) => here.has(k));
      const others = now.filter((k) => k !== id);
      if (keys.upTo) return [...new Set([...others, ...upTo(library, now.at(-1), id).filter((k) => k !== id), id])];
      return now.includes(id) ? others : [...others, id];
    });
    return true;
  };
  return { on: !!chosen, ids, press, setChosen };
}

/** Into the box, asking first, once for all; true when they are all in it. */
async function askAndPack({ session, view, items, library, ask }: Deps, ids: readonly string[]): Promise<Said | null> {
  if (view.kind !== 'open' || !library) return null;
  const text = togetherQuestion(libraryHome(items, view.parts, library.wall.room).shown, ids);
  if (text && !(await ask({ text, yes: 'Put them in', no: 'Keep them here' }))) return null;
  return session.act(packTogether({ ids }));
}

/** Whether a key was pressed on a thing, on a shelf or in the box. */
const onThing = (el: HTMLElement) => !!(el.dataset?.book ?? el.dataset?.box);

export function useTogether(root: RefObject<HTMLElement | null>, deps: Deps) {
  const { on, ids, press, setChosen } = useChoice(deps.library, deps.start);
  const list = [...ids];
  const books = useMemo(() => (ids.size ? chosenBooks(deps.library, ids) : undefined), [deps.library, ids]);
  /** Choosing ends; a button of the bar that goes away leaves the focus on the one that starts it. */
  const end = () => {
    const el = root.current;
    if (el?.querySelector('.arrange')?.contains(document.activeElement)) el.querySelector<HTMLElement>('[data-several]')?.focus();
    setChosen(null);
  };
  const run = async (act: Act) => {
    const said = await deps.session.act(act);
    if (said.changed) end();
  };
  const pack = async () => {
    const said = await askAndPack(deps, list);
    if (said?.changed) end();
    else if (said && !said.say) deps.say(IN_BOX_ALREADY);
  };
  /** Into the box to be taken through the door: true when they may go. */
  const carry = async (): Promise<boolean> => {
    const said = await askAndPack(deps, list);
    return !!said && (said.changed || !said.say);
  };
  /** Esc ends choosing; with some chosen, Delete puts all in the box and the arrows move none alone. True when used. */
  const onKey = (e: KeyboardEvent<HTMLElement>): boolean => {
    if (!on) return false;
    if (e.key === 'Escape') {
      end();
      return true;
    }
    const command = ids.size && onThing(e.target as HTMLElement) ? bookCommand(e) : null;
    if (!command || command.kind === 'look') return false;
    e.preventDefault();
    if (command.kind === 'step') deps.say(USE_THE_BAR);
    else if (!e.repeat) void pack();
    return true;
  };
  const toggle = (first?: string) => (on ? end() : setChosen(first ? [first] : []));
  return { on, ids, books, press, end, toggle, onKey, carry, pack, put: (board: string) => run(putTogether({ ids: list, board })) };
}
