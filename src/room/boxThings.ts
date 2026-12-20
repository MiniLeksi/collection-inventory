// A thing as it shows in the unpacking box (package P9, spec U1 and U3): standing upright at its own size, with the
// spine the owner gave it. It is on no shelf, so it has no place on the wall.
import type { Item } from '../domain/item';
import type { InSeries, LibraryThing } from './library';
import { spineOf } from './spines';
import type { Look, Thing } from './things';

export const IN_THE_BOX = 'The unpacking box';

export function boxThing(item: Item, { size, look, series }: { size: Pick<Thing, 'w' | 'h'>; look?: Look; series?: InSeries }): LibraryThing {
  const { w, h } = size;
  return {
    id: item.id,
    item,
    spot: { on: '', x: 0, pose: 'stand' },
    box: { x: 0, y: 0, w, h },
    board: IN_THE_BOX,
    boardId: '',
    column: 0,
    owned: true,
    spine: spineOf(item, { look, series }),
    size: { w, h },
    ...(look ? { look } : {}),
    ...(series ? { series } : {}),
  };
}
