// The Choir (package P11a, spec CH1 to CH9; the prototype's choir.js): the owner's CDs on a wheel of spokes round an
// upright pole, seen from the front, two of them facing you. Scrolling, dragging or the arrow keys turn it; the one
// under the mouse grows; a click opens the case and takes it apart into back, disc, booklet and lid. The order is the
// owner's and is saved, with Undo; a CD can go into the unpacking box and come back from it onto the wheel.
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import type { Item } from '../../domain/item';
import { choirOf, offWheel, onWheel, turnOnWheel, type Choir } from '../choir';
import type { Done } from '../editing';
import type { Home } from '../home';
import { libraryOf, type LibraryThing } from '../library';
import { withOwn } from '../ownItems';
import type { RoomSession, RoomView } from '../session';
import { frontTwo, fromFront, spokeAt } from '../wheelTurn';
import { Parts, Spoke } from './ChoirArt';
import { useHistoryKeys } from './useRoomKeys';
import { useRoomSession } from './useRoomSession';
import { lessMotion, useWheel } from './useWheel';
import './choir.css';

/** How long a case stays together after it is opened before it comes apart, in milliseconds (none for less motion). */
const APART_AFTER = 420;

type Wheel = ReturnType<typeof useWheel>;
type OpenView = Extract<RoomView, { kind: 'open' }>;

const cds = (n: number) => `${n} ${n === 1 ? 'CD' : 'CDs'} on the wheel`;
const nameOf = (item: Item) => item.names[0] ?? '';
/** What the last change said, beside the count until the next one. */
const said = (view: RoomView) => (view.kind === 'open' && !view.failed ? view.say : '');
const nothing = () => false;

