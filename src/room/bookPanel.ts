// What the book panel offers for one book (package P8, spec K2 to K8), as the approved prototype's side panel: how it
// stands, its thickness and height, its colours, words and number, the series' Roman numerals, a photo of its spine and
// back to how it came. A plain description like woodPanel.ts, drawn by the same panel (ui/WoodPanel.tsx). No React.
import { flipBook, leanBook, moveToBoard, numberFor, NUMBER_MAX, paintBook, plainBook, poseBook, resizeBook, romanNumerals, wordsFor, WORDS_MAX } from './bookLooks';
import { gapAfter } from './carpenter';
import { dyeRow, dyeSeries, undyeRow, undyeSeries, type Dyeable } from './dye';
import type { LibraryThing } from './library';
import { SIZE_LIMITS, type Pose, type Thing } from './things';
import type { Control, Group, Panel } from './woodPanel';

/** What the panel needs besides the book. */
export interface BookKit {
  /** The book at its first size. */
  base: Thing;
  /** What is written on it, as it is called. */
  name: string;
  /** Every shelf of the wall it could be moved to. */
  boards: ReadonlyArray<{ id: string; name: string }>;
  /** The other books of its row and series, to give the same colours (spec K11 and K12). */
  dye: { row: Dyeable; series: Dyeable };
  /** What the room said last. */
  say: string;
}

/** Manga, books and CDs have a spine to change; a figure and a Pop have a panel of their own (figurePanel.ts). */
export const hasBookLook = (thing: LibraryThing): boolean => ['Manga', 'Book', 'CD'].includes(thing.item.type);

/** The tilt the prototype's slider gives, in degrees each way and in one step. */
const TILT = 18;
const TILT_STEP = 2;

const tiltWords = (v: number) => (v ? `${Math.abs(v)} degrees ${v < 0 ? 'left' : 'right'}` : 'Straight');

export const POSES: ReadonlyArray<readonly [Pose, string]> = [['stand', 'Upright'], ['flat', 'Lay flat'], ['face', 'Cover out']];

function standing(thing: LibraryThing, kit: BookKit): Group {
  const { id, spot } = thing;
  const poses: Control = { kind: 'pressed', key: 'pose', label: 'How it stands', three: true, options: POSES.map(([p, label]) => ({ label, pressed: spot.pose === p, act: () => poseBook({ id, pose: p }) })) };
  const tilt: Control = { kind: 'range', key: 'tilt', label: 'Tilt', value: spot.angle ?? 0, min: -TILT, max: TILT, step: TILT_STEP, words: tiltWords, act: (angle) => leanBook({ id, angle }) };
  const flip: Control = { kind: 'button', key: 'flip', label: spot.flipped ? 'Turn it the right way up' : 'Turn it upside down', act: () => flipBook({ id }) };
  return { key: 'stand', controls: [poses, ...(spot.pose === 'flat' ? [] : [tilt]), flip, moveIt(thing, kit.boards)] };
}

/** Another shelf of the wall, chosen from a list. */
export function moveIt({ id, boardId }: Pick<LibraryThing, 'id' | 'boardId'>, boards: BookKit['boards']): Extract<Control, { kind: 'move' }> {
  const options = [{ value: '', label: 'Choose a place' }, ...boards.filter((b) => b.id !== boardId).map((b) => ({ value: b.id, label: b.name }))];
  return { kind: 'move', key: 'move', label: 'Move it to', button: 'Move it', options, act: (board) => moveToBoard({ id, board }) };
}

function sizes(thing: LibraryThing, { base, say }: BookKit): Group {
  const { id, size } = thing;
  const range = (key: 'w' | 'h', label: string): Control => {
    const [min, max] = SIZE_LIMITS[key];
    const words = (v: number) => `${Math.round((100 * v) / base[key])}%`;
    return { kind: 'range', key, label, value: Math.round(size[key]), min, max, words, act: (want) => resizeBook({ id, key, want, base }) };
  };
  const cover = thing.spot.pose === 'face';
  const controls: Control[] = [...(cover ? [] : [range('w', 'Thickness')]), range('h', 'Height')];
  if (cover) controls.push({ kind: 'note', key: 'cover', text: 'It stands cover out now. Turn it upright to change its thickness.' });
  // Offered when there was no room beside it, as in the prototype.
  if (say.startsWith('No room')) controls.push({ kind: 'button', key: 'gap', label: 'Make a gap after it', act: () => gapAfter({ id }) });
  return { key: 'size', controls };
}

