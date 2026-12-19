// Tests only: random carpentry, made the same way on the prototype and on ours (package P4b stage 4).
import type { Seen } from './carpentry';
import { dividerFrom, type Prototype } from './prototype';
import type { Cut } from './carpentry';
import { addRow, bookcaseHeight, bookcaseWidth, dropRow, freeEnd, rowHeight, rowLength, rowThickness, shove } from '../rows';
import { rowBoardId } from '../bookcase';
import { closeGaps, openGap } from '../gaps';
import { dividerFoot, dividerLength, dividerThickness, dropDivider, makeRoom, newDivider, setDivider } from '../dividers';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

export const pick = <T,>(R: (n: number) => number, l: readonly T[]): T => l[R(l.length)]!;

/** The board under row j dragged by dy, as the prototype's drag ends it (its `saw` and `sawn`). */
function shoveTheirs(proto: Prototype, { id, j, dy }: { id: string; j: number; dy: number }) {
  const c = proto.c;
  const n = c.shove(id, j, dy);
  if (n && n.o) c.save({ ...n.o }, n.why ? c.tell(n.why) : 'Moved.');
  else c.setState({ say: n && n.why ? c.tell(n.why) : '' });
}

/** One random piece of carpentry on a random bookcase and row. */
export function rowCut(proto: Prototype, R: (n: number) => number, only?: string): Cut {
  const c = proto.c;
  const q = only ? c.kase(only) : pick(R, c.state.cases as Any[]);
  const id: string = q.id;
  const n = (q.rows ?? [1, 2, 3, 4]).length;
  const j = R(n);
  const kinds = [...rowSizes(proto, R, { id, j }), ...rowSets(proto, R, { q, j, n })];
  return kinds[R(kinds.length)]!();
}

/** The cuts that change one row's sizes. */
function rowSizes(proto: Prototype, R: (n: number) => number, { id, j }: { id: string; j: number }): Array<() => Cut> {
  const c = proto.c;
  return [
    () => {
      const v = pick(R, [40, 60, 100, 140, 152, 180, 250, 300, 420, 500]);
      return { what: `row ${j} of ${id} ${v} high`, theirs: () => c.rowH(id, j, v), mine: (r) => rowHeight(r, { id, j, want: v }) };
    },
    () => {
      const v = pick(R, [4, 8, 12, 14, 20, 30, 42, 60]);
      return { what: `row ${j} of ${id} ${v} thick`, theirs: () => c.rowT(id, j, v), mine: (r) => rowThickness(r, { id, j, want: v }) };
    },
    () => {
      const v = pick(R, [30, 60, 100, 200, 295, 305, 309, 400, 500, 640, 695, 700, 755, 900]);
      return { what: `row ${j} of ${id} ${v} long`, theirs: () => c.rowL(id, j, v), mine: (r) => rowLength(r, { id, j, want: v }) };
    },
    () => {
      const side = pick(R, ['left', 'right'] as const);
      return { what: `row ${j} of ${id} cut at the ${side}`, theirs: () => c.free(id, j, side[0]), mine: (r) => freeEnd(r, { id, j, side }) };
    },
  ];
}

