// What the Carpentry panel offers for a bookcase, one of its rows or one of its dividers (package P7a, spec W2 to W4;
// the prototype's `sizes`, `rowsList` and `timber`), and `panelFor`, the panel for any wood. Pure: see woodPanel.ts.
import { rowBoardId, rowName, shapeOf, type Bookcase, type Shape } from './bookcase';
import { closeRowGaps, heightenBookcase, lookOfBookcase, NAME_MAX, renameBookcase, stepTheBookcase, takeAwayBookcase, compactWall, widenBookcase } from './carpenter';
import { WOOD } from './carpentry';
import { addDivider, addRowAt, addRowBeside, cutEnd, lengthenDivider, lengthenRow, moveBoardUnder, placeDivider, slideAsideFor, spaceAboveRow, standDividerOn, takeOutDivider, takeOutRow, thickenDivider, thickenRow } from './joinery';
import type { BookcaseLook } from './look';
import type { Wall } from './wall';
import { cm, resolved, SAMPLE_BOOKCASES, shelfPanel, wallPanel, type Control, type Group, type Panel, type PanelKit, type WoodRef } from './woodPanel';

/** How far Move left and Move right take a bookcase (the prototype's buttons; an arrow key: ui/roomKeys.ts). */
export const BOOKCASE_BUTTON_STEP = 14;
/** How far Up and Down move the board under a row (1 cm). */
export const BOARD_STEP = 7;

const LOOKS: ReadonlyArray<[BookcaseLook, string]> = [
  ['wood', 'Wood'],
  ['glass', 'Glass'],
  ['stone', 'Stone'],
  ['coffin', 'Coffin'],
];

const things = (n: number) => (n ? `${n} ${n === 1 ? 'thing' : 'things'}` : 'empty');

/** "Slide the books aside for it", when the owner wished for a divider in this bookcase that did not fit. */
function wishGroup(c: Bookcase, kit: PanelKit): Group[] {
  const wish = kit.wish;
  if (wish?.bookcase !== c.id) return [];
  return [{ key: 'wish', controls: [{ kind: 'button', key: 'wish', label: 'Slide the books aside for it', look: 'wish', act: () => slideAsideFor(wish) }] }];
}

/** The rows from the top, with a place to add one above, between and below each (the prototype's `rowsList`). */
function rowsGroup(c: Bookcase, g: Shape, kit: PanelKit): Group {
  const n = g.rows.length;
  const add = (j: number): Control => ({
    kind: 'button',
    key: `add${j}`,
    look: 'add',
    label: j === 0 ? 'Add a row at the top' : j === n ? 'Add a row at the bottom' : 'Add a row here',
    ...(j > 0 && j < n ? { aria: `Add a row here, under the ${rowName(j - 1, n).toLowerCase()}` } : {}),
    act: () => addRowAt({ bookcase: c.id, at: j }),
  });
  const controls = g.rows.flatMap((q, j): Control[] => [
    add(j),
    { kind: 'choose', key: q.id, label: rowName(j, n), note: things(kit.thingsOn(rowBoardId(c.id, q.id))), to: { kind: 'row', bookcase: c.id, row: q.id } },
    { kind: 'button', key: `out${q.id}`, label: 'Take out', aria: `Take out the ${rowName(j, n).toLowerCase()}`, act: (agreed) => takeOutRow({ bookcase: c.id, row: q.id, agreed }) },
  ]);
  return { key: 'rows', heading: 'Rows', layout: 'rows', controls: [...controls, add(n)] };
}

/** The dividers, to choose one (the prototype chose them in the room; here they are reachable by keyboard too). */
function dividersGroup(c: Bookcase, g: Shape): Group[] {
  const n = g.rows.length;
  if (!g.dividers.length) return [];
  const spans = (top: number, bottom: number) => (top === bottom ? rowName(top, n).toLowerCase() : `${rowName(top, n).toLowerCase()} to ${rowName(bottom, n).toLowerCase()}`);
  const controls = g.dividers.map((d, i): Control => ({ kind: 'choose', key: d.id, label: `Divider ${i + 1}`, note: spans(d.topRow, d.bottomRow), to: { kind: 'divider', bookcase: c.id, divider: d.id } }));
  return [{ key: 'dividers', heading: 'Dividers', controls }];
}