/** The colours of this book on its whole series or row, and off again once any of them was coloured (spec K11, K12). */
function sameColours({ id, series, spine, bookcase }: LibraryThing, { dye }: BookKit): Group[] {
  const shown = { colour: spine.colour, ink: spine.ink };
  const place = bookcase ? 'row' : 'shelf';
  const on: Control[] = [];
  const off: Control[] = [];
  if (series && dye.series.count > 1) {
    on.push({ kind: 'button', key: 'dye-series', label: `All of ${series.name}`, aria: `The same colours on all of ${series.name}`, act: () => dyeSeries({ id, series, shown }) });
    if (dye.series.dyed) off.push({ kind: 'button', key: 'undye-series', label: `Take the colours off all of ${series.name}`, wide: true, act: () => undyeSeries(series) });
  }
  if (dye.row.count > 1) {
    on.push({ kind: 'button', key: 'dye-row', label: `This whole ${place}`, aria: `The same colours on this whole ${place}`, act: () => dyeRow({ id, shown }) });
    if (dye.row.dyed) off.push({ kind: 'button', key: 'undye-row', label: `Take the colours off this ${place}`, wide: true, act: () => undyeRow({ id }) });
  }
  return on.length ? [{ key: 'dye', heading: 'The same colours on', layout: 'pair', controls: [...on, ...off] }] : [];
}

/** Its own words and number as written now; typed as the item's own, or left empty, they follow the item again. */
function written(thing: LibraryThing): Group {
  const { id, item, look, spine } = thing;
  const own = typeof look?.number === 'string' && look.number ? look.number : String(item.volume ?? '');
  const words: Control = { kind: 'text', key: 'title', label: 'Words on the spine', value: spine.name, max: WORDS_MAX, act: (typed) => paintBook({ id, change: { title: wordsFor(typed, item.names[0] ?? '') } }) };
  const number: Control = { kind: 'text', key: 'number', label: 'Number', value: own, max: NUMBER_MAX, act: (typed) => paintBook({ id, change: { number: numberFor(typed, item.volume) } }) };
  return { key: 'words', layout: 'words', controls: [words, number] };
}

function rest(thing: LibraryThing, { base }: BookKit): Control[] {
  const { id, series, spine, look } = thing;
  const out: Control[] = [];
  if (series) out.push({ kind: 'check', key: 'roman', label: `Roman numerals on all of ${series.name}`, checked: series.roman, act: (on) => romanNumerals({ series: series.name, names: series.names, on }) });
  if (spine.ownPhoto) out.push({ kind: 'button', key: 'photo', label: 'Take the spine photo off', act: () => paintBook({ id, change: { photo: '' } }) });
  else out.push({ kind: 'file', key: 'photo', label: 'Use a photo of its real spine', spine: thing.size, act: (photo) => paintBook({ id, change: { photo } }) });
  if (look && Object.keys(look).length) out.push({ kind: 'button', key: 'plain', label: 'Back to how it came', act: () => plainBook({ id, base }) });
  return out;
}

/** The panel of one book: its name, where it is, and its controls. */
export function bookPanel(thing: LibraryThing, kit: BookKit): Pick<Panel, 'title' | 'lines' | 'groups'> {
  const { id, spine } = thing;
  const by = thing.item.creator ? [thing.item.creator] : [];
  const wish = thing.owned ? [] : ['It is on your wishlist, so it stays pale until you own it.'];
  const colours: Control = { kind: 'colours', key: 'colours', colour: spine.colour, ink: spine.ink, act: (change) => paintBook({ id, change }) };
  return {
    title: kit.name,
    lines: [...by, `${thing.board}.`, ...wish],
    groups: [standing(thing, kit), sizes(thing, kit), { key: 'colours', controls: [colours] }, ...sameColours(thing, kit), written(thing), { key: 'more', controls: rest(thing, kit) }],
  };
}
