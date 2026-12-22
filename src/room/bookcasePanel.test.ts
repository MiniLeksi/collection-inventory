// What the Carpentry panel offers for a bookcase, a row and a divider (package P7a, spec W2 to W4), checked control by
// control (package P14: the StrykerJS run found this file barely tried outside the screen tests). Every button, slider
// and choice must make the same action as the carpentry it stands for, with the same numbers, and show the prototype's
// words. Pure: the panel is a plain description; ui/WoodPanel.tsx draws it and has its own tests.
import { describe, expect, it } from 'vitest';
import { rowName, shapeOf, type Bookcase } from './bookcase';
import { BOARD_STEP, BOOKCASE_BUTTON_STEP, panelFor } from './bookcasePanel';
import { closeRowGaps, compactWall, heightenBookcase, lookOfBookcase, NAME_MAX, renameBookcase, stepTheBookcase, takeAwayBookcase, widenBookcase } from './carpenter';
import { WOOD, type Wish } from './carpentry';
import type { Act } from './editing';
import type { Home } from './home';
import { addDivider, addRowAt, addRowBeside, cutEnd, lengthenDivider, lengthenRow, moveBoardUnder, placeDivider, slideAsideFor, spaceAboveRow, standDividerOn, takeOutDivider, takeOutRow, thickenDivider, thickenRow } from './joinery';
import { libraryHome } from './library';
import type { Wall } from './wall';
import { cm, type Control, type Panel, type PanelKit, type WoodRef } from './woodPanel';

/** Three rows: the top one cut at its left end, the second at its right; two dividers, one through two rows. */
const tall: Bookcase = {
  id: 'T',
  x: 900,
  name: 'Test case',
  width: 600,
  rows: [
    { id: 'r0', height: 150, thickness: 14, left: 50, side: 'left' },
    { id: 'r1', height: 160, thickness: 18, right: 70 },
    { id: 'r2', height: 170, thickness: 22 },
  ],
  dividers: [
    { id: 'd1', x: 200, thickness: 20, from: 'r0', to: 'r1' },
    { id: 'd2', x: 300, thickness: 16, from: 'r2', to: 'r2' },
  ],
};
const single: Bookcase = { id: 'S', x: 2200, name: 'Small one', width: 400, shape: 'coffin', rows: [{ id: 'q0', height: 200, thickness: 14 }] };

const start = libraryHome([], []).shown;
const wall: Wall = { ...start.here.wall, bookcases: [tall, single] };
const home: Home = { ...start, here: { ...start.here, wall } };

const wish: Wish = { bookcase: 'T', divider: { id: 'dw', x: 120, thickness: 18, from: 'r1', to: 'r1' } };
const counts: Record<string, number> = { 'T:r0': 1, 'T:r1': 2 };
const kit = (more: Partial<PanelKit> = {}): PanelKit => ({ thingsOn: (board) => counts[board] ?? 0, middle: () => 333, wish: null, ...more });

const panel = (ref: WoodRef, k = kit()) => panelFor(wall, ref, k);
const controlsOf = (p: Panel) => p.groups.flatMap((g) => g.controls);
function control<K extends Control['kind']>(p: Panel, key: string, kind: K): Extract<Control, { kind: K }> {
  const found = controlsOf(p).filter((c) => c.key === key && c.kind === kind);
  expect(found, `${kind} ${key}`).toHaveLength(1);
  return found[0] as Extract<Control, { kind: K }>;
}

/** Two actions are the same when they do the same to the same home: the room after, the words, what is asked. */
let names = 0;
const run = (act: Act) => {
  names = 0;
  return act(home, (s) => `${s}-${++names}`, []);
};
const same = (made: Act, wanted: Act) => expect(run(made)).toEqual(run(wanted));

const T = { kind: 'bookcase', id: 'T' } as const;
const row = (r: string): WoodRef => ({ kind: 'row', bookcase: 'T', row: r });
const divider = (d: string): WoodRef => ({ kind: 'divider', bookcase: 'T', divider: d });

