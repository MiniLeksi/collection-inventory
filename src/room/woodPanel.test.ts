// The Carpentry panel with nothing in particular chosen, and for a wall shelf or a plinth (package P7a, spec W1 and
// W5), checked control by control (package P14: the StrykerJS run found this file barely tried outside the screen
// tests). Every button and slider must make the same action as the carpentry it stands for. Also: what the panel
// falls back to when the chosen wood is gone, and which wood an action just made.
import { describe, expect, it } from 'vitest';
import type { Bookcase } from './bookcase';
import { addBookcase, addPlinth, addWallShelf, compactWall, lengthenWallShelf, moveWallShelf, putAwayWallShelf, raiseWallShelf, thickenWallShelf } from './carpenter';
import type { Act } from './editing';
import type { Home } from './home';
import { libraryHome } from './library';
import { FLOOR, type Wall, type WallShelf } from './wall';
import { cm, refOf, resolved, SHELF_STEP, shelfPanel, wallPanel, type Control, type Panel, type PanelKit } from './woodPanel';

const board: WallShelf = { id: 'w1', name: 'Wall shelf 1', x: 1500, y: 300, w: 200 };
const thick: WallShelf = { id: 'w2', name: 'Wall shelf 2', x: 1900, y: 420, w: 150.6, thickness: 30 };
const column: WallShelf = { id: 'p1', name: 'Plinth 1', x: 2300, y: 700.4, w: 110, plinth: true };
const divided: Bookcase = { id: 'D', x: 2600, name: 'Divided', width: 500, rows: [{ id: 'r0', height: 150, thickness: 14 }, { id: 'r1', height: 150, thickness: 14 }], dividers: [{ id: 'd1', x: 100, thickness: 16, from: 'r0', to: 'r0' }] };

const start = libraryHome([], []).shown;
const bare: Wall = start.here.wall;
const wall: Wall = { ...bare, shelves: [board, thick, column], bookcases: [...bare.bookcases, divided] };
const home: Home = { ...start, here: { ...start.here, wall } };
const kit: PanelKit = { thingsOn: () => 0, middle: () => 777, wish: null };

const controlsOf = (p: Panel) => p.groups.flatMap((g) => g.controls);
function control<K extends Control['kind']>(p: Panel, key: string, kind: K): Extract<Control, { kind: K }> {
  const found = controlsOf(p).filter((c) => c.key === key && c.kind === kind);
  expect(found, `${kind} ${key}`).toHaveLength(1);
  return found[0] as Extract<Control, { kind: K }>;
}
let names = 0;
const run = (act: Act) => {
  names = 0;
  return act(home, (s) => `${s}-${++names}`, []);
};
const same = (made: Act, wanted: Act) => expect(run(made)).toEqual(run(wanted));

describe('cm: a measure as the prototype shows it', () => {
  it('seven room units to the centimetre, one decimal at most, no trailing zero', () => {
    expect([cm(0), cm(7), cm(70), cm(10), cm(3.5), cm(-14)]).toEqual(['0 cm', '1 cm', '10 cm', '1.4 cm', '0.5 cm', '-2 cm']);
  });
});

