// The unpacking box beside the room (package P9, spec U2 to U6; the prototype's tray and its preview card): what waits
// there, in its order, each a button that shows its card; and the card with the moves that need no dragging; or each
// series as one stack (BoxStacks.tsx). Dragging is useBookDrag's.
import { memo, useCallback, useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode } from 'react';
import type { LibraryThing } from '../library';
import type { Board } from '../bookcase';
import { stacksOf } from '../stacks';
import { putOn } from '../unpacking';
import { sameThing, writtenOn } from './BookButton';
import { useWholeSeries } from './boxMode';
import { Boxed, PutOn, useInSight, useSeen } from './boxParts';
import { BoxStacks } from './BoxStacks';
import type { DragStore } from './dragShow';
import type { useBox } from './useBox';
import './wood.css';
import './box.css';

interface ThingProps {
  thing: LibraryThing;
  held: boolean;
  /** Chosen to move together with others (spec MT1). */
  picked: boolean;
  onChoose: (id: string) => void;
  /** Its card, when it is the one looked at. */
  children?: ReactNode;
}

function Thing({ thing, held, picked, onChoose, children }: ThingProps) {
  const { ref, drawn } = useSeen();
  const { w, h } = thing.box;
  const name = `${writtenOn(thing)}, in the box`;
  return (
    <li className="boxlist__item">
      <button ref={ref} type="button" className={`boxed ${held ? 'book--held' : ''} ${picked ? 'book--picked' : ''}`} data-box={thing.id} aria-label={name} title={name} aria-expanded={!!children} aria-pressed={picked || undefined} style={{ width: Math.max(44, w), height: Math.max(44, h) }} onClick={() => onChoose(thing.id)}>
        {drawn && <Boxed thing={thing} />}
      </button>
      {children}
    </li>
  );
}

/** Drawn again only when what it shows changes: a box may hold thousands. */
const BoxThing = memo(Thing, (a, b) => a.held === b.held && a.picked === b.picked && a.onChoose === b.onChoose && !a.children && !b.children && sameThing(a.thing, b.thing));

type Box = ReturnType<typeof useBox>;

interface CardProps {
  thing: LibraryThing;
  at: number;
  of: number;
  boards: readonly Board[];
  box: Box;
  drag: DragStore;
}

/** The card of one thing: its picture, what it is, its place in the box, and what can be done with it. */
function Card({ thing, at, of, boards, box, drag }: CardProps) {
  const carrying = useSyncExternalStore(drag.subscribe, () => !!drag.current);
  const ref = useInSight();
  if (carrying) return null; // out of the way of the drag
  const { id, item } = thing;
  const name = writtenOn(thing);
  return (
    <div ref={ref} className="boxcard" role="group" aria-label={name}>
      <div className="boxcard__head">
        <Boxed thing={thing} />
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
      <PutOn label="Put it on" button="Put it there" boards={boards} act={(board) => putOn({ ids: [id], board })} run={(act) => box.out([id], act)} />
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

/** One by one, or each series as one stack (spec U9). */
function Mode({ whole, onChoose }: { whole: boolean; onChoose: (whole: boolean) => void }) {
  return (
    <div className="wood__pressed" role="group" aria-label="Take out">
      {[false, true].map((mode) => (
        <button key={String(mode)} type="button" className="wood__seg" aria-pressed={whole === mode} onClick={() => onChoose(mode)}>
          {mode ? 'Whole series' : 'One by one'}
        </button>
      ))}
    </div>
  );
}

const tipOf = (waiting: number, whole: boolean) => {
  if (!waiting) return 'Nothing is waiting.';
  if (whole) return 'Drag one into the room and all of its series goes along. Or press it to choose a shelf.';
  return 'Press one to look at it. Drag one up into the room, or along to change the order.';
};

/** The things as stacks, when that is chosen and some series has two or more waiting; and whether it can be chosen. */
function useStacks(box: Box, things: readonly LibraryThing[]) {
  const mode = useWholeSeries();
  const stacks = useMemo(() => stacksOf(things), [things]);
  const several = stacks.length < things.length;
  const choose = (whole: boolean) => {
    box.setChosen(null); // the card belongs to what is no longer shown
    mode.choose(whole);
  };
  return { stacks, several, whole: several && mode.whole, choose };
}

interface Props {
  box: Box;
  things: readonly LibraryThing[];
  unread: number;
  boards: readonly Board[];
  held: ReadonlySet<string>;
  picked: ReadonlySet<string>;
  drag: DragStore;
}

/** Everything in the box onto one shelf. */
function PutAll({ things, boards, box }: Pick<Props, 'things' | 'boards' | 'box'>) {
  const ids = things.map((t) => t.id);
  return <PutOn label={`Put all ${ids.length} on`} button="Put them there" boards={boards} act={(board) => putOn({ ids, board })} run={(act) => box.out(ids, act)} />;
}

/** The things one by one, in their order, with the mark where a carried one would go at the end. */
function Things({ things, held, picked, onChoose, boards, box, drag }: Omit<Props, 'unread'> & { onChoose: (id: string) => void }) {
  const atEnd = useSyncExternalStore(drag.subscribe, () => drag.current?.over?.before === null);
  return (
    <ul className="boxlist" aria-label="Things in the box">
      {things.map((t, at) => (
        <BoxThing key={t.id} thing={t} held={held.has(t.id)} picked={picked.has(t.id)} onChoose={onChoose}>
          {box.card?.id === t.id ? <Card thing={t} at={at} of={things.length} boards={boards} box={box} drag={drag} /> : undefined}
        </BoxThing>
      ))}
      {atEnd && <li className="boxlist__mark" aria-hidden="true" />}
    </ul>
  );
}

export function BoxPanel({ box, things, unread, boards, held, picked, drag }: Props) {
  const title = useHeading();
  const latest = useRef(box);
  useEffect(() => {
    latest.current = box;
  });
  const choose = useCallback((id: string) => latest.current.setChosen(id), []);
  const { stacks, several, whole, choose: chooseMode } = useStacks(box, things);
  const all = whole ? stacks.flatMap((s) => s.things) : things;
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
      {several && <Mode whole={whole} onChoose={chooseMode} />}
      <p className="wood__tip">{tipOf(things.length, whole)}</p>
      {unread > 0 && <p className="wood__tip">{unreadWords(unread)}</p>}
      {things.length > 1 && <PutAll things={all} boards={boards} box={box} />}
      {whole ? (
        <BoxStacks stacks={stacks} held={held} onChoose={choose} boards={boards} box={box} drag={drag} />
      ) : (
        <Things things={things} held={held} picked={picked} onChoose={choose} boards={boards} box={box} drag={drag} />
      )}
    </section>
  );
}
