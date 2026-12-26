// What is drawn while several are carried (spec MT3 and FP8): on one line, a figure that sits with its lap on that line
// and its legs under it, also when it is picked up from the floor, where it stood.
import { describe, expect, it } from 'vitest';
import { layoutFor } from '../carpentry';
import { libraryHome, libraryOf } from '../library';
import type { RoomPart } from '../parts';
import { at, look } from '../reference/figureRooms';
import { drawnBox } from '../sitting';
import { drawnTogether } from './heldTogether';

const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 3000, name: 'Oak', width: 720 };
const figure = (id: string) => ({ id, type: 'Figure' as const, names: [id], status: 'Owned' as const, createdAt: '', updatedAt: '' });

function carried(places: RoomPart[], held: string) {
  const items = ['f1', 'f2'].map(figure);
  const parts = [oak, ...places];
  const library = libraryOf(items, parts, 'lib');
  const units = ['f1', 'f2'].map((id) => ({ id, how: { pose: 'stand' as const }, up: {} }));
  const drawn = drawnTogether(layoutFor(libraryHome(items, parts, 'lib').shown.here), { units, held }, new Map(library.things.map((t) => [t.id, t])));
  return Object.fromEntries(drawn.map((t) => [t.id, { line: t.box.y + t.box.h, ...('item' in t ? drawnBox(t) : t.box) }]));
}

describe('FP8 a sitting figure among several carried', () => {
  it.each([
    ['on a shelf', at('f1', 100)],
    ['on the floor', at('f1', 1300, { on: 'floor' })],
  ])('picked up %s it sits in the hand beside one that stands', (_, place) => {
    const { f1, f2 } = carried([look('f1', { sit: 0.4 }), place, at('f2', 200)], 'f2');
    expect(f1!.line).toBe(f2!.line); // one line: the lap and the other's foot
    expect(f1).toMatchObject({ h: 100, y: f1!.line - 60 });
    expect(f2).toMatchObject({ h: 100, y: f2!.line - 100 });
  });
});
