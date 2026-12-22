// The Summoning (package P12, spec SU1 to SU5 and SU7): an empty room where you call a name and everything of it
// stands on the shelves. Nothing here can be moved or changed; it is read from the collection and the saved rooms,
// and it starts empty at every visit. What was called is told to the rooms around it, which keep it (spec SU6).
import { useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import type { Item } from '../../domain/item';
import { usePhotoUrl } from '../../ui/photoUrl';
import type { LibraryThing } from '../library';
import type { RoomPart } from '../parts';
import { withOwn } from '../ownItems';
import { callNames, summon, whereIs, type Summoned } from '../summoning';
import { Picture, writtenOn } from './BookButton';
import { useRoomSession } from './useRoomSession';
import { useRoomZoom } from '../../looks/roomZoom';
import './summoning.css';

/** How long after the last key the room answers. */
const PAUSE = 250;

export interface SummoningRoomProps {
  items: readonly Item[];
  /** The rooms to go to, drawn first on the top line. */
  rooms: ReactNode;
  /** What is called now, so that the other rooms can keep it. */
  onCalled: (query: string) => void;
  /** Go to where a thing is. */
  onGo: (room: 'lib' | 'crypt' | 'choir', id: string) => void;
}

/**
 * The words typed, and the name the room is answering: a moment behind, or at once for a name picked or Enter. What
 * was typed and not yet answered when the room is left is told to the other rooms all the same.
 */
function useCall(onCalled: (query: string) => void) {
  const [typed, setTyped] = useState('');
  const [called, setCalled] = useState('');
  const latest = useRef({ typed, called, onCalled });
  useEffect(() => {
    latest.current = { typed, called, onCalled };
  });
  useEffect(
    () => () => {
      const { typed: t, called: c, onCalled: tell } = latest.current;
      if (t !== c) tell(t.trim());
    },
    [],
  );
  useEffect(() => {
    if (typed === called) return;
    const t = setTimeout(() => {
      setCalled(typed);
      onCalled(typed.trim());
    }, PAUSE);
    return () => clearTimeout(t);
  }, [typed, called, onCalled]);
  const call = (name: string) => {
    setTyped(name);
    setCalled(name);
    onCalled(name);
  };
  return { typed, setTyped, called, call };
}

const spoken = (t: LibraryThing) => `${writtenOn(t)}. ${t.owned ? 'You have it.' : 'You do not have it.'}`;

function Likeness({ thing, open, onPress }: { thing: LibraryThing; open: boolean; onPress: (id: string) => void }) {
  return (
    <span className="hall__place">
      <button type="button" className={`book hall__thing ${thing.owned ? '' : 'book--wished hall__thing--wished'}`} data-summoned={thing.id} aria-label={spoken(thing)} title={spoken(thing)} aria-expanded={open} style={{ width: thing.box.w, height: thing.box.h }} onClick={() => onPress(thing.id)}>
        <Picture thing={thing} />
      </button>
    </span>
  );
}

const GROUPS: Record<string, string> = { Manga: 'Books', Book: 'Books', CD: 'CDs', Figure: 'Figures and Funko Pops', 'Funko Pop': 'Figures and Funko Pops' };

function Shelves({ found, chosen, onPress }: { found: Summoned; chosen: string | undefined; onPress: (id: string) => void }) {
  return (
    <>
      {[...found.books, ...found.figures].map((group) => {
        const name = GROUPS[group[0]!.item.type]!;
        return (
          <div key={name} className="hall__row" role="group" aria-label={name}>
            {group.map((t) => (
              <Likeness key={t.id} thing={t} open={t.id === chosen} onPress={onPress} />
            ))}
          </div>
        );
      })}
      {found.more > 0 && <p className="hall__more">And {found.more} more. Call a longer name to see them.</p>}
    </>
  );
}

/** What the room says when nothing stands in it: how to call, or that nothing has that name. */
function Empty({ called, names, onName }: { called: string; names: readonly string[]; onName: (name: string) => void }) {
  return (
    <div className="hall__empty">
      <p className="hall__head">{called ? `Nothing called “${called}”` : 'Call a name'}</p>
      <p>
        {called
          ? 'You do not own it, and it is not on your list. Check the spelling once.'
          : 'A manga, a book or its author, an artist or an album, a character or where they are from. All you have of it appears here. When you leave, it is gone again, and nothing has moved.'}
      </p>
      {!called && (
        <p className="hall__names">
          {names.map((n) => (
            <button key={n} type="button" className="button button--secondary" onClick={() => onName(n)}>
              {n}
            </button>
          ))}
        </p>
      )}
    </div>
  );
}

interface CardProps {
  thing: LibraryThing;
  items: readonly Item[];
  parts: readonly RoomPart[];
  onGo: SummoningRoomProps['onGo'];
  onClose: () => void;
}

/** One thing called up: what it is and where it really is (spec SU5). */
function Card({ thing, items, parts, onGo, onClose }: CardProps) {
  const { item } = thing;
  const url = usePhotoUrl(item.photos?.[0]);
  const where = useMemo(() => whereIs(items, parts, item.id), [items, parts, item.id]);
  const name = item.names[0] ?? '';
  const title = item.volume === undefined ? name : `${name}, volume ${item.volume}`;
  return (
    <aside className="wood hall__card" aria-label={title}>
      {url && <img className="hall__picture" src={url} alt="" />}
      <h2 className="wood__title">{title}</h2>
      {(item.creator ?? item.series) && <p>{item.creator ?? item.series}</p>}
      <p role="status">{where.text}</p>
      {where.room && (
        <button type="button" className="button button--primary" onClick={() => onGo(where.room!, item.id)}>
          Go to it
        </button>
      )}
      <button type="button" className="button button--secondary" onClick={onClose}>
        Close
      </button>
    </aside>
  );
}

/** The collection and the saved rooms, read; nothing here writes them. */
function useSummoned(read: readonly Item[], called: string) {
  const { session, view } = useRoomSession(read, 'lib');
  const open = view.kind === 'open' ? view : null;
  const items = useMemo(() => (open ? withOwn(read, open.own) : read), [read, open]);
  const found = useMemo(() => (open ? summon(items, open.parts, called) : null), [items, open, called]);
  const names = useMemo(() => callNames(items), [items]);
  return { session, broken: view.kind === 'broken', parts: open?.parts, items, found, names };
}

/** The thing whose card is open. Closing gives the focus back to it. */
function useCard(root: RefObject<HTMLDivElement | null>, found: Summoned | null) {
  const [chosen, setChosen] = useState<string>();
  const thing = found && [...found.books, ...found.figures].flat().find((t) => t.id === chosen);
  const close = () => {
    const id = chosen;
    setChosen(undefined);
    requestAnimationFrame(() => root.current?.querySelector<HTMLElement>(`[data-summoned="${CSS.escape(id ?? '')}"]`)?.focus());
  };
  return { chosen, choose: setChosen, thing, close };
}

const Broken = ({ onRetry }: { onRetry: () => void }) => (
  <div className="state state--error" role="alert">
    <p className="state__title">The Summoning could not be opened. Nothing was lost.</p>
    <button className="button button--primary" type="button" onClick={onRetry}>
      Retry
    </button>
  </div>
);

export function SummoningRoom({ items: read, rooms, onCalled, onGo }: SummoningRoomProps) {
  const root = useRef<HTMLDivElement>(null);
  const { typed, setTyped, called, call } = useCall(onCalled);
  const { session, broken, parts, items, found, names } = useSummoned(read, called);
  const { chosen, choose, thing, close } = useCard(root, found);
  const zoom = useRoomZoom();
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !thing) return;
    e.preventDefault();
    close();
  };
  if (broken) return <Broken onRetry={() => void session.open()} />;
  return (
    <div ref={root} className="library hall" onKeyDown={onKey}>
      <div className="library__top">
        {rooms}
        <label className="hall__call">
          Call a name
          {/* The room is for calling a name, so the field has the focus when it opens. */}
          <input type="search" autoFocus value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && call(typed)} />
        </label>
        <p className="muted hall__answer" role="status">
          {found?.answer}
        </p>
      </div>
      <div className="library__body">
        <section className="hall__stage" aria-label="The Summoning" style={{ '--closer': zoom } as CSSProperties}>
          {!found ? <p className="hall__empty">Opening the Summoning…</p> : found.total ? <Shelves found={found} chosen={chosen} onPress={choose} /> : <Empty called={called.trim()} names={names} onName={call} />}
        </section>
        {thing && <Card thing={thing} items={items} parts={parts!} onGo={onGo} onClose={close} />}
      </div>
    </div>
  );
}