describe('W2 the bookcase panel', () => {
  it('is titled Bookcase, says what stands on it, and has its parts in the prototype’s order', () => {
    const p = panel(T);
    expect(p).toMatchObject({ ref: T, title: 'Bookcase', lines: ['Test case. 3 things on it.'] });
    expect(p.groups.map((g) => [g.key, g.heading, g.layout])).toEqual([
      ['size', undefined, undefined],
      ['along', 'Move it along the wall', 'pair'],
      ['rows', 'Rows', 'rows'],
      ['dividers', 'Dividers', undefined],
      ['divider', undefined, undefined],
      ['away', undefined, undefined],
    ]);
  });

  it('says one thing, and Nothing for an empty one, never “empty”', () => {
    expect(panel(T, kit({ thingsOn: (b) => (b === 'T:r2' ? 1 : 0) })).lines).toEqual(['Test case. 1 thing on it.']);
    expect(panel(T, kit({ thingsOn: () => 0 })).lines).toEqual(['Test case. Nothing on it.']);
  });

  it('its name: the text as it is, at most NAME_MAX letters, and renaming it', () => {
    const name = control(panel(T), 'name', 'text');
    expect(name).toMatchObject({ label: 'Name', value: 'Test case', max: NAME_MAX });
    same(name.act('New name'), renameBookcase({ id: 'T', name: 'New name' }));
  });

  it('“Made of”: the four looks in order, the one it has pressed (plain wood when none is said), each choosing that look', () => {
    const made = control(panel(T), 'look', 'pressed');
    expect(made.label).toBe('Made of');
    expect(made.options.map((o) => [o.label, o.pressed])).toEqual([['Wood', true], ['Glass', false], ['Stone', false], ['Coffin', false]]);
    ['wood', 'glass', 'stone', 'coffin'].forEach((look, i) => same(made.options[i]!.act(), lookOfBookcase({ id: 'T', look: look as 'wood' })));
    expect(control(panel({ kind: 'bookcase', id: 'S' }), 'look', 'pressed').options.map((o) => o.pressed)).toEqual([false, false, false, true]);
  });

  it('width and height: as the wood allows, in centimetres (the width with its sides), the height with its rows', () => {
    const g = shapeOf(tall);
    const width = control(panel(T), 'width', 'range');
    expect(width).toMatchObject({ label: 'Width', value: g.w, min: WOOD.w[0], max: WOOD.w[1] });
    expect(width.words(700)).toBe(cm(820));
    same(width.act(640), widenBookcase({ id: 'T', want: 640 }));
    const height = control(panel(T), 'height', 'range');
    expect(height).toMatchObject({ label: 'Height', value: Math.round(g.H), min: WOOD.H[0], max: WOOD.H[1] });
    expect(height.words(350)).toBe(`${cm(350)}, 3 rows`);
    expect(control(panel({ kind: 'bookcase', id: 'S' }), 'height', 'range').words(350)).toBe(`${cm(350)}, 1 row`);
    same(height.act(500), heightenBookcase({ id: 'T', want: 500 }));
  });

  it('Move left and right step the bookcase by the button step, held or not; Compact closes the gaps', () => {
    const p = panel(T);
    const left = control(p, 'left', 'held');
    const right = control(p, 'right', 'held');
    expect([left.label, right.label]).toEqual(['Move left', 'Move right']);
    for (const held of [true, false]) {
      same(left.act(held), stepTheBookcase({ id: 'T', dx: -BOOKCASE_BUTTON_STEP, held }));
      same(right.act(held), stepTheBookcase({ id: 'T', dx: BOOKCASE_BUTTON_STEP, held }));
    }
    const compact = control(p, 'compact', 'button');
    expect(compact).toMatchObject({ label: 'Compact: close the gaps on the wall', wide: true });
    same(compact.act(), compactWall());
  });

  it('the rows from the top, each with its things and Take out, and a place to add one above, between and below', () => {
    const rows = panel(T).groups.find((g) => g.key === 'rows')!.controls;
    expect(rows.map((c) => [c.kind, c.key, 'label' in c ? c.label : '', c.kind === 'choose' ? c.note : c.kind === 'button' ? c.aria : undefined])).toEqual([
      ['button', 'add0', 'Add a row at the top', undefined],
      ['choose', 'r0', rowName(0, 3), '1 thing'],
      ['button', 'outr0', 'Take out', `Take out the ${rowName(0, 3).toLowerCase()}`],
      ['button', 'add1', 'Add a row here', `Add a row here, under the ${rowName(0, 3).toLowerCase()}`],
      ['choose', 'r1', rowName(1, 3), '2 things'],
      ['button', 'outr1', 'Take out', `Take out the ${rowName(1, 3).toLowerCase()}`],
      ['button', 'add2', 'Add a row here', `Add a row here, under the ${rowName(1, 3).toLowerCase()}`],
      ['choose', 'r2', rowName(2, 3), 'empty'],
      ['button', 'outr2', 'Take out', `Take out the ${rowName(2, 3).toLowerCase()}`],
      ['button', 'add3', 'Add a row at the bottom', undefined],
    ]);
    for (const c of rows) {
      if (c.kind === 'choose') expect(c.to).toEqual(row(c.key));
      if (c.kind === 'button' && c.key.startsWith('add')) {
        expect(c.look).toBe('add');
        same(c.act(), addRowAt({ bookcase: 'T', at: Number(c.key.slice(3)) }));
      }
      if (c.kind === 'button' && c.key.startsWith('out')) same(c.act('yes'), takeOutRow({ bookcase: 'T', row: c.key.slice(3), agreed: 'yes' }));
    }
  });

  it('the dividers, to choose, each saying the rows it goes through; none, no heading', () => {
    const dividers = panel(T).groups.find((g) => g.key === 'dividers')!.controls;
    expect(dividers).toEqual([
      { kind: 'choose', key: 'd1', label: 'Divider 1', note: `${rowName(0, 3).toLowerCase()} to ${rowName(1, 3).toLowerCase()}`, to: divider('d1') },
      { kind: 'choose', key: 'd2', label: 'Divider 2', note: rowName(2, 3).toLowerCase(), to: divider('d2') },
    ]);
    expect(panel({ kind: 'bookcase', id: 'S' }).groups.map((g) => g.key)).not.toContain('dividers');
  });

  it('a divider through all the rows, at the middle of what is seen; in a bookcase of one row “Add a divider”', () => {
    const through = control(panel(T), 'divider', 'button');
    expect(through.label).toBe('Divider through all 3 rows');
    same(through.act(), addDivider({ bookcase: 'T', from: 'r0', to: 'r2', middle: 333 }));
    const one = control(panel({ kind: 'bookcase', id: 'S' }), 'divider', 'button');
    expect(one.label).toBe('Add a divider');
    same(one.act(), addDivider({ bookcase: 'S', from: 'q0', to: 'q0', middle: 333 }));
  });

  it('a divider wished for in this bookcase offers to slide the books aside, in red; one wished elsewhere does not', () => {
    const p = panel(T, kit({ wish }));
    expect(p.groups.map((g) => g.key)).toEqual(['size', 'along', 'rows', 'dividers', 'divider', 'wish', 'away']);
    const slide = control(p, 'wish', 'button');
    expect(slide).toMatchObject({ label: 'Slide the books aside for it', look: 'wish' });
    same(slide.act(), slideAsideFor(wish));
    expect(panel({ kind: 'bookcase', id: 'S' }, kit({ wish })).groups.map((g) => g.key)).not.toContain('wish');
  });

  it('Take the bookcase away asks first and passes the answer on', () => {
    const away = control(panel(T), 'away', 'button');
    expect(away.label).toBe('Take the bookcase away');
    same(away.act('yes'), takeAwayBookcase({ id: 'T', agreed: 'yes' }));
  });
});

