// A whole series out of the unpacking box at once (spec U9 and U10, decision 196): what waits in the box as stacks, one
// for each series, and a stack put on a shelf, all its volumes side by side in order. The rules of the shelves are
// place.ts and aim.ts, standing side by side is row.ts; one thing alone goes exactly as it does without stacks (unpacking.ts).
import { normalize } from '../domain/search';
import { dropRefusal, saved, type Outcome, type RoomState } from './actions';
import { aimAt, crateOf, type Aim } from './aim';
import type { LibraryThing } from './library';
import { Placer, STANDING } from './place';
import { aimRow, rowOnBoard, type Row, type Unit } from './row';
import { settle, type Layout } from './support';
import type { Box, Spots } from './things';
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

/** The volumes as they will stand on a shelf: upright. */
const upright = (ids: readonly string[]): Unit[] => ids.map((id) => ({ id, how: STANDING, up: {} }));

/** Where a carried stack would land with its first volume's top left corner at x, y (room units); `rest` is what stands there now. */
export function aimStack(L: Layout, { ids, rest }: { ids: readonly string[]; rest: Spots }, at: { x: number; y: number; crate: Box }): Aim {
  if (ids.length === 1) return aimAt(L, { id: ids[0]!, how: STANDING, rest, up: {} }, at);
  const aim = aimRow(L, { units: upright(ids), held: ids[0]!, rest }, at);
  return aim.kind === 'land' ? { kind: 'land', on: aim.on, x: at.x - L.board(aim.on)!.x, spots: settle(L, aim.spots)[0] } : aim;
}

/** The stack out of the box, where it landed; what does not fit stays in the box. */
function placed(L: Layout, state: RoomState, { ids, on, name, row }: Which & { on: string; row: Row }): Outcome {
  const out = new Set(row.done.map((u) => u.id));
  const left = ids.length - out.size;
  const where = `are on: ${L.board(on)!.name}.`;
  const say = left ? `${out.size} of ${name} ${where} ${left} did not fit and ${left === 1 ? 'is' : 'are'} still in the box.` : `All ${ids.length} of ${name} ${where}`;
  return saved(L, { ...state, spots: row.spots, box: state.box.filter((k) => !out.has(k)) }, say);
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
        const aim = aimRow(L, { units: upright(ids), held: ids[0]!, rest: state.spots }, { x, y, crate: crateOf(home.here.wall) });
        if (aim.kind === 'box') return { state, say: '', changed: false }; // it is there already
        if (aim.kind === 'none') return { state, say: dropRefusal(aim.why), changed: false };
        return placed(L, state, { ids, name, on: aim.on, row: aim });
      });

/** A stack onto a shelf chosen from the list, after what stands there. */
export const putStackOn = ({ ids, name, board }: Which & { board: string }) =>
  ids.length === 1
    ? putOn({ ids, board })
    : inBox(ids, (L, state) => {
        const b = L.board(board);
        if (!b) return { state, say: SHELF_GONE, changed: false };
        const placer = new Placer(L);
        const row = rowOnBoard(placer, state.spots, { units: upright(ids), on: board, x: placer.end(state.spots, b) });
        return row.done.length ? placed(L, state, { ids, name, on: board, row }) : { state, say: dropRefusal(placer.why), changed: false };
      });