describe('W1 the panel with nothing chosen', () => {
  it('is titled Carpentry, with a tip, the furniture to add, the bookcases and wall shelves to change, and Compact', () => {
    const p = wallPanel(wall, kit);
    expect(p).toMatchObject({ ref: { kind: 'wall' }, title: 'Carpentry', lines: ['Choose a bookcase or a wall shelf to change it, or add one.'] });
    expect(p.groups.map((g) => [g.key, g.heading, g.layout])).toEqual([
      ['add', 'Furniture', 'tiles'],
      ['cases', 'Change a bookcase', 'tiles'],
      ['shelves', 'Wall shelves', 'tiles'],
      ['compact', undefined, undefined],
    ]);
  });

  it('with no wall shelves there is no heading for them', () => {
    expect(wallPanel(bare, kit).groups.map((g) => g.key)).toEqual(['add', 'cases', 'compact']);
  });

  it('a bookcase, a wall shelf and a plinth to add, the shelf and plinth where the owner looks', () => {
    const add = wallPanel(wall, kit).groups[0]!.controls as Extract<Control, { kind: 'button' }>[];
    expect(add.map((c) => [c.key, c.label, c.aria])).toEqual([
      ['case', 'Bookcase', 'Add a bookcase'],
      ['shelf', 'Wall shelf', 'Add a wall shelf'],
      ['plinth', 'Plinth', 'Add a plinth'],
    ]);
    same(add[0]!.act(), addBookcase());
    same(add[1]!.act(), addWallShelf({ middle: 777 }));
    same(add[2]!.act(), addPlinth({ middle: 777 }));
  });

  it('each bookcase and wall shelf by its name, choosing it', () => {
    const p = wallPanel(wall, kit);
    expect(p.groups[1]!.controls.map((c) => c.kind === 'choose' && [c.key, c.label, c.to])).toEqual(wall.bookcases.map((c) => [c.id, c.name, { kind: 'bookcase', id: c.id }]));
    expect(p.groups[2]!.controls.map((c) => c.kind === 'choose' && [c.key, c.label, c.to])).toEqual([board, thick, column].map((b) => [b.id, b.name, { kind: 'shelf', id: b.id }]));
  });

  it('Compact closes the gaps on the wall', () => {
    const compact = control(wallPanel(wall, kit), 'compact', 'button');
    expect(compact.label).toBe('Compact: close the gaps on the wall');
    same(compact.act(), compactWall());
  });
});

describe('W5 the panel of a wall shelf', () => {
  it('is titled Wall shelf, says what moves with it, and has its size, Move it and Put it away', () => {
    const p = shelfPanel(board);
    expect(p).toMatchObject({ ref: { kind: 'shelf', id: 'w1' }, title: 'Wall shelf', lines: ['What stands on it comes along when it moves.'] });
    expect(p.groups.map((g) => [g.key, g.heading, g.layout])).toEqual([['size', undefined, undefined], ['move', 'Move it', 'pair'], ['away', undefined, undefined]]);
  });

  it('its width, whole, from 70 to 900, in centimetres', () => {
    const width = control(shelfPanel(thick), 'width', 'range');
    expect(width).toMatchObject({ label: 'Width', value: 151, min: 70, max: 900 });
    expect(width.words(140)).toBe(cm(140));
    same(width.act(300), lengthenWallShelf({ id: 'w2', want: 300 }));
  });

  it('its thickness, 22 when none is stored, from 8 to 42; no height', () => {
    expect(control(shelfPanel(board), 'thickness', 'range')).toMatchObject({ label: 'Thickness', value: 22, min: 8, max: 42 });
    const t = control(shelfPanel(thick), 'thickness', 'range');
    expect(t.value).toBe(30);
    expect(t.words(14)).toBe(cm(14));
    same(t.act(12), thickenWallShelf({ id: 'w2', want: 12 }));
    expect(controlsOf(shelfPanel(board)).some((c) => c.key === 'height')).toBe(false);
  });

  it('moves a step left, right, up and down, held or tapped', () => {
    const moves = shelfPanel(board).groups[1]!.controls as Extract<Control, { kind: 'held' }>[];
    expect(moves.map((c) => [c.key, c.label])).toEqual([['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down']]);
    const steps = [[-SHELF_STEP, 0], [SHELF_STEP, 0], [0, -SHELF_STEP], [0, SHELF_STEP]] as const;
    moves.forEach((c, i) => same(c.act(true), moveWallShelf({ id: 'w1', dx: steps[i]![0], dy: steps[i]![1] })));
  });

  it('Put it away', () => {
    const away = control(shelfPanel(board), 'away', 'button');
    expect(away.label).toBe('Put it away');
    same(away.act(), putAwayWallShelf({ id: 'w1' }));
  });
});