/** The cuts that add or take out rows, change the whole bookcase, or close and open gaps. */
function rowSets(proto: Prototype, R: (n: number) => number, { q, j, n }: { q: Any; j: number; n: number }): Array<() => Cut> {
  const c = proto.c;
  const id: string = q.id;
  return [
    () => {
      const at = R(n + 1);
      return { what: `a row added to ${id} at ${at}`, theirs: () => c.addRow(id, at), mine: (r) => addRow(r, { id, j: at }) };
    },
    () => {
      const yes = R(2) === 1;
      return { what: `row ${j} of ${id} taken out${yes ? ', yes' : ''}`, theirs: () => c.dropRow(id, j, yes), mine: (r) => dropRow(r, { id, j, yes }) };
    },
    () => {
      const dy = pick(R, [-200, -60, -20, -5, 5, 20, 60, 200]);
      return { what: `the board under row ${j} of ${id} dragged ${dy}`, theirs: () => shoveTheirs(proto, { id, j, dy }), mine: (r) => shove(r, { id, j, dy }) };
    },
    () => {
      const v = pick(R, [200, 240, 400, 560, 700, 760, 900, 1200, 1400, 1600]);
      return { what: `${id} ${v} wide`, theirs: () => c.caseW(id, v), mine: (r) => bookcaseWidth(r, { id, want: v }) };
    },
    () => {
      const board = rowBoardId(id, q.rows?.[j]?.id ?? `s${j + 1}`);
      return { what: `gaps closed on ${board}`, theirs: () => (proto as Any).rowTight(c, id, j), mine: (r) => closeGaps(r, { board }) };
    },
    () => {
      const P = c.state.P;
      const k = pick(R, Object.keys(P));
      return { what: `a gap after ${k}`, theirs: () => ((c.state.sel = k), c.widen()), mine: (r) => openGap(r, { id: k }) };
    },
    () => {
      const v = pick(R, [150, 220, 400, 600, 700, 900, 1100, 1260, 1400]);
      return { what: `${id} ${v} high`, theirs: () => c.caseH(id, v), mine: (r) => bookcaseHeight(r, { id, want: v }) };
    },
  ];
}

/** One random change to a divider: a new one, moved, longer, thicker, on another row, taken out, or room made. */
export function dividerCut(proto: Prototype, R: (n: number) => number, seen: Seen): Cut {
  const c = proto.c;
  if (seen.wish && R(3) === 0) {
    const wish = seen.wish;
    return { what: `room made for ${wish.divider.id}`, theirs: () => c.aside(), mine: (r) => makeRoom(r, wish) };
  }
  const q = pick(R, c.state.cases as Any[]);
  const id: string = q.id;
  const n = (q.rows ?? [1, 2, 3, 4]).length;
  const raw = (q.div ?? []) as Any[];
  if (!raw.length || R(4) === 0) {
    const [ja, jb] = [R(n), R(n)].sort((a, b) => a - b) as [number, number];
    const v = c.view();
    const middle = (v.x0 + v.x1) / 2;
    return { what: `a divider in ${id}, rows ${ja} to ${jb}`, theirs: () => c.newDiv(id, ja, jb), mine: (r) => newDivider(r, { id, ja, jb, middle }) };
  }
  const d = pick(R, raw);
  const kinds: Array<() => Cut> = [
    () => {
      const x = pick(R, [-40, 0, 20, 100, 200, 300, 333, 400, 550, 640, 700, 900]);
      return { what: `${d.id} moved to ${x}`, theirs: () => c.divSet(id, { ...d, x }, 'place'), mine: (r) => setDivider(r, { id, d: { ...dividerFrom(d), x }, key: 'place' }) };
    },
    () => ({ what: `${d.id} taken out`, theirs: () => c.dropDiv(id, d.id), mine: (r) => dropDivider(r, { id, divider: d.id }) }),
    () => {
      const L = pick(R, [10, 24, 40, 80, 150, 166, 300, 500, 900]);
      return { what: `${d.id} ${L} long`, theirs: () => c.divL(id, d.id, L), mine: (r) => dividerLength(r, { id, divider: d.id, want: L }) };
    },
    () => {
      const t = pick(R, [4, 8, 14, 20, 42, 60]);
      return { what: `${d.id} ${t} thick`, theirs: () => c.divT(id, d.id, t), mine: (r) => dividerThickness(r, { id, divider: d.id, want: t }) };
    },
    () => {
      const j = R(n);
      return { what: `${d.id} on row ${j}`, theirs: () => c.divOn(id, d.id, j), mine: (r) => dividerFoot(r, { id, divider: d.id, j }) };
    },
  ];
  return kinds[R(kinds.length)]!();
}

/** Any random piece of carpentry on one bookcase. */
export function randomCut(proto: Prototype, R: (n: number) => number, { seen, only }: { seen: Seen; only?: string }): Cut {
  return only || R(2) ? rowCut(proto, R, only) : dividerCut(proto, R, seen);
}
