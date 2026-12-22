// The Choir (packages P11a and P11b, spec CH1 to CH17; the prototype's choir.js): the owner's CDs on a wheel of spokes
// round an upright pole, seen from the front, two of them facing you. Scrolling, dragging or the arrow keys turn it;
// the one under the mouse grows; a click opens the case and takes it apart into back, disc, booklet and lid. The order
// is the owner's and is saved, with Undo; it also opens as a list. A CD can go into the unpacking box and back.
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { Item } from '../../domain/item';
import { choirOf, moveTo, onWheel, turnOnWheel, type Choir } from '../choir';
import { libraryOf } from '../library';
import type { RoomSession, RoomView } from '../session';
import { frontTwo } from '../wheelTurn';
import { ChoirBox } from './ChoirBox';
import { ChoirOrder, type OrderProps } from './ChoirOrder';
import { ChoirStage, type Change, type OpenedCase, type Wheel } from './ChoirStage';
import { useCollection } from './useCollection';
import { useChoirSeek } from './useSeek';
import { useHistoryKeys } from './useRoomKeys';
import { useRoomSession } from './useRoomSession';
import { lessMotion, useWheel } from './useWheel';
import './choir.css';

/** How long a case stays together after it is opened before it comes apart, in milliseconds (none for less motion). */
const APART_AFTER = 420;

type OpenView = Extract<RoomView, { kind: 'open' }>;

const cds = (n: number) => `${n} ${n === 1 ? 'CD' : 'CDs'} on the wheel`;
/** What the last change said, beside the count until the next one. */
const said = (view: RoomView) => (view.kind === 'open' && !view.failed ? view.say : '');
const nothing = () => false;

/** The collection, the wheel and the CDs in the box, as stored now. */
function useChoir(read: readonly Item[], onItemsChanged?: () => void) {
  const { session, view } = useRoomSession(read, 'lib');
  const items = useCollection(read, view, onItemsChanged);
  const open = view.kind === 'open' ? view : null;
  const choir = useMemo(() => (open ? choirOf(items, open.parts) : null), [items, open]);
  const waiting = useMemo(() => (open ? libraryOf(items, open.parts).box.filter((t) => t.item.type === 'CD') : []), [items, open]);
  const order = useMemo(() => choir?.wheel.map((c) => c.id) ?? [], [choir]);
  /** The order as stored right now: after a change, before the screen has drawn it. */
  const orderNow = useCallback(() => {
    const v = session.current;
    return v.kind === 'open' ? choirOf(items, v.parts).wheel.map((c) => c.id) : [];
  }, [session, items]);
  return { session, view, open, choir, waiting, order, orderNow };
}

/** The case that is open, and whether it is taken apart: it comes apart a moment after it opens. */
function useOpenCase(root: React.RefObject<HTMLDivElement | null>): OpenedCase {
  const [sel, setSel] = useState<string>();
  const [apart, setApart] = useState(false);
  useEffect(() => {
    if (!sel) return;
    const t = setTimeout(() => setApart(true), lessMotion() ? 0 : APART_AFTER);
    return () => clearTimeout(t);
  }, [sel]);
  const show = useCallback((id: string) => {
    setApart(false);
    setSel(id);
  }, []);
  const close = useCallback(() => {
    const id = sel;
    setSel(undefined);
    setApart(false);
    if (id) requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-cd="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }));
  }, [sel, root]);
  return { sel, apart, setApart, show, close };
}

/** What is open beside the wheel: the unpacking box or the order, one at a time. */
type Side = 'box' | 'order' | undefined;

interface TopProps {
  rooms: ReactNode;
  count: string;
  text: string;
  open: OpenView | null;
  session: RoomSession;
  waiting: number;
  side: Side;
  onSide: (side: Side) => void;
  /** Turns to the next CD looked for, when there is more than one. */
  next?: () => void;
}

/** The line above the wheel: the rooms, how many CDs, what the last change said, The order, Unpack, Undo and Redo. */
function ChoirTop({ rooms, next, count, text, open, session, waiting, side, onSide }: TopProps) {
  return (
    <div className="library__top">
      {rooms}
      <p className="muted">
        {count}
        {waiting > 0 && ` · ${waiting} waiting in the unpacking box`}
        {text && ' · '}
        <span role="status">{text}</span>
      </p>
      <span className="arrange__history">
        {next && (
          <button type="button" className="button button--secondary" onClick={next}>
            Next one
          </button>
        )}
        <button type="button" className="button button--secondary" aria-expanded={side === 'order'} data-order="" onClick={() => onSide(side === 'order' ? undefined : 'order')}>
          The order
        </button>
        <button type="button" className="button button--secondary" aria-expanded={side === 'box'} data-unpack="" onClick={() => onSide(side === 'box' ? undefined : 'box')}>
          {`Unpack ${waiting}`}
        </button>
        <button type="button" className="button button--secondary" disabled={!open?.canUndo} onClick={() => void session.undo()}>
          Undo
        </button>
        <button type="button" className="button button--secondary" disabled={!open?.canRedo} onClick={() => void session.redo()}>
          Redo
        </button>
      </span>
    </div>
  );
}

