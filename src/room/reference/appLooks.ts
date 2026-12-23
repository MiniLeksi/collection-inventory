// Tests only (package P8): the changes to how a book looks and stands as the app makes them (bookLooks.ts, the actions
// the book panel calls), as moves made of plain numbers like appWood.ts. Each picks a book standing in the room as
// shown; sizes go from below the smallest to above the largest, and every choice can also be taken away.
import { flipBook, leanBook, moveToBoard, numberFor, paintBook, plainBook, poseBook, resizeBook, romanNumerals, wordsFor } from '../bookLooks';
import { layoutFor } from '../carpentry';
import { dyeRow, dyeSeries, undyeRow, undyeSeries } from '../dye';
import type { Act } from '../editing';
import type { Home } from '../home';
import type { Thing } from '../things';
import { pick } from './moves';

type LookDoer = (home: Home, n: readonly number[], kit: { base: (id: string) => Thing }) => (() => Act) | null;

const COLOURS = ['', '#000000', '#ffffff', '#641d21'];
const WORDS = ['', '  ', 'Guts', 'A name far too long to fit on any spine at all'];
const NUMBERS = ['', '0', '12', '123456', 'II'];
const POSES = ['stand', 'face', 'flat'] as const;
export const APP_SERIES = ['Berserk', 'Claymore'];

const onBook = (f: (id: string, n: readonly number[], kit: { home: Home; base: Thing }) => Act): LookDoer => (home, n, { base }) => {
  const id = pick(Object.keys(home.here.state.spots).filter((k) => home.here.thing(k).shape === 'book'), n[0]!);
  return id ? () => f(id, n, { home, base: base(id) }) : null;
};

/** One of the two series as the panel gives it; these books carry no series, so its volumes are some of those standing. */
const seriesOf = (home: Home, n: readonly number[]) => {
  const name = APP_SERIES[n[0]! % 2]!;
  return { name, names: [name], ids: Object.keys(home.here.state.spots).filter((k, i) => home.here.thing(k).shape === 'book' && i % 3 === n[1]! % 3) };
};
const shownIn = (n: readonly number[]) => ({ colour: COLOURS[1 + (n[2]! % 3)]!, ink: COLOURS[1 + (n[3]! % 3)]! });

/** Every change the book panel offers. */
export const APP_LOOKS: Record<string, LookDoer> = {
  colours: onBook((id, n) => paintBook({ id, change: { colour: COLOURS[n[1]! % 4]!, ink: COLOURS[n[2]! % 4]! } })),
  rowColours: onBook((id, n) => dyeRow({ id, shown: shownIn(n) })),
  rowPlain: onBook((id) => undyeRow({ id })),
  seriesColours: onBook((id, n, { home }) => dyeSeries({ id, series: seriesOf(home, n), shown: shownIn(n) })),
  seriesPlain: (home, n) => () => undyeSeries(seriesOf(home, n)),
  words: onBook((id, n) => paintBook({ id, change: { title: wordsFor(WORDS[n[1]! % 4]!, 'Berserk'), number: numberFor(NUMBERS[n[2]! % 5]!, 1) } })),
  photo: onBook((id, n) => paintBook({ id, change: { photo: n[1]! % 2 ? `photo-${n[2]! % 3}` : '' } })),
  thickness: onBook((id, n, { base }) => resizeBook({ id, key: 'w', want: n[1]! % 80, base })),
  height: onBook((id, n, { base }) => resizeBook({ id, key: 'h', want: 70 + (n[1]! % 100), base })),
  stand: onBook((id, n) => poseBook({ id, pose: POSES[n[1]! % 3]! })),
  tilt: onBook((id, n) => leanBook({ id, angle: ((n[1]! % 19) - 9) * 2 })),
  turn: onBook((id) => flipBook({ id })),
  asItCame: onBook((id, _n, { base }) => plainBook({ id, base })),
  moveTo: onBook((id, n, { home }) => moveToBoard({ id, board: pick(layoutFor(home.here).boards, n[1]!)!.id })),
  roman: (_home, n) => () => romanNumerals({ series: APP_SERIES[n[0]! % 2]!, names: [APP_SERIES[n[0]! % 2]!], on: n[1]! % 2 === 0 }),
};
