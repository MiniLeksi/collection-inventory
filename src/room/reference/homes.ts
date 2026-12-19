// Tests only (package P4c): homes to start from. The approved prototype's two rooms (without cobwebs and stickers,
// which follow the wood in P13a), and small homes built by hand for the edge cases.
import type { Furnished } from '../carpentry';
import type { Home } from '../home';
import { withLooks } from '../saving';
import type { Thing } from '../things';
import type { RoomName, Wall } from '../wall';
import { plainWalls, hangingsFrom } from './carpentry';
import { loadPrototype, boardIds, spotsFrom, thingFrom, wallFrom, type Prototype } from './prototype';

/* eslint-disable @typescript-eslint/no-explicit-any -- the prototype is untyped JavaScript */
type Any = any;

/** A home to start from, how each thing looks before the owner's looks, and which things the owner has. */
export interface Start {
  home: Home;
  base: (id: string) => Thing;
  /** Things the owner has: each must always be in exactly one place, a room or the box. */
  owned: ReadonlySet<string>;
}

function furnished(proto: Prototype, state: Any, base: (id: string) => Thing): Furnished {
  const looks = { ...proto.c.state.look };
  return {
    wall: wallFrom(state),
    state: { spots: spotsFrom(state.P, boardIds(state)), box: [...proto.c.state.box], ...(Object.keys(looks).length ? { looks } : {}) },
    hangings: hangingsFrom(proto, state.hang),
    thing: withLooks(base, looks),
  };
}

/** Both rooms of the approved prototype, the owner standing in `here`. */
export async function prototypeStart(here: RoomName): Promise<Start> {
  const proto = plainWalls(await loadPrototype(here));
  const c = proto.c;
  const P = proto as Any;
  const kinds = new Map<string, Thing>();
  const base = (id: string): Thing => {
    let t = kinds.get(id);
    if (!t) {
      t = thingFrom(proto.base(id));
      if (t.shape !== 'decoration' && c.stat(id) !== 'own') t = { ...t, placeOnly: true };
      kinds.set(id, t);
    }
    return t;
  };
  const there = P.around(c.state);
  const home: Home = { here: furnished(proto, c.state, base), there: furnished(proto, { ...there, hang: there.hang.filter((h: Any) => !P.HANG[h.k].web && !h.on) }, base) };
  const all = [...Object.keys(c.state.P), ...Object.keys(there.P), ...c.state.box];
  return { home, base, owned: new Set(all.filter((k) => base(k).shape !== 'decoration' && !base(k).placeOnly)) };
}

/** A wall with these bookcases and nothing built in moved. */
export const wallOf = (room: RoomName, bookcases: Wall['bookcases'], shelves: Wall['shelves'] = []): Wall => ({ room, bookcases, shelves, built: { bay: 0, box: 0 } });

/** A plain book. */
export const book = (id: string, w = 30, h = 140): Thing => ({ id, shape: 'book', name: `Book ${id}`, w, h });
