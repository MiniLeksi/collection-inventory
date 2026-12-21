// The approved prototype as a reference for the room rules (package P4b). Tests load the prototype's own code
// (prototypes/round-4, through its check.mjs) and compare its answers with src/room's, on the same rooms.
// Only for tests: the app never loads the prototype. Tests that use it run without a page (`@vitest-environment node`).
import { rowBoardId, type Bookcase, type Divider } from '../bookcase';
import type { Layout } from '../support';
import { layoutOf } from '../support';
import type { Spot, Spots, Thing } from '../things';
import type { RoomName, Wall } from '../wall';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

export interface Prototype {
  /** The prototype's room component, with its state. */
  c: Any;
  /** A thing with the owner's look (its own sizes and colours). */
  item: (id: string) => Any;
  /** A thing as the collection describes it, before any look. */
  base: (id: string) => Any;
}

/** A fresh prototype, standing in the Library or the Crypt. */
export async function loadPrototype(home: RoomName = 'lib'): Promise<Prototype> {
  // @ts-expect-error the prototype is plain JavaScript without types
  const { mk } = await import('../../../prototypes/round-4/check.mjs');
  return mk(false, home) as Prototype;
}

/** The prototype's divider as ours. */
export const dividerFrom = (d: Any): Divider => ({ id: d.id, x: d.x, thickness: d.t, from: d.a, to: d.b, ...(d.k != null ? { height: d.k } : {}) });

/** The prototype's bookcase as ours. */
export function bookcaseFrom(c: Any): Bookcase {
  return {
    id: c.id,
    x: c.x,
    name: c.n,
    ...(c.w ? { width: c.w } : {}),
    ...(c.rows ? { rows: c.rows.map((r: Any) => ({ id: r.id, height: r.h, thickness: r.t, ...(r.l ? { left: r.l } : {}), ...(r.r ? { right: r.r } : {}), ...(r.side === 'l' ? { side: 'left' } : {}) })) } : {}),
    ...(c.div ? { dividers: c.div.map(dividerFrom) } : {}),
    ...(c.k ? { shape: c.k } : {}),
  };
}

export function wallFrom(state: Any): Wall {
  return {
    room: state.room,
    bookcases: state.cases.map(bookcaseFrom),
    shelves: state.sh.map((b: Any) => ({ id: b.id, x: b.x, y: b.y, w: b.w, name: b.n, ...(b.t ? { thickness: b.t } : {}), ...(b.k === 'plinth' ? { plinth: true } : {}) })),
    built: state.fu,
  };
}

/** The prototype names a row's board `<bookcase><row>`; ours is `<bookcase>:<row>`. */
export function boardIds(state: Any): Map<string, string> {
  const m = new Map<string, string>();
  for (const c of state.cases) for (const r of bookcaseFrom(c).rows ?? [{ id: 's1' }, { id: 's2' }, { id: 's3' }, { id: 's4' }]) m.set(c.id + r.id, rowBoardId(c.id, r.id));
  return m;
}

export function thingFrom(i: Any): Thing {
  const shape = i.k === 'book' ? 'book' : i.k === 'fig' ? 'figure' : i.k === 'pop' ? 'pop' : 'decoration';
  return {
    id: i.id,
    shape,
    name: i.n,
    w: i.w,
    h: i.h,
    ...(i.kind === 'CD' ? { cd: true } : {}),
    ...(i.vs ? { views: i.vs.map((v: Any) => ({ w: v.w, h: v.h, ...(v.box ? { box: true } : {}) })) } : {}),
    ...(i.z && i.z !== 1 ? { scale: i.z } : {}),
    ...(shape === 'decoration' ? { art: i.k } : {}),
  };
}

export function spotFrom(p: Any, ids: Map<string, string>): Spot {
  return {
    on: ids.get(p.s) ?? p.s,
    x: p.x,
    pose: p.p,
    ...(p.a ? { angle: p.a } : {}),
    ...(p.f ? { flipped: true } : {}),
    ...(p.v ? { view: p.v } : {}),
  };
}

export function spotsFrom(P: Any, ids: Map<string, string>): Spots {
  return Object.fromEntries(Object.keys(P).map((k) => [k, spotFrom(P[k], ids)]));
}

/** Our layout and spots for the room the prototype stands in now. */
export function ours(proto: Prototype, P: Any = proto.c.state.P): { L: Layout; spots: Spots; ids: Map<string, string> } {
  const state = proto.c.state;
  const ids = boardIds(state);
  // A thing of the collection that is not owned only keeps its place (decision 84).
  const thing = (id: string) => {
    const t = thingFrom(proto.item(id));
    return t.shape !== 'decoration' && proto.c.stat(id) !== 'own' ? { ...t, placeOnly: true } : t;
  };
  // Measured now: the prototype's looks change when it acts, and this room must keep the sizes it had.
  const now = new Map([...Object.keys(P), ...state.box].map((k) => [k, thing(k)]));
  return { L: layoutOf(wallFrom(state), (id) => now.get(id) ?? thing(id)), spots: spotsFrom(P, ids), ids };
}
