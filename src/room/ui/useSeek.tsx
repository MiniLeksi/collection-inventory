// Where the owner is among the rooms, and the name called in the Summoning that goes along (package P12, spec SU6):
// every room says what is looked for, with Clear, until it is cleared or the Summoning is entered again.
import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { calledIds } from '../summoning';
import type { Place } from './RoomsNav';

export interface Walk {
  room: Place;
  /** What a thing carried through the door is told on arriving. */
  arrival: string;
  /** Those carried through the door together: still chosen there (spec MT8). */
  chosen?: readonly string[];
  /** The name called in the Summoning; empty when nothing is looked for. */
  seek: string;
  /** The thing to go to on arriving. */
  target?: string;
}

const NONE: ReadonlySet<string> = new Set();

export function useWalk(items: readonly Item[]) {
  const [walk, setWalk] = useState<Walk>({ room: 'lib', arrival: '', seek: '' });
  const go = useCallback((room: Place) => setWalk((w) => ({ room, arrival: '', seek: room === 'hall' ? '' : w.seek })), []);
  const goTo = useCallback((room: Place, target: string) => setWalk((w) => ({ room, arrival: '', seek: w.seek, target })), []);
  const through = useCallback((arrival = '', chosen?: readonly string[]) => setWalk((w) => ({ room: w.room === 'lib' ? 'crypt' : 'lib', arrival, chosen, seek: w.seek })), []);
  const setSeek = useCallback((seek: string) => setWalk((w) => ({ ...w, seek })), []);
  const called = useMemo(() => (walk.seek && walk.room !== 'hall' ? calledIds(items, walk.seek) : NONE), [items, walk.seek, walk.room]);
  return { walk, go, goTo, through, setSeek, called };
}

/** What is looked for, beside the rooms. */
export function LookingFor({ seek, onClear }: { seek: string; onClear: () => void }) {
  return (
    <p className="rooms__seek">
      <span>Looking for “{seek}”</span>
      <button type="button" className="button button--secondary" onClick={onClear}>
        Clear
      </button>
    </p>
  );
}

const find = (root: HTMLElement | null, id: string) => [...(root?.querySelectorAll<HTMLElement>('[data-book]') ?? [])].find((b) => b.dataset.book === id);

/**
 * On arriving in the Library or the Crypt: the thing gone to gets the focus, which brings it into view; else the
 * first thing looked for is brought into view. Once, as soon as the room is drawn.
 */
export function useArriveAt(root: RefObject<HTMLDivElement | null>, { ready, target, called }: { ready: boolean; target?: string; called: ReadonlySet<string> }) {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!ready || done) return;
    const to = target && find(root.current, target);
    if (to) to.focus();
    else [...called].reduce<HTMLElement | undefined>((found, id) => found ?? find(root.current, id), undefined)?.scrollIntoView?.({ inline: 'center', block: 'nearest' });
    // eslint-disable-next-line react-hooks/set-state-in-effect -- done once, after the first drawing of the room
    setDone(true);
  }, [root, ready, done, target, called]);
}

interface ChoirArrival {
  order: readonly string[];
  called: ReadonlySet<string>;
  target?: string;
  turnTo: (id: string, inOrder: readonly string[]) => void;
  show: (id: string) => void;
}

/**
 * The same on the Choir's wheel: the thing gone to faces you with its case open; else the wheel turns to the first CD
 * looked for. With more than one on the wheel it answers with a function that turns to the next.
 */
export function useChoirSeek({ order, called, target, turnTo, show }: ChoirArrival): (() => void) | undefined {
  const done = useRef(false);
  const at = useRef(0);
  const hits = useMemo(() => order.filter((id) => called.has(id)), [order, called]);
  useEffect(() => {
    if (done.current || !order.length) return;
    done.current = true;
    const to = target && order.includes(target) ? target : hits[0];
    if (!to) return;
    at.current = Math.max(0, hits.indexOf(to));
    turnTo(to, order);
    if (to === target) show(to);
  }, [order, hits, target, turnTo, show]);
  if (hits.length < 2) return undefined;
  return () => {
    at.current = (at.current + 1) % hits.length;
    turnTo(hits[at.current]!, order);
  };
}