describe('W3 the row panel', () => {
  it('is titled with the row’s name, says the bookcase and what stands on it, its parts in order', () => {
    const p = panel(row('r1'));
    expect(p).toMatchObject({ ref: row('r1'), title: rowName(1, 3), lines: ['In Test case. 2 things on it.'] });
    expect(p.groups.map((g) => [g.key, g.heading, g.layout])).toEqual([
      ['size', undefined, undefined],
      ['space', undefined, undefined],
      ['board', 'The board under it', 'pair'],
      ['more', undefined, 'pair'],
      ['end', undefined, 'pair'],
    ]);
    expect(panel(row('r2')).lines).toEqual(['In Test case. Nothing on it.']);
  });

  it('thickness and the space above it, as the wood allows, in centimetres', () => {
    const p = panel(row('r1'));
    const thickness = control(p, 'thickness', 'range');
    expect(thickness).toMatchObject({ label: 'Thickness', value: 18, min: WOOD.t[0], max: WOOD.t[1] });
    expect(thickness.words(21)).toBe(cm(21));
    same(thickness.act(30), thickenRow({ bookcase: 'T', row: 'r1', want: 30 }));
    const space = control(p, 'space', 'range');
    expect(space).toMatchObject({ label: 'Space above it', value: 160, min: WOOD.h[0], max: WOOD.h[1] });
    expect(space.words(140)).toBe(cm(140));
    same(space.act(200), spaceAboveRow({ bookcase: 'T', row: 'r1', want: 200 }));
  });

  it('a row cut at its right end: its length, at most as long as the other end allows, and Right end pressed', () => {
    const p = panel(row('r1'));
    const g = shapeOf(tall);
    const length = control(p, 'length', 'range');
    expect(length).toMatchObject({ label: 'Length', value: Math.round(g.w - 70), min: WOOD.min, max: Math.round(g.w) });
    expect(length.words(140)).toBe(cm(140));
    same(length.act(300), lengthenRow({ bookcase: 'T', row: 'r1', want: 300 }));
    const end = control(p, 'end', 'pressed');
    expect(end.label).toBe('Which end is cut');
    expect(end.options.map((o) => [o.label, o.pressed])).toEqual([['Right end', true], ['Left end', false]]);
    same(end.options[0]!.act(), cutEnd({ bookcase: 'T', row: 'r1', side: 'right' }));
    same(end.options[1]!.act(), cutEnd({ bookcase: 'T', row: 'r1', side: 'left' }));
  });

  it('a row cut at its left end: Left end pressed, and as long as the right end allows', () => {
    const g = shapeOf(tall);
    const p = panel(row('r0'));
    expect(control(p, 'length', 'range')).toMatchObject({ value: Math.round(g.w - 50), max: Math.round(g.w) });
    expect(control(p, 'end', 'pressed').options.map((o) => o.pressed)).toEqual([false, true]);
  });

  it('the bottom shelf has no length to change and no board under it, and says why', () => {
    const p = panel(row('r2'));
    expect(controlsOf(p).filter((c) => c.key === 'length' || c.key === 'end' || c.key === 'up' || c.key === 'down')).toEqual([]);
    expect(control(p, 'last', 'note').text).toBe('The bottom shelf holds the bookcase together, so it is always as long as the bookcase is wide.');
    expect(p.groups.map((g) => g.key)).not.toContain('board');
  });

  it('in a coffin every shelf follows the coffin, and it says so', () => {
    const p = panel({ kind: 'row', bookcase: 'S', row: 'q0' });
    expect(control(p, 'curved', 'note').text).toBe('In a coffin every shelf is as long as the coffin is wide there.');
    expect(controlsOf(p).some((c) => c.key === 'length')).toBe(false);
    expect(p.title).toBe(rowName(0, 1));
  });

  it('Up and Down move the board under it by one step', () => {
    const board = panel(row('r1')).groups.find((g) => g.key === 'board')!.controls;
    expect(board.map((c) => [c.key, 'label' in c && c.label, c.kind === 'button' && c.aria])).toEqual([
      ['up', 'Up', 'Move the board under it up'],
      ['down', 'Down', 'Move the board under it down'],
    ]);
    same((board[0] as Extract<Control, { kind: 'button' }>).act(), moveBoardUnder({ bookcase: 'T', row: 'r1', dy: -BOARD_STEP }));
    same((board[1] as Extract<Control, { kind: 'button' }>).act(), moveBoardUnder({ bookcase: 'T', row: 'r1', dy: BOARD_STEP }));
  });

  it('a divider in this row, a row above or below, and Compact this row', () => {
    const more = panel(row('r1')).groups.find((g) => g.key === 'more')!.controls as Extract<Control, { kind: 'button' }>[];
    expect(more.map((c) => [c.key, c.label, c.wide])).toEqual([
      ['divider', 'Put a divider in this row', true],
      ['above', 'Add a row above', undefined],
      ['below', 'Add a row below', undefined],
      ['tight', 'Compact this row', true],
    ]);
    same(more[0]!.act(), addDivider({ bookcase: 'T', from: 'r1', to: 'r1', middle: 333 }));
    same(more[1]!.act(), addRowBeside({ bookcase: 'T', row: 'r1', below: false }));
    same(more[2]!.act(), addRowBeside({ bookcase: 'T', row: 'r1', below: true }));
    same(more[3]!.act(), closeRowGaps({ bookcase: 'T', row: 'r1' }));
  });

  it('back to the bookcase, and Take it out asking first; a wish here offers to slide the books aside', () => {
    const p = panel(row('r1'), kit({ wish }));
    expect(control(p, 'back', 'choose')).toMatchObject({ label: 'Bookcase', to: T });
    const out = control(p, 'out', 'button');
    expect(out.label).toBe('Take it out');
    same(out.act('yes'), takeOutRow({ bookcase: 'T', row: 'r1', agreed: 'yes' }));
    expect(p.groups.map((g) => g.key)).toEqual(['size', 'space', 'board', 'more', 'wish', 'end']);
  });
});

