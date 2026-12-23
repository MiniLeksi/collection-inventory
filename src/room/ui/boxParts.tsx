// What the unpacking box's things and its stacks (BoxPanel.tsx and BoxStacks.tsx) are both made of: drawn only once
// they have come into view, as the box may hold a whole collection (spec U8), a card that opens in sight, and the list
// of shelves to put them on.
import { useEffect, useRef, useState } from 'react';
import type { Board } from '../bookcase';
import type { Act, Said } from '../editing';
import type { LibraryThing } from '../library';
import { Move } from './BookControls';
import { Picture } from './BookButton';

/** One watcher for every thing: each is told once, when it first comes into view. */
const waiting = new WeakMap<Element, () => void>();
let watcher: IntersectionObserver | null = null;

function seen(entries: IntersectionObserverEntry[]) {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    waiting.get(target)?.();
    watcher?.unobserve(target);
  }
}

export function useSeen() {
  const ref = useRef<HTMLButtonElement>(null);
  const [drawn, setDrawn] = useState(typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    watcher ??= new IntersectionObserver(seen);
    waiting.set(el, () => setDrawn(true));
    watcher.observe(el);
    return () => watcher?.unobserve(el);
  }, []);
  return { ref, drawn };
}

/** Brings the card onto the screen when it opens: under a thing far down the box it would open out of sight. */
export function useInSight() {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    card.current?.scrollIntoView?.({ block: 'nearest' }); // braces: newer browsers return a promise, not a clean-up
  }, []);
  return card;
}

/** A thing standing as it would on a shelf. */
export const Boxed = ({ thing: t }: { thing: LibraryThing }) => (
  <span className="boxed__thing" style={{ width: t.box.w, height: t.box.h }}>
    <Picture thing={t} />
  </span>
);

const shelfOptions = (boards: readonly Board[]) => [{ value: '', label: 'Choose a shelf' }, ...boards.map((b) => ({ value: b.id, label: b.name }))];

interface PutOnProps {
  label: string;
  button: string;
  boards: readonly Board[];
  act: (board: string) => Act;
  run: (act: Act) => Promise<Said>;
}

/** A shelf from a list and its button: what "Put it on", "Put them on" and "Put all on" are. */
export function PutOn({ label, button, boards, act, run }: PutOnProps) {
  return <Move c={{ kind: 'move', key: 'put', label, button, options: shelfOptions(boards), act }} run={(make) => run(make())} />;
}
