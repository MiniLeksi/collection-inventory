// @vitest-environment node
// The promises of the rooms (package P4c, checks R1 to R10, decision 127): random lists of every room action, in
// both approved rooms, with undo, redo and saving through the database mixed in. After every command: nothing
// floats, overlaps, tips or sticks out of wood, a coffin or the ceiling; nothing is lost or doubled; a refusal
// changes nothing; save and reopen gives the same home; undo reaches each earlier step exactly.
import { beforeAll, describe, it } from 'vitest';
import { prototypeStart, type Start } from './reference/homes';
import { THING_MOVES } from './reference/moves';
import { checkRuns } from './reference/run';
import { WOOD_MOVES } from './reference/woodwork';

/** How many random runs per test, each up to 40 commands (about 12 s here). More by hand: ROOM_RUNS=300 npx vitest run src/room/promises.test.ts */
const RUNS = Number(process.env.ROOM_RUNS) || 30;
const LONGEST = 40;
const THINGS = Object.keys(THING_MOVES);
const ALL = [...THINGS, ...Object.keys(WOOD_MOVES)];

let lib: Start;
let crypt: Start;
beforeAll(async () => {
  [lib, crypt] = await Promise.all([prototypeStart('lib'), prototypeStart('crypt')]);
}, 60_000);

describe('R1–R10 the promises, after every action', { timeout: 900_000 }, () => {
  it('in the Library: everything done to things, and walking and carrying', async () => {
    await checkRuns(lib, { kinds: THINGS, numRuns: RUNS, longest: LONGEST });
  });
  it('in the Crypt: everything done to things, and walking and carrying', async () => {
    await checkRuns(crypt, { kinds: THINGS, numRuns: RUNS, longest: LONGEST });
  });
  it('in the Library: everything, carpentry too', async () => {
    await checkRuns(lib, { kinds: ALL, numRuns: RUNS, longest: LONGEST });
  });
  it('in the Crypt: everything, carpentry too', async () => {
    await checkRuns(crypt, { kinds: ALL, numRuns: RUNS, longest: LONGEST });
  });
});