describe('W4 the divider panel', () => {
  it('is titled Divider and says which bookcase; a wish here offers to slide the books aside', () => {
    const p = panel(divider('d1'));
    expect(p).toMatchObject({ ref: divider('d1'), title: 'Divider', lines: ['In Test case.'] });
    expect(p.groups.map((g) => [g.key, g.layout])).toEqual([['size', undefined], ['end', 'pair']]);
    expect(panel(divider('d1'), kit({ wish })).groups.map((g) => g.key)).toEqual(['size', 'wish', 'end']);
  });

  it('its thickness, as the wood allows', () => {
    const thickness = control(panel(divider('d1')), 'thickness', 'range');
    expect(thickness).toMatchObject({ label: 'Thickness', value: 20, min: WOOD.t[0], max: WOOD.t[1] });
    expect(thickness.words(14)).toBe(cm(14));
    same(thickness.act(28), thickenDivider({ bookcase: 'T', divider: 'd1', want: 28 }));
  });

  it('its length: from a short one to the top of the bookcase, saying how many rows it goes through', () => {
    const g = shapeOf(tall);
    const d = g.dividers.find((q) => q.id === 'd1')!;
    const length = control(panel(divider('d1')), 'length', 'range');
    expect(length).toMatchObject({ label: 'Length', value: Math.round(d.box.h), min: 24, max: Math.round(g.rows[1]!.y - g.rows[0]!.top) });
    expect(length.words(140)).toBe(`${cm(140)}, 2 rows`);
    expect(control(panel(divider('d2')), 'length', 'range').words(140)).toBe(`${cm(140)}, 1 row`);
    expect(control(panel(divider('d2')), 'length', 'range').max).toBe(Math.round(g.rows[2]!.y - g.rows[0]!.top));
    same(length.act(200), lengthenDivider({ bookcase: 'T', divider: 'd1', want: 200 }));
  });

  it('its place from the left, never through the right side', () => {
    const g = shapeOf(tall);
    const place = control(panel(divider('d1')), 'place', 'range');
    expect(place).toMatchObject({ label: 'Place', value: 200, min: 0, max: Math.round(g.w - 20) });
    expect(place.words(70)).toBe(`${cm(70)} from the left`);
    same(place.act(250), placeDivider({ bookcase: 'T', divider: 'd1', x: 250 }));
  });

  it('the row it stands on, chosen from every row by name', () => {
    const foot = control(panel(divider('d1')), 'foot', 'pick');
    expect(foot).toMatchObject({ label: 'It stands on', value: 'r1' });
    expect(foot.options).toEqual([0, 1, 2].map((j) => ({ value: `r${j}`, label: rowName(j, 3) })));
    same(foot.act('r2'), standDividerOn({ bookcase: 'T', divider: 'd1', row: 'r2' }));
  });

  it('back to the bookcase, and Take it out', () => {
    const p = panel(divider('d2'));
    expect(control(p, 'back', 'choose')).toMatchObject({ label: 'Bookcase', to: T });
    const out = control(p, 'out', 'button');
    expect(out.label).toBe('Take it out');
    same(out.act(), takeOutDivider({ bookcase: 'T', divider: 'd2' }));
  });
});

