// A whole series out of the unpacking box at once (spec U9 and U10, decision 196): what waits in the box as stacks, one
// for each series, and a stack put on a shelf, all its volumes side by side in order. The rules of the shelves are
// place.ts and aim.ts; one thing alone goes exactly as it does without stacks (unpacking.ts).
import { normalize } from '../domain/search';
import { dropRefusal, saved, type Outcome, type RoomState } from './actions';
import { aimAt, crateOf, type Aim } from './aim';
import type { Board } from './bookcase';
import type { LibraryThing } from './library';
import { outwards, Placer, STANDING } from './place';
import { gapsOn, rootOf, settle, type Layout } from './support';
import { sizeOf, type Box, type Spots } from './things';
import { dropFromBox, inBox, putOn, SHELF_GONE } from './unpacking';

export interface Stack {
  /** Its name on the page: no item's id starts like it. */
  id: string;
  /** The series, or what is written on the one thing it is. */
  name: string;
  /** In volume order, as they will stand. */
  things: readonly LibraryThing[];
}

const START = 'stack:';

/** What it stacks with: a manga by its series, a figure or a Pop by its own; anything else by itself. */
function kindred({ id, item, series }: LibraryThing): { key: string; name: string } {
  if (series) return { key: `manga ${series.key}`, name: series.name };
  const own = item.type === 'Figure' || item.type === 'Funko Pop' ? (item.series ?? '').trim() : '';
  return normalize(own) ? { key: `figures ${normalize(own)}`, name: own } : { key: id, name: '' };
}

const byVolume = (a: LibraryThing, b: LibraryThing) => (a.item.volume ?? Infinity) - (b.item.volume ?? Infinity);

/** What waits in the box as stacks, each where the first of it waits. */
export function stacksOf(box: readonly LibraryThing[]): Stack[] {
  const found = new Map<string, { name: string; things: LibraryThing[] }>();
  for (const thing of box) {
    const { key, name } = kindred(thing);
    const stack = found.get(key);
    if (stack) stack.things.push(thing);
    else found.set(key, { name, things: [thing] });
  }
  return [...found].map(([key, { name, things }]) => ({ id: `${START}${key}`, name: name || things[0]!.spine.name, things: things.toSorted(byVolume) }));
}

/** The stack with this name on the page, while there is still something in it. */
export const stackOf = (box: readonly LibraryThing[], id: string): Stack | undefined => (id.startsWith(START) ? stacksOf(box).find((s) => s.id === id) : undefined);

/** The volumes in words: "1 to 9, 12". Empty when none has a number. */
export function volumesOf({ things }: Stack): string {
  const numbers = [...new Set(things.flatMap((t) => t.item.volume ?? []))].sort((a, b) => a - b);
  const runs: Array<[number, number]> = [];
  for (const n of numbers) {
    const last = runs.at(-1);
    if (last && n === last[1] + 1) last[1] = n;
    else runs.push([n, n]);
  }
  return runs.map(([a, b]) => (a === b ? `${a}` : b === a + 1 ? `${a}, ${b}` : `${a} to ${b}`)).join(', ');
}

/** Where a stack is to go: along which board, starting how far from its left end. */
interface Along {
  ids: readonly string[];
  on: string;
  x: number;
}

type Size = readonly [w: number, h: number];

/** Whether these stand side by side from x under what is above the board: a coffin's sides slant, a row above may be cut back. */
function clearAbove(B: Board, sizes: readonly Size[], x: number): boolean {
  let left = B.x + x;
  return sizes.every(([w, h]) => {
    const fits = h <= B.cap!(left, left + w) + 0.01;
    left += w;
    return fits;
  });
}

/** The start nearest to x from which all of these stand in one gap; null when there is none (B-047). */
function roomForAll(gaps: ReadonlyArray<[number, number]>, { B, sizes, x }: { B: Board; sizes: readonly Size[]; x: number }): number | null {
  const total = sizes.reduce((sum, [w]) => sum + w, 0);
  const starts = gaps.flatMap(([a, e]) => {
    const last = e - total;
    if (last < a) return [];
    const near = Math.max(a, Math.min(last, x));
    if (!B.odd || !B.cap) return [near];
    for (const at of outwards(near, { step: 1, most: last - a })) if (at >= a && at <= last && clearAbove(B, sizes, at)) return [at];
    return [];
  });
  return starts.sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0] ?? null;
}