function bookcasePanel(c: Bookcase, kit: PanelKit): Panel {
  const g = shapeOf(c);
  const { id } = c;
  const n = g.rows.length;
  const look = c.shape ?? 'wood';
  const size: Control[] = [
    { kind: 'text', key: 'name', label: 'Name', value: c.name, max: NAME_MAX, act: (name) => renameBookcase({ id, name }) },
    { kind: 'pressed', key: 'look', label: 'Made of', options: LOOKS.map(([k, label]) => ({ label, pressed: k === look, picture: { kind: 'bookcase', bookcase: SAMPLE_BOOKCASES[k] }, act: () => lookOfBookcase({ id, look: k }) })) },
    { kind: 'range', key: 'width', label: 'Width', value: g.w, min: WOOD.w[0], max: WOOD.w[1], words: (v) => cm(v + 120), act: (want) => widenBookcase({ id, want }) },
    { kind: 'range', key: 'height', label: 'Height', value: Math.round(g.H), min: WOOD.H[0], max: WOOD.H[1], words: (v) => `${cm(v)}, ${n} ${n === 1 ? 'row' : 'rows'}`, act: (want) => heightenBookcase({ id, want }) },
  ];
  const along: Control[] = [
    { kind: 'held', key: 'left', label: 'Move left', act: (held) => stepTheBookcase({ id, dx: -BOOKCASE_BUTTON_STEP, held }) },
    { kind: 'held', key: 'right', label: 'Move right', act: (held) => stepTheBookcase({ id, dx: BOOKCASE_BUTTON_STEP, held }) },
    { kind: 'button', key: 'compact', label: 'Compact: close the gaps on the wall', wide: true, act: () => compactWall() },
  ];
  const divider: Control = { kind: 'button', key: 'divider', label: n === 1 ? 'Add a divider' : `Divider through all ${n} rows`, act: () => addDivider({ bookcase: id, from: g.rows[0]!.id, to: g.rows[n - 1]!.id, middle: kit.middle() }) };
  return {
    ref: { kind: 'bookcase', id },
    title: 'Bookcase',
    lines: [`${c.name}. ${things(g.rows.reduce((t, q) => t + kit.thingsOn(rowBoardId(id, q.id)), 0)).replace('empty', 'Nothing')} on it.`],
    groups: [
      { key: 'size', controls: size },
      { key: 'along', heading: 'Move it along the wall', layout: 'pair', controls: along },
      rowsGroup(c, g, kit),
      ...dividersGroup(c, g),
      { key: 'divider', controls: [divider] },
      ...wishGroup(c, kit),
      { key: 'away', controls: [{ kind: 'button', key: 'away', label: 'Take the bookcase away', act: (agreed) => takeAwayBookcase({ id, agreed }) }] },
    ],
  };
}

/** The length of a row and which end is cut, or why there is none (the bottom shelf, a coffin). */
function lengthControls(c: Bookcase, g: Shape, j: number): Control[] {
  const q = g.rows[j]!;
  const ref = { bookcase: c.id, row: q.id };
  if (g.coffin) return [{ kind: 'note', key: 'curved', text: 'In a coffin every shelf is as long as the coffin is wide there.' }];
  if (j === g.rows.length - 1) return [{ kind: 'note', key: 'last', text: 'The bottom shelf holds the bookcase together, so it is always as long as the bookcase is wide.' }];
  const end = q.side === 'left' ? 'left' : 'right';
  const ends = (['right', 'left'] as const).map((side) => ({ label: side === 'right' ? 'Right end' : 'Left end', pressed: side === end, act: () => cutEnd({ ...ref, side }) }));
  return [
    { kind: 'range', key: 'length', label: 'Length', value: Math.round(g.w - q.left - q.right), min: WOOD.min, max: Math.round(g.w - (end === 'left' ? q.right : q.left)), words: cm, act: (want) => lengthenRow({ ...ref, want }) },
    { kind: 'pressed', key: 'end', label: 'Which end is cut', options: ends },
  ];
}