describe('W5 panelFor: the panel for the wood chosen, or for what it stood in', () => {
  it('the wall, a wall shelf, a bookcase, a row and a divider each get their own panel', () => {
    expect(panel({ kind: 'wall' }).title).toBe('Carpentry');
    expect(panel(T).title).toBe('Bookcase');
    expect(panel(row('r0')).title).toBe(rowName(0, 3));
    expect(panel(divider('d2')).title).toBe('Divider');
    const shelf = { id: 'w1', name: 'Wall shelf 1', x: 100, y: 300, w: 200 };
    expect(panelFor({ ...wall, shelves: [shelf] }, { kind: 'shelf', id: 'w1' }, kit())).toMatchObject({ ref: { kind: 'shelf', id: 'w1' }, title: 'Wall shelf' });
  });

  it('a row or divider that is gone falls back to its bookcase; a bookcase or shelf that is gone, to the wall', () => {
    expect(panel(row('gone')).ref).toEqual(T);
    expect(panel(divider('gone')).ref).toEqual(T);
    expect(panel({ kind: 'bookcase', id: 'gone' }).ref).toEqual({ kind: 'wall' });
    expect(panel({ kind: 'shelf', id: 'gone' }).ref).toEqual({ kind: 'wall' });
  });

  it('the bookcase panel is of the bookcase asked for, not the first one', () => {
    expect(panel({ kind: 'bookcase', id: 'S' }).lines).toEqual(['Small one. Nothing on it.']);
    expect(panel({ kind: 'row', bookcase: 'S', row: 'q0' }).lines).toEqual(['In Small one. Nothing on it.']);
  });
});