/** The size of the stage, as it is drawn; the wheel is sized from it. */
function useSize() {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 420 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(([e]) => e && setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return { ref, size };
}

/** The wheel's sizes for a stage of this size, as the CSS variables choir.css uses. */
function geometry({ w, h }: { w: number; h: number }): CSSProperties {
  const d = Math.round(Math.min(w * 0.36, h * 0.52, 430));
  const D = Math.round(Math.min(w * 0.235, h * 0.42, 330));
  return { '--d': `${d}px`, '--h': `${Math.round(d * 0.8)}px`, '--hub': `${(d * 0.09).toFixed(1)}px`, '--D': `${D}px`, '--cy': `${Math.round(h * 0.44)}px` } as CSSProperties;
}

/** The collection, the wheel and the CDs in the box, as stored now. */
function useChoir(read: readonly Item[]) {
  const { session, view } = useRoomSession(read, 'lib');
  const own = view.kind === 'open' ? view.own : undefined;
  const items = useMemo(() => withOwn(read, own), [read, own]);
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
function useOpenCase(root: React.RefObject<HTMLDivElement | null>) {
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

/** The line above the wheel: the rooms, how many CDs, what the last change said, Unpack, Undo and Redo. */
function ChoirTop({ rooms, count, text, open, session, box }: { rooms: ReactNode; count: string; text: string; open: OpenView | null; session: RoomSession; box: { waiting: number; open: boolean; toggle: () => void } }) {
  return (
    <div className="library__top">
      {rooms}
      <p className="muted">
        {count}
        {box.waiting > 0 && ` · ${box.waiting} waiting in the unpacking box`}
        {text && ' · '}
        <span role="status">{text}</span>
      </p>
      <span className="arrange__history">
        <button type="button" className="button button--secondary" aria-expanded={box.open} data-unpack="" onClick={box.toggle}>
          {`Unpack ${box.waiting}`}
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

/** The wheel: the pole and a case on each spoke; below it, once it stands still, the names of the two in front. */
function WheelArt({ choir, wheel, opened, onOpen }: { choir: Choir; wheel: Wheel; opened: boolean; onOpen: (id: string) => void }) {
  const N = choir.wheel.length;
  const onFocus = useCallback((id: string) => wheel.turnTo(id), [wheel]);
  const two = frontTwo(
    choir.wheel.map((c) => c.id),
    wheel.at,
  );
  return (
    <>
      <div className="choir__wheel" data-wheel="">
        <div className="choir__hub">
          <div className="choir__pole" aria-hidden="true" />
          {choir.wheel.map((c, i) => {
            const s = spokeAt(fromFront(i, wheel.at, N), N);
            return <Spoke key={c.id} item={c.item} angle={s.angle} near={s.near && !opened} dark={s.dark} faint={false} onOpen={onOpen} onFocus={onFocus} />;
          })}
        </div>
      </div>
      {!opened && wheel.still && (
        <div className="choir__caps" data-caps="">
          {two.map((id) => {
            const item = choir.wheel.find((c) => c.id === id)!.item;
            return (
              <p key={id} className="choir__cap">
                <b>{item.names[0]}</b>
                {item.creator && <span>{item.creator}</span>}
              </p>
            );
          })}
        </div>
      )}
    </>
  );
}

interface CaseActions {
  apart: boolean;
  onApart: () => void;
  onMove: (d: 1 | -1) => void;
  onBox: () => void;
  onClose: () => void;
}

/** An open case, taken apart or together, and what can be done with it (decisions 88 and 89). */
function OpenCase({ item, apart, onApart, onMove, onBox, onClose }: { item: Item } & CaseActions) {
  return (
    <div className="choir__open" role="group" aria-label={`${nameOf(item)}, opened`}>
      <Parts item={item} apart={apart} />
      <div className="choir__card">
        <p className="choir__name">
          <b>{item.names[0]}</b>
          {item.creator && ` · ${item.creator}`}
        </p>
        <div className="choir__buttons">
          <button type="button" className="button button--secondary" autoFocus onClick={onApart}>
            {apart ? 'Put together' : 'Take apart'}
          </button>
          <button type="button" className="button button--secondary" onClick={() => onMove(-1)}>
            One place earlier
          </button>
          <button type="button" className="button button--secondary" onClick={() => onMove(1)}>
            One place later
          </button>
          <button type="button" className="button button--secondary" onClick={onBox}>
            In the unpacking box
          </button>
          <button type="button" className="button button--primary" onClick={onClose}>
            Back to the wheel
          </button>
        </div>
      </div>
    </div>
  );
}

/** The unpacking box beside the wheel: the CDs that wait in it, each with Put it on the wheel (decision 88). */
function ChoirBox({ waiting, onPut }: { waiting: readonly LibraryThing[]; onPut: (id: string) => Promise<unknown> }) {
  const ref = useRef<HTMLElement>(null);
  // The button pressed is gone with its CD: the box keeps the focus, so Esc still shuts it.
  const put = (id: string) => void onPut(id).then(() => ref.current?.contains(document.activeElement) || ref.current?.focus());
  return (
    <aside ref={ref} className="wood choir__box" aria-label="The unpacking box" tabIndex={-1}>
      <h2 className="choir__boxTitle">The unpacking box</h2>
      {waiting.length ? (
        <ul className="choir__waiting" aria-label="CDs in the box">
          {waiting.map((t) => (
            <li key={t.id}>
              <span>
                <b>{t.item.names[0]}</b>
                {t.item.creator && ` · ${t.item.creator}`}
              </span>
              <button type="button" className="button button--secondary" aria-label={`Put it on the wheel: ${nameOf(t.item)}`} onClick={() => put(t.id)}>
                Put it on the wheel
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No CDs wait in the box.</p>
      )}
    </aside>
  );
}

/** The arrow keys turn the wheel, or with a case open open the next one or the one before; Esc closes the case, then the box. */
function useChoirKeys({ wheel, order, open, boxOpen, closeBox }: { wheel: Wheel; order: readonly string[]; open: ReturnType<typeof useOpenCase>; boxOpen: boolean; closeBox: () => void }) {
  const step = (d: 1 | -1) => {
    if (!open.sel) return wheel.step(d);
    const next = order[(order.indexOf(open.sel) + d + order.length) % order.length];
    if (!next) return;
    wheel.turnTo(next);
    open.show(next);
  };
  return (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (open.sel || boxOpen)) {
      e.preventDefault();
      if (open.sel) open.close();
      else closeBox();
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
}

/** The stage: the wheel, and the open case over it. */
function ChoirStage({ choir, wheel, opened, change }: { choir: Choir; wheel: Wheel; opened: ReturnType<typeof useOpenCase>; change: Change }) {
  const { ref, size } = useSize();
  const onOpen = useCallback((id: string) => !wheel.wasDragged() && (wheel.turnTo(id), opened.show(id)), [wheel, opened]);
  const shown = opened.sel ? choir.wheel.find((c) => c.id === opened.sel)?.item : undefined;
  const sel = opened.sel ?? '';
  return (
    <section ref={ref} className={`choir__stage${shown ? ' choir__stage--open' : ''}`} aria-label="The Choir" style={geometry(size)} {...wheel.handlers}>
      <WheelArt choir={choir} wheel={wheel} opened={!!shown} onOpen={onOpen} />
      {shown && (
        <OpenCase
          item={shown}
          apart={opened.apart}
          onApart={() => opened.setApart(!opened.apart)}
          onMove={(d) => void change(turnOnWheel({ id: sel, d }), sel)}
          onBox={() => void change(offWheel(sel)).then((went) => went && opened.close())}
          onClose={opened.close}
        />
      )}
    </section>
  );
}

/** A change of the wheel; then the wheel turns to `follow`, the CD it moved. True when something changed. */
type Change = (act: (home: Home) => Done, follow?: string) => Promise<boolean>;

export function ChoirRoom({ items: read, rooms }: ChoirRoomProps) {
  const { session, view, open, choir, waiting, order, orderNow } = useChoir(read);
  const wheel = useWheel(order);
  const root = useRef<HTMLDivElement>(null);
  const opened = useOpenCase(root);
  const [boxOpen, setBoxOpen] = useState(false);
  useHistoryKeys(session, nothing);
  const onKey = useChoirKeys({ wheel, order, open: opened, boxOpen, closeBox: () => setBoxOpen(false) });
  const change: Change = async (act, follow) => {
    const r = await session.act(act);
    if (r.changed && follow) wheel.turnTo(follow, orderNow());
    return r.changed;
  };
  if (view.kind === 'broken') return <Broken onRetry={() => void session.open()} />;
  if (!choir) return <p className="muted">Opening the Choir…</p>;
  const count = order.length ? cds(order.length) : 'Your CDs will stand on the wheel here.';
  return (
    <div ref={root} className="library choir" onKeyDown={onKey}>
      <ChoirTop rooms={rooms} count={count} text={said(view)} open={open} session={session} box={{ waiting: waiting.length, open: boxOpen, toggle: () => setBoxOpen(!boxOpen) }} />
      {open?.failed && (
        <p className="field__error" role="alert">
          {open.say}
        </p>
      )}
      <div className="library__body">
        <ChoirStage choir={choir} wheel={wheel} opened={opened} change={change} />
        {boxOpen && <ChoirBox waiting={waiting} onPut={(id) => change(onWheel({ id, after: frontTwo(order, wheel.goingTo())[0] }), id)} />}
      </div>
    </div>
  );
}
