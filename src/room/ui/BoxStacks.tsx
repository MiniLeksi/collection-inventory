// Whole series in the unpacking box (spec U9 and U10): one stack per series, dragged into the room in one go
// (useBookDrag), or put on a shelf from its card. The rules are room/stacks.ts.
import { memo, useSyncExternalStore, type ReactNode } from 'react';
import type { Board } from '../bookcase';
import { putStackOn, volumesOf, type Stack } from '../stacks';
import { sameThing, writtenOn } from './BookButton';
import { Boxed, PutOn, useInSight, useSeen } from './boxParts';
import type { DragStore } from './dragShow';
import type { useBox } from './useBox';

/** How many of a stack are drawn, side by side; its number says how many there are. */
const DRAWN = 3;

const isManga = ({ things }: Stack) => things[0]!.item.type === 'Manga';
/** One thing by what is written on it, a series by its name. */
const nameOf = (stack: Stack) => (stack.things.length === 1 ? writtenOn(stack.things[0]!) : stack.name);
const countOf = (stack: Stack) => `${stack.things.length} ${isManga(stack) ? 'volumes' : 'things'}`;

interface TileProps {
  stack: Stack;
  held: boolean;
  onChoose: (id: string) => void;
  /** Its card, when it is the one looked at. */
  children?: ReactNode;
}

function Tile({ stack, held, onChoose, children }: TileProps) {
  const { ref, drawn } = useSeen();
  const { id, things } = stack;
  const several = things.length > 1;
  const shown = things.slice(0, DRAWN);
  const width = shown.reduce((w, t) => w + t.box.w, 0);
  const height = Math.max(...shown.map((t) => t.box.h));
  const name = [nameOf(stack), ...(several ? [countOf(stack)] : []), 'in the box'].join(', ');
  return (
    <li className="boxlist__item">
      <button ref={ref} type="button" className={`boxed boxed--stack ${held ? 'book--held' : ''}`} data-stack={id} title={name} aria-expanded={!!children} style={{ width: Math.max(44, width), height: Math.max(44, height) }} onClick={() => onChoose(id)}>
        {/* Not an aria-label: the spines and the number drawn here are not the words of its name (WCAG 2.5.3). */}
        <span className="visually-hidden">{name}</span>
        {drawn && shown.map((t) => <Boxed key={t.id} thing={t} />)}
        {several && (
          <span className="boxed__count" aria-hidden="true">
            {things.length}
          </span>
        )}
      </button>
      {children}
    </li>
  );
}

const sameStack = (a: Stack, b: Stack) => a.id === b.id && a.name === b.name && a.things.length === b.things.length && a.things.every((t, i) => sameThing(t, b.things[i]!));

/** Drawn again only when what it shows changes, as the things of the box are. */
const StackTile = memo(Tile, (a, b) => a.held === b.held && a.onChoose === b.onChoose && !a.children && !b.children && sameStack(a.stack, b.stack));

interface CardProps {
  stack: Stack;
  boards: readonly Board[];
  box: ReturnType<typeof useBox>;
  drag: DragStore;
}

function StackCard({ stack, boards, box, drag }: CardProps) {
  const carrying = useSyncExternalStore(drag.subscribe, () => !!drag.current);
  const ref = useInSight();
  if (carrying) return null; // out of the way of the drag
  const [first] = stack.things;
  const several = stack.things.length > 1;
  const volumes = several && isManga(stack) ? volumesOf(stack) : '';
  const ids = stack.things.map((t) => t.id);
  return (
    <div ref={ref} className="boxcard" role="group" aria-label={nameOf(stack)}>
      <div className="boxcard__head">
        <Boxed thing={first!} />
        <div className="boxcard__words">
          <h3 className="boxcard__name">{nameOf(stack)}</h3>
          {first!.item.creator && <p>{first!.item.creator}</p>}
          {several && <p className="boxcard__at">{`${countOf(stack)} in the box`}</p>}
          {volumes && <p>{`Volume ${volumes}`}</p>}
        </div>
      </div>
      <PutOn label={several ? 'Put them on' : 'Put it on'} button={several ? 'Put them there' : 'Put it there'} boards={boards} act={(board) => putStackOn({ ids, name: stack.name, board })} run={(act) => box.outStack(stack.id, act)} />
      <button type="button" className="wood__btn" onClick={box.shutCard}>
        Close
      </button>
    </div>
  );
}

interface Props extends Omit<CardProps, 'stack'> {
  stacks: readonly Stack[];
  held: ReadonlySet<string>;
  onChoose: (id: string) => void;
}

export function BoxStacks({ stacks, held, onChoose, ...rest }: Props) {
  return (
    <ul className="boxlist boxlist--stacks" aria-label="Series in the box">
      {stacks.map((s) => (
        <StackTile key={s.id} stack={s} held={held.has(s.things[0]!.id)} onChoose={onChoose}>
          {rest.box.chosen === s.id ? <StackCard stack={s} {...rest} /> : undefined}
        </StackTile>
      ))}
    </ul>
  );
}