/** The arrow keys turn the wheel, or with a case open open the next one or the one before; Esc closes the case, then what is beside. */
function useChoirKeys({ wheel, order, open, side, closeSide }: { wheel: Wheel; order: readonly string[]; open: OpenedCase; side: Side; closeSide: () => void }) {
  const step = (d: 1 | -1) => {
    if (!open.sel) return wheel.step(d);
    const next = order[(order.indexOf(open.sel) + d + order.length) % order.length];
    if (!next) return;
    wheel.turnTo(next);
    open.show(next);
  };
  return (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (open.sel || side)) {
      e.preventDefault();
      if (open.sel) open.close();
      else closeSide();
      return;
    }
    const d = arrowOf(e);
    if (!d) return;
    e.preventDefault();
    step(d);
  };
}

/** Left or right turns the wheel, unless a modifier is held or the key is for a field or the box's list. */
function arrowOf(e: KeyboardEvent): 1 | -1 | 0 {
  if ((e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') || e.ctrlKey || e.altKey) return 0;
  if ((e.target as HTMLElement).closest('input, select, textarea, .choir__box')) return 0;
  return e.key === 'ArrowRight' ? 1 : -1;
}

const Broken = ({ onRetry }: { onRetry: () => void }) => (
  <div className="state state--error" role="alert">
    <p className="state__title">The Choir could not be opened. Nothing was lost.</p>
    <button className="button button--primary" type="button" onClick={onRetry}>
      Retry
    </button>
  </div>
);

export interface ChoirRoomProps {
  items: readonly Item[];
  /** The rooms to go to, drawn first on the top line. */
  rooms: ReactNode;
  /** The collection changed here (I don't have it, Found it, or their undo). */
  onItemsChanged?: () => void;
  /** Those looked for after the Summoning: they glow, and the wheel turns to them (spec SU6). */
  called?: ReadonlySet<string>;
  /** The CD gone to from the Summoning: it faces you, opened. */
  target?: string;
}

/** The order list beside the wheel, and its changes: a step, a place, showing one, shutting it. */
function ChoirSide({ choir, opened, wheel, change, onClose }: { choir: Choir; opened: OpenedCase; wheel: Wheel; change: Change; onClose: () => void }) {
  const actions: Omit<OrderProps, 'cds'> = {
    onStep: (id, d) => void change(turnOnWheel({ id, d }), id),
    onPlace: (id, at) => void change(moveTo({ id, at }), id),
    onShow: (id) => {
      onClose();
      wheel.turnTo(id);
      opened.show(id);
    },
    onClose,
  };
  return <ChoirOrder cds={choir.wheel} {...actions} />;
}

/** The count of CDs the owner has on the wheel; kept places are not counted. */
function countOf(choir: Choir): string {
  const owned = choir.wheel.filter((c) => !c.missing).length;
  if (choir.wheel.length === 0) return 'Your CDs will stand on the wheel here.';
  return cds(owned);
}

const NONE: ReadonlySet<string> = new Set();

export function ChoirRoom({ items: read, rooms, onItemsChanged, called = NONE, target }: ChoirRoomProps) {
  const { session, view, open, choir, waiting, order, orderNow } = useChoir(read, onItemsChanged);
  const wheel = useWheel(order);
  const root = useRef<HTMLDivElement>(null);
  const opened = useOpenCase(root);
  const [side, setSide] = useState<Side>();
  useHistoryKeys(session, nothing);
  const next = useChoirSeek({ order, called, target, turnTo: wheel.turnTo, show: opened.show });
  const closeSide = () => {
    const was = side;
    setSide(undefined);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(was === 'order' ? '[data-order]' : '[data-unpack]')?.focus({ preventScroll: true }));
  };
  const onKey = useChoirKeys({ wheel, order, open: opened, side, closeSide });
  const change: Change = async (act, follow, items) => {
    const r = await session.act(act, { items });
    if (r.changed && follow) wheel.turnTo(follow, orderNow());
    return r.changed;
  };
  if (view.kind === 'broken') return <Broken onRetry={() => void session.open()} />;
  if (!choir) return <p className="muted">Opening the Choir…</p>;
  return (
    <div ref={root} className="library choir" onKeyDown={onKey}>
      <ChoirTop rooms={rooms} next={next} count={countOf(choir)} text={said(view)} open={open} session={session} waiting={waiting.length} side={side} onSide={setSide} />
      {open?.failed && (
        <p className="field__error" role="alert">
          {open.say}
        </p>
      )}
      <div className="library__body">
        <ChoirStage choir={choir} wheel={wheel} opened={opened} change={change} called={called} />
        {side === 'box' && <ChoirBox waiting={waiting} onPut={(id) => change(onWheel({ id, after: frontTwo(order, wheel.goingTo())[0] }), id)} />}
        {side === 'order' && <ChoirSide choir={choir} opened={opened} wheel={wheel} change={change} onClose={closeSide} />}
      </div>
    </div>
  );
}