function rowPanel(c: Bookcase, row: string, kit: PanelKit): Panel {
  const g = shapeOf(c);
  const j = g.rows.findIndex((q) => q.id === row);
  const q = g.rows[j]!;
  const n = g.rows.length;
  const ref = { bookcase: c.id, row };
  const board: Control[] = j < n - 1 ? [-1, 1].map((d): Control => ({ kind: 'button', key: d < 0 ? 'up' : 'down', label: d < 0 ? 'Up' : 'Down', aria: `Move the board under it ${d < 0 ? 'up' : 'down'}`, act: () => moveBoardUnder({ ...ref, dy: d * BOARD_STEP }) })) : [];
  const more: Control[] = [
    { kind: 'button', key: 'divider', label: 'Put a divider in this row', wide: true, act: () => addDivider({ bookcase: c.id, from: row, to: row, middle: kit.middle() }) },
    { kind: 'button', key: 'above', label: 'Add a row above', act: () => addRowBeside({ ...ref, below: false }) },
    { kind: 'button', key: 'below', label: 'Add a row below', act: () => addRowBeside({ ...ref, below: true }) },
    { kind: 'button', key: 'tight', label: 'Compact this row', wide: true, act: () => closeRowGaps(ref) },
  ];
  return {
    ref: { kind: 'row', ...ref },
    title: rowName(j, n),
    lines: [`In ${c.name}. ${things(kit.thingsOn(rowBoardId(c.id, row))).replace('empty', 'Nothing')} on it.`],
    groups: [
      { key: 'size', controls: [{ kind: 'range', key: 'thickness', label: 'Thickness', value: q.thickness, min: WOOD.t[0], max: WOOD.t[1], words: cm, act: (want) => thickenRow({ ...ref, want }) }, ...lengthControls(c, g, j)] },
      { key: 'space', controls: [{ kind: 'range', key: 'space', label: 'Space above it', value: q.height, min: WOOD.h[0], max: WOOD.h[1], words: cm, act: (want) => spaceAboveRow({ ...ref, want }) }] },
      ...(board.length ? [{ key: 'board', heading: 'The board under it', layout: 'pair' as const, controls: board }] : []),
      { key: 'more', layout: 'pair', controls: more },
      ...wishGroup(c, kit),
      { key: 'end', layout: 'pair', controls: [{ kind: 'choose', key: 'back', label: 'Bookcase', to: { kind: 'bookcase', id: c.id } }, { kind: 'button', key: 'out', label: 'Take it out', act: (agreed) => takeOutRow({ ...ref, agreed }) }] },
    ],
  };
}

function dividerPanel(c: Bookcase, divider: string, kit: PanelKit): Panel {
  const g = shapeOf(c);
  const d = g.dividers.find((q) => q.id === divider)!; // resolved found it
  const ref = { bookcase: c.id, divider };
  const rows = d.bottomRow - d.topRow + 1;
  const size: Control[] = [
    { kind: 'range', key: 'thickness', label: 'Thickness', value: d.thickness, min: WOOD.t[0], max: WOOD.t[1], words: cm, act: (want) => thickenDivider({ ...ref, want }) },
    { kind: 'range', key: 'length', label: 'Length', value: Math.round(d.box.h), min: 24, max: Math.round(g.rows[d.bottomRow]!.y - g.rows[0]!.top), words: (v) => `${cm(v)}, ${rows} ${rows === 1 ? 'row' : 'rows'}`, act: (want) => lengthenDivider({ ...ref, want }) },
    { kind: 'range', key: 'place', label: 'Place', value: Math.round(d.x), min: 0, max: Math.round(g.w - d.thickness), words: (v) => `${cm(v)} from the left`, act: (x) => placeDivider({ ...ref, x }) },
    { kind: 'pick', key: 'foot', label: 'It stands on', value: g.rows[d.bottomRow]!.id, options: g.rows.map((q, j) => ({ value: q.id, label: rowName(j, g.rows.length) })), act: (row) => standDividerOn({ ...ref, row }) },
  ];
  return {
    ref: { kind: 'divider', ...ref },
    title: 'Divider',
    lines: [`In ${c.name}.`],
    groups: [
      { key: 'size', controls: size },
      ...wishGroup(c, kit),
      { key: 'end', layout: 'pair', controls: [{ kind: 'choose', key: 'back', label: 'Bookcase', to: { kind: 'bookcase', id: c.id } }, { kind: 'button', key: 'out', label: 'Take it out', act: () => takeOutDivider(ref) }] },
    ],
  };
}

/** The panel for the chosen wood on this wall; for wood that is gone, the panel of what it stood in. */
export function panelFor(wall: Wall, ref: WoodRef, kit: PanelKit): Panel {
  const now = resolved(wall, ref);
  if (now.kind === 'wall') return wallPanel(wall, kit);
  if (now.kind === 'shelf') return shelfPanel(wall.shelves.find((b) => b.id === now.id)!); // resolved found it
  const c = wall.bookcases.find((q) => q.id === (now.kind === 'bookcase' ? now.id : now.bookcase))!; // resolved found it
  if (now.kind === 'row') return rowPanel(c, now.row, kit);
  if (now.kind === 'divider') return dividerPanel(c, now.divider, kit);
  return bookcasePanel(c, kit);
}
