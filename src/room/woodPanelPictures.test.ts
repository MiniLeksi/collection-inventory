// The pictures on the Carpentry panel's buttons (package P7b, spec W13): as in the approved prototype's buttons.js,
// each bookcase is shown as itself, a new one as a small sample, each "Made of" choice as the same bookcase in that
// look. Pure: which picture each control carries; how it is drawn is ui/WoodPicture.tsx.
import { describe, expect, it } from 'vitest';
import type { Bookcase } from './bookcase';
import { panelFor } from './bookcasePanel';
import { libraryOf } from './library';
import type { Wall, WallShelf } from './wall';
import type { Control, PanelKit, Picture, WoodRef } from './woodPanel';

const base = libraryOf([], []).wall;
const kit: PanelKit = { thingsOn: () => 0, middle: () => 0, wish: null };
const controls = (wall: Wall, ref: WoodRef): Control[] => panelFor(wall, ref, kit).groups.flatMap((g) => g.controls);
const pictureOf = (c: Control): Picture | undefined => (c.kind === 'choose' || c.kind === 'button' ? c.picture : undefined);
const byKey = (wall: Wall, key: string) => pictureOf(controls(wall, { kind: 'wall' }).find((c) => c.key === key)!);

const odd: Bookcase = { id: 'odd', x: 3400, name: 'Odd one', width: 1400, shape: 'coffin', rows: Array.from({ length: 8 }, (_, i) => ({ id: `r${i}`, height: 60, thickness: 42 })) };
const board: WallShelf = { id: 'w1', name: 'Wall shelf 1', x: 100, y: 300, w: 200 } as WallShelf;
const column: WallShelf = { id: 'p1', name: 'Plinth 1', x: 600, y: 700, w: 110, plinth: true } as WallShelf;

describe('W13 the pictures of the bookcases there are', () => {
  it('each bookcase to change is shown as itself: its own width, rows, dividers and look', () => {
    const wall: Wall = { ...base, bookcases: [...base.bookcases, odd] };
    for (const c of wall.bookcases) {
      const picture = byKey(wall, c.id);
      expect(picture).toMatchObject({ kind: 'bookcase' });
      expect(picture?.kind === 'bookcase' && picture.bookcase).toBe(c);
    }
  });

  it('a wall shelf to change shows a shelf, a plinth a plinth', () => {
    const wall: Wall = { ...base, shelves: [board, column] };
    expect(byKey(wall, 'w1')).toEqual({ kind: 'shelf' });
    expect(byKey(wall, 'p1')).toEqual({ kind: 'plinth' });
  });
});

describe('W13 the pictures of what can be added', () => {
  it('a new bookcase is the prototype’s small wooden sample (520 wide, three rows), then a wall shelf and a plinth', () => {
    const picture = byKey(base, 'case');
    expect(picture?.kind === 'bookcase' && picture.bookcase).toMatchObject({ width: 520, rows: [{ height: 205, thickness: 18 }, { height: 205 }, { height: 205 }] });
    expect(picture?.kind === 'bookcase' && picture.bookcase.shape).toBeUndefined();
    expect(byKey(base, 'shelf')).toEqual({ kind: 'shelf' });
    expect(byKey(base, 'plinth')).toEqual({ kind: 'plinth' });
  });

  it('“Made of” shows the same sample in each of the four looks, so only the look differs', () => {
    const made = controls(base, { kind: 'bookcase', id: base.bookcases[0]!.id }).find((c) => c.key === 'look')!;
    if (made.kind !== 'pressed') throw new Error('Made of is not a choice of one');
    const samples = made.options.map((o) => (o.picture?.kind === 'bookcase' ? o.picture.bookcase : undefined));
    expect(samples.map((s) => s?.shape)).toEqual([undefined, 'glass', 'stone', 'coffin']);
    for (const s of samples) expect({ width: s?.width, rows: s?.rows }).toEqual({ width: samples[0]!.width, rows: samples[0]!.rows });
    expect(new Set(samples.map((s) => s?.id)).size).toBe(4); // each its own, so its shape is worked out for its own look
  });
});