/** Where the first volume goes: in the nearest gap with room for all, else at the start of the nearest that has room for it. */
function startOf(placer: Placer, spots: Spots, { ids, B, x }: { ids: readonly string[]; B: Board; x: number }): number {
  const sizes = ids.map((id) => sizeOf(placer.L.thing(id), STANDING));
  const all = gapsOn(placer.L, spots, B);
  const start = roomForAll(all, { B, sizes: sizes.filter(([, h]) => h <= B.c + 0.01), x }); // one too tall for the shelf is left out
  if (start !== null) return start;
  const away = ([a, e]: [number, number]) => Math.max(a - x, x - e, 0);
  const gaps = all.filter(([a, e]) => e - a >= sizes[0]![0] - 0.01);
  return gaps.sort((p, q) => away(p) - away(q))[0]?.[0] ?? x;
}

/**
 * The volumes side by side from there, in order and only ever further right, so the series reads as it should. The
 * first that finds no room ends it (one too tall for that shelf is only left out).
 */
function sideBySide(placer: Placer, spots: Spots, { ids, on, x }: Along): { spots: Spots; done: string[] } {
  let N = spots;
  let px = startOf(placer, spots, { ids, B: placer.L.board(on)!, x });
  const done: string[] = [];
  for (const id of ids) {
    placer.why = '';
    const T = placer.put(N, { id, how: STANDING, on, x: px });
    if (!T && placer.why === 'tall') continue;
    if (!T || (done.length && T[id]!.x < px - 0.5)) break;
    N = T;
    done.push(id);
    px = N[id]!.x + sizeOf(placer.L.thing(id), STANDING)[0];
  }
  return { spots: N, done };
}

/** Where a carried stack would land with its first volume's top left corner at x, y (room units); `rest` is what stands there now. */
export function aimStack(L: Layout, { ids, rest }: { ids: readonly string[]; rest: Spots }, at: { x: number; y: number; crate: Box }): Aim {
  const aim = aimAt(L, { id: ids[0]!, how: STANDING, rest, up: {} }, at);
  if (aim.kind !== 'land' || ids.length === 1) return aim;
  const [on] = rootOf(L, rest, aim.on); // let go over something that carries: beside it, on its shelf
  const x = at.x - L.board(on)!.x;
  const placer = new Placer(L);
  const row = sideBySide(placer, rest, { ids, on, x });
  return row.done.length ? { kind: 'land', on, x, spots: settle(L, row.spots)[0] } : { kind: 'none', why: placer.why };
}

/** The stack out of the box, onto that board; what does not fit stays in the box. */
function placed(L: Layout, state: RoomState, { ids, on, x, name }: Along & { name: string }): Outcome {
  const placer = new Placer(L);
  const { spots, done } = sideBySide(placer, state.spots, { ids, on, x });
  if (!done.length) return { state, say: dropRefusal(placer.why), changed: false };
  const out = new Set(done);
  const left = ids.length - done.length;
  const where = `are on: ${L.board(on)!.name}.`;
  const say = left ? `${done.length} of ${name} ${where} ${left} did not fit and ${left === 1 ? 'is' : 'are'} still in the box.` : `All ${ids.length} of ${name} ${where}`;
  return saved(L, { ...state, spots, box: state.box.filter((k) => !out.has(k)) }, say);
}

interface Which {
  ids: readonly string[];
  name: string;
}

/** A stack let go with its first volume's top left corner at x, y (room units): it lands, or stays in the box. */
export const dropStack = ({ ids, name, x, y }: Which & { x: number; y: number }) =>
  ids.length === 1
    ? dropFromBox({ id: ids[0]!, x, y })
    : inBox(ids, (L, state, home) => {
        const aim = aimStack(L, { ids, rest: state.spots }, { x, y, crate: crateOf(home.here.wall) });
        if (aim.kind === 'box') return { state, say: '', changed: false }; // it is there already
        if (aim.kind === 'none') return { state, say: dropRefusal(aim.why), changed: false };
        return placed(L, state, { ids, name, on: aim.on, x: aim.x });
      });

/** A stack onto a shelf chosen from the list, after what stands there. */
export const putStackOn = ({ ids, name, board }: Which & { board: string }) =>
  ids.length === 1
    ? putOn({ ids, board })
    : inBox(ids, (L, state) => {
        const b = L.board(board);
        return b ? placed(L, state, { ids, name, on: board, x: new Placer(L).end(state.spots, b) }) : { state, say: SHELF_GONE, changed: false };
      });
