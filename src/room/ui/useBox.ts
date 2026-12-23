// The unpacking box on screen (package P9, spec U2 to U6): whether it is open, which thing is looked at, and what the
// owner does with the things in it. Every change goes through the same session as the rest of the room
// (room/session.ts). Only one panel beside the room is open at a time.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { Act } from '../editing';
import type { Library } from '../library';
import type { RoomSession } from '../session';
import { stackOf, stacksOf } from '../stacks';
import { deleteFromBox, stepInBox } from '../unpacking';
import { writtenOn } from './BookButton';
import type { Question } from './RoomQuestion';
import { bookCommand } from './roomKeys';

export interface BoxDeps {
  session: RoomSession;
  library: Library | null;
  ask: (question: Question) => Promise<boolean>;
  dragging: () => boolean;
  /** Another panel beside the room is open: then the box is not. */
  otherOpen: boolean;
  /** Shuts the other panels, when the box opens. */
  shutOthers: () => void;
}

/** Where the box was opened from, so the focus can go back there. */
export type From = 'bar' | 'crate';

/** Where the focus goes after something left the box: a thing or a stack in it, or the panel's heading (''). */
interface Focus {
  id: string;
  /** The first thing of a stack: with no series left to stack, the box shows its things one by one. */
  first?: string;
  /** Unless this stack is still there (some of it did not fit): then the focus stays where it is. */
  unless?: string;
}

const selector = (id: string, first = id) => (id ? `[data-stack="${CSS.escape(id)}"], [data-box="${CSS.escape(first)}"]` : '#box-title');

/** Moves the focus once the room has been drawn again. */
function useFocusAfter(root: RefObject<HTMLElement | null>) {
  const [focus, setFocus] = useState<Focus | null>(null);
  useEffect(() => {
    if (!focus || (focus.unless && root.current?.querySelector(selector(focus.unless)))) return;
    root.current?.querySelector<HTMLElement>(selector(focus.id, focus.first))?.focus();
  }, [root, focus]);
  return setFocus;
}

/** Whether the box is open, and which of its things the card shows. */
function useOpen(root: RefObject<HTMLElement | null>, { otherOpen, shutOthers }: BoxDeps) {
  const [from, setFrom] = useState<From | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  if (from && otherOpen) setFrom(null); // choosing wood or a book's look shuts the box for good
  const close = () => {
    setFrom(null);
    root.current?.querySelector<HTMLElement>(from === 'crate' ? '[data-crate]' : '[data-unpack]')?.focus();
  };
  const toggle = (opener: From) => {
    if (from) return close();
    shutOthers();
    setChosen(null);
    setFrom(opener);
  };
  return { open: !!from && !otherOpen, chosen, setChosen, toggle, close };
}

/** The thing beside this one, for the focus when this one leaves the box; '' when it is the only one. */
const neighbour = (box: ReadonlyArray<{ id: string }>, id: string) => {
  const at = box.findIndex((t) => t.id === id);
  return box[at + 1]?.id ?? box[at - 1]?.id ?? '';
};

/** One place earlier or later, and Delete (which asks first), on the session. */
function useMoves({ session, library, ask }: BoxDeps, setFocus: (focus: Focus) => void) {
  const busy = useRef(false);
  const box = library?.box ?? [];
  // The focus stays where it was: React puts it back on what it moves.
  const step = async (id: string, d: 1 | -1) => {
    if (busy.current) return; // a held key waits for the last step
    busy.current = true;
    await session.act(stepInBox({ id, d, among: box.map((t) => t.id) })).finally(() => (busy.current = false));
  };
  const remove = async (id: string) => {
    const thing = box.find((t) => t.id === id);
    if (!thing) return;
    const name = writtenOn(thing);
    if (!(await ask({ text: `Delete ${name}? It leaves your collection.`, yes: 'Delete', no: 'Keep it', safe: true }))) return;
    const next = neighbour(box, id);
    const said = await session.act(deleteFromBox({ id, name }), { items: [id] });
    if (said.changed) setFocus({ id: next });
  };
  /** Out of the box onto a shelf: the focus moves to the thing beside it when it left. */
  const out = async (ids: readonly string[], act: Act) => {
    const next = ids.length === 1 ? neighbour(box, ids[0]!) : '';
    const said = await session.act(act);
    if (said.changed) setFocus({ id: next });
    return said;
  };
  /** The same for a whole series (spec U10). */
  const outStack = async (id: string, act: Act) => {
    const stacks = stacksOf(box);
    const next = neighbour(stacks, id);
    const said = await session.act(act);
    if (said.changed) setFocus({ id: next, first: stacks.find((s) => s.id === next)?.things[0]!.id, unless: id });
    return said;
  };
  return { step, remove, out, outStack };
}

/** ← → and Delete on a thing in the box. True when the key was the box's own. */
function thingKey(e: KeyboardEvent<HTMLElement>, moves: ReturnType<typeof useMoves>): boolean {
  const id = (e.target as HTMLElement).dataset?.box;
  const command = id ? bookCommand(e) : null;
  if (!id || !command || command.kind === 'look') return false;
  e.preventDefault();
  if (command.kind === 'step') void moves.step(id, command.d);
  else if (!e.repeat) void moves.remove(id);
  return true;
}

export function useBox(root: RefObject<HTMLElement | null>, deps: BoxDeps) {
  const state = useOpen(root, deps);
  const setFocus = useFocusAfter(root);
  const moves = useMoves(deps, setFocus);
  const { chosen, setChosen } = state;
  const card = state.open ? (deps.library?.box.find((t) => t.id === chosen) ?? null) : null;
  const looking = !!card || (state.open && !!chosen && !!stackOf(deps.library?.box ?? [], chosen));
  const shutCard = useCallback(() => {
    setChosen(null);
    if (chosen) setFocus({ id: chosen });
  }, [chosen, setChosen, setFocus]);
  /** The keys of the box: those of a thing in it, and Esc (the card first, then the box). True when used. */
  const onKey = (e: KeyboardEvent<HTMLElement>): boolean => {
    if (!state.open || deps.dragging()) return false;
    if (e.key !== 'Escape') return thingKey(e, moves);
    if (looking) shutCard();
    else state.close();
    return true;
  };
  return { ...state, ...moves, card, shutCard, onKey };
}
