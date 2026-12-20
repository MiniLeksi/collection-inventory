// The unpacking box beside the room (package P9, spec U2 to U6; the prototype's tray and its preview card): what waits
// there, in its order, each a button that shows its card; and the card with the moves that need no dragging. Dragging
// is useBookDrag's. A thing is drawn only once it has come into view, as the box may hold a whole collection (U8).
import { memo, useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Act } from '../editing';
import type { LibraryThing } from '../library';
import type { Board } from '../bookcase';
import { putOn } from '../unpacking';
import { Move } from './BookControls';
import { Picture, sameThing, writtenOn } from './BookButton';
import type { DragStore } from './dragShow';
import type { useBox } from './useBox';
import './wood.css';
import './box.css';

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

function useSeen() {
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

interface ThingProps {
  thing: LibraryThing;
  held: boolean;
  onChoose: (id: string) => void;
  /** Its card, when it is the one looked at. */
  children?: ReactNode;
}

function Thing({ thing, held, onChoose, children }: ThingProps) {
  const { ref, drawn } = useSeen();
  const { w, h } = thing.box;
  const name = `${writtenOn(thing)}, in the box`;
  return (
    <li className="boxlist__item">
      <button ref={ref} type="button" className={`boxed ${held ? 'book--held' : ''}`} data-box={thing.id} aria-label={name} title={name} aria-expanded={!!children} style={{ width: Math.max(44, w), height: Math.max(44, h) }} onClick={() => onChoose(thing.id)}>
        {drawn && (
          <span className="boxed__thing" style={{ width: w, height: h }}>
            <Picture thing={thing} />
          </span>
        )}
      </button>
      {children}
    </li>
  );
}

/** Drawn again only when what it shows changes: a box may hold thousands. */
const BoxThing = memo(Thing, (a, b) => a.held === b.held && a.onChoose === b.onChoose && !a.children && !b.children && sameThing(a.thing, b.thing));

type Box = ReturnType<typeof useBox>;

const shelfOptions = (boards: readonly Board[]) => [{ value: '', label: 'Choose a shelf' }, ...boards.map((b) => ({ value: b.id, label: b.name }))];

/** A shelf from a list and its button: what "Put it on" and "Put all on" are. */
function PutOn({ ids, label, button, boards, box }: { ids: readonly string[]; label: string; button: string; boards: readonly Board[]; box: Box }) {
  const control = { kind: 'move', key: 'put', label, button, options: shelfOptions(boards), act: (board: string): Act => putOn({ ids, board }) } as const;
  return <Move c={control} run={(make) => box.out(ids, make())} />;
}

interface CardProps {
  thing: LibraryThing;
  at: number;
  of: number;
  boards: readonly Board[];
  box: Box;
  drag: DragStore;
}

/** Brings the card onto the screen when it opens: under a thing far down the box it would open out of sight. */
function useInSight() {
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => {
    card.current?.scrollIntoView?.({ block: 'nearest' }); // braces: newer browsers return a promise, not a clean-up
  }, []);
  return card;
}

/** The card of one thing: its picture, what it is, its place in the box, and what can be done with it. */
function Card({ thing, at, of, boards, box, drag }: CardProps) {
  const carrying = useSyncExternalStore(drag.subscribe, () => !!drag.current);
  const ref = useInSight();
  if (carrying) return null; // out of the way of the drag
  const { id, item, size } = thing;
  const name = writtenOn(thing);
  return (
    <div ref={ref} className="boxcard" role="group" aria-label={name}>
      <div className="boxcard__head">
        <span className="boxed__thing" style={{ width: size.w, height: size.h }}>
          <Picture thing={thing} />
        </span>
        <div className="boxcard__words">
          <h3 className="boxcard__name">{name}</h3>
          {item.creator && <p>{item.creator}</p>}
          <p className="boxcard__at">{`Number ${at + 1} of ${of} in the box`}</p>
        </div>
      </div>
      <div className="boxcard__pair">
        <button type="button" className="wood__btn" aria-disabled={at === 0} onClick={() => void box.step(id, -1)}>
          One place earlier
        </button>
        <button type="button" className="wood__btn" aria-disabled={at === of - 1} onClick={() => void box.step(id, 1)}>
          One place later
        </button>
      </div>
      <PutOn ids={[id]} label="Put it on" button="Put it there" boards={boards} box={box} />
      <div className="boxcard__pair">
        <button type="button" className="wood__btn boxcard__delete" onClick={() => void box.remove(id)}>
          Delete it
        </button>
        <button type="button" className="wood__btn" onClick={box.shutCard}>
          Close
        </button>
      </div>
    </div>
  );
}

const unreadWords = (n: number) =>
  n === 1 ? '1 saved piece cannot be read by this version. It is left out of the room and kept as it is.' : `${n} saved pieces cannot be read by this version. They are left out of the room and kept as they are.`;

/** The panel takes the focus when it opens. */
function useHeading() {
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return title;
}

interface Props {
  box: Box;
  things: readonly LibraryThing[];
  unread: number;
  boards: readonly Board[];
  held: ReadonlySet<string>;
  drag: DragStore;
}

export function BoxPanel({ box, things, unread, boards, held, drag }: Props) {
  const title = useHeading();
  const latest = useRef(box);
  useEffect(() => {
    latest.current = box;
  });
  const choose = useCallback((id: string) => latest.current.setChosen(id), []);
  const over = useSyncExternalStore(drag.subscribe, () => drag.current?.over ?? null);
  return (
    <section className={`wood boxpanel ${over ? 'boxpanel--over' : ''}`} aria-labelledby="box-title">
      <div className="wood__head">
        <h2 id="box-title" ref={title} tabIndex={-1} className="wood__title">
          Unpacking box
        </h2>
        <button type="button" className="wood__close" onClick={box.close}>
          Close
        </button>
      </div>
      <p className="wood__tip">{things.length ? 'Press one to look at it. Drag one up into the room, or along to change the order.' : 'Nothing is waiting.'}</p>
      {unread > 0 && <p className="wood__tip">{unreadWords(unread)}</p>}
      {things.length > 1 && <PutOn ids={things.map((t) => t.id)} label={`Put all ${things.length} on`} button="Put them there" boards={boards} box={box} />}
      <ul className="boxlist" aria-label="Things in the box">
        {things.map((t, at) => (
          <BoxThing key={t.id} thing={t} held={held.has(t.id)} onChoose={choose}>
            {box.card?.id === t.id ? <Card thing={t} at={at} of={things.length} boards={boards} box={box} drag={drag} /> : undefined}
          </BoxThing>
        ))}
        {over && over.before === null && <li className="boxlist__mark" aria-hidden="true" />}
      </ul>
    </section>
  );
}
