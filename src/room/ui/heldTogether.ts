// What is drawn while several chosen things are carried (spec MT3): side by side as they will stand, on one line, with
// what lies on each, and the held one under the pointer.
import { offsetIn, type Unit } from '../row';
import type { Layout } from '../support';
import { sizeOf } from '../things';
import type { Drawable } from './dragShow';

/** The most that are drawn, those nearest the held one: the outline shows where all of them go. */
const DRAWN = 12;

/** The held one first, its top left corner at 0, 0; the others in their places beside it. */
export function drawnTogether(L: Layout, { units, held }: { units: readonly Unit[]; held: string }, things: ReadonlyMap<string, Drawable>): Drawable[] {
  const at = units.findIndex((u) => u.id === held);
  const from = Math.max(0, Math.min(at - DRAWN / 2, units.length - DRAWN));
  const near = units.slice(from, from + DRAWN);
  const [zero, foot] = [offsetIn(L, near, held), sizeOf(L.thing(held), units[at]!.how)[1]];
  const drawn = near.flatMap((u) => {
    const thing = things.get(u.id);
    if (!thing || !('item' in thing)) return []; // only things of the collection are chosen
    const [w, h] = sizeOf(L.thing(u.id), u.how);
    const { on, x: along } = thing.spot;
    const box = { x: offsetIn(L, near, u.id) - zero, y: foot - h, w, h };
    const load = Object.keys(u.up).flatMap((k) => {
      const t = things.get(k);
      return t ? [{ ...t, box: { ...t.box, x: box.x + t.box.x - thing.box.x, y: box.y + t.box.y - thing.box.y } }] : [];
    });
    const { sit } = L.thing(u.id);
    return [{ ...thing, spot: { ...u.how, on, x: along }, box, ...(sit && thing.size.h > h ? { drop: thing.size.h - h } : {}) }, ...load];
  });
  return drawn.toSorted((a, b) => Number(b.id === held) - Number(a.id === held));
}