describe('W5 the panel of a plinth', () => {
  it('is titled Plinth and says it is a stone column', () => {
    expect(shelfPanel(column)).toMatchObject({ title: 'Plinth', lines: ['A stone column for one big piece. What stands on it comes along.'] });
  });

  it('its height from the floor, whole, from 60 to 420, and no thickness', () => {
    const height = control(shelfPanel(column), 'height', 'range');
    expect(height).toMatchObject({ label: 'Height', value: Math.round(FLOOR - 700.4), min: 60, max: 420 });
    expect(height.words(70)).toBe(cm(70));
    same(height.act(200), raiseWallShelf({ id: 'p1', want: 200 }));
    expect(controlsOf(shelfPanel(column)).some((c) => c.key === 'thickness')).toBe(false);
  });

  it('moves only left and right', () => {
    const moves = shelfPanel(column).groups[1]!.controls as Extract<Control, { kind: 'held' }>[];
    expect(moves.map((c) => c.key)).toEqual(['left', 'right']);
    same(moves[0]!.act(false), moveWallShelf({ id: 'p1', dx: -SHELF_STEP, dy: 0 }));
    same(moves[1]!.act(false), moveWallShelf({ id: 'p1', dx: SHELF_STEP, dy: 0 }));
  });
});

describe('W5 resolved: the wood as it is now', () => {
  it('what is still there stays chosen', () => {
    for (const ref of [{ kind: 'wall' }, { kind: 'shelf', id: 'w1' }, { kind: 'bookcase', id: 'D' }, { kind: 'row', bookcase: 'D', row: 'r1' }, { kind: 'divider', bookcase: 'D', divider: 'd1' }] as const) {
      expect(resolved(wall, ref)).toEqual(ref);
    }
  });

  it('a wall shelf or bookcase that is gone falls back to the wall; a row or divider to its bookcase', () => {
    expect(resolved(wall, { kind: 'shelf', id: 'gone' })).toEqual({ kind: 'wall' });
    expect(resolved(wall, { kind: 'bookcase', id: 'gone' })).toEqual({ kind: 'wall' });
    expect(resolved(wall, { kind: 'row', bookcase: 'gone', row: 'r1' })).toEqual({ kind: 'wall' });
    expect(resolved(wall, { kind: 'row', bookcase: 'D', row: 'gone' })).toEqual({ kind: 'bookcase', id: 'D' });
    expect(resolved(wall, { kind: 'divider', bookcase: 'D', divider: 'gone' })).toEqual({ kind: 'bookcase', id: 'D' });
  });

  it('a row id is not taken for a divider, nor a divider id for a row', () => {
    expect(resolved(wall, { kind: 'divider', bookcase: 'D', divider: 'r0' })).toEqual({ kind: 'bookcase', id: 'D' });
    expect(resolved(wall, { kind: 'row', bookcase: 'D', row: 'd1' })).toEqual({ kind: 'bookcase', id: 'D' });
  });
});

describe('W5 refOf: the wood an action just made, to choose it', () => {
  it('a bookcase or wall shelf by its own id', () => {
    expect(refOf(wall, { made: 'D' })).toEqual({ kind: 'bookcase', id: 'D' });
    expect(refOf(wall, { made: 'p1' })).toEqual({ kind: 'shelf', id: 'p1' });
  });

  it('a row or divider of the bookcase it was made in', () => {
    expect(refOf(wall, { made: 'r1', within: 'D' })).toEqual({ kind: 'row', bookcase: 'D', row: 'r1' });
    expect(refOf(wall, { made: 'd1', within: 'D' })).toEqual({ kind: 'divider', bookcase: 'D', divider: 'd1' });
  });

  it('nothing for what is not there, a row without its bookcase, or a bookcase without dividers', () => {
    expect(refOf(wall, { made: 'gone' })).toBeNull();
    expect(refOf(wall, { made: 'r1' })).toBeNull();
    expect(refOf(wall, { made: 'r1', within: 'gone' })).toBeNull();
    expect(refOf(wall, { made: 'gone', within: 'D' })).toBeNull();
    expect(refOf(wall, { made: 'd1', within: bare.bookcases[0]!.id })).toBeNull();
  });
});
