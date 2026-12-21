// @vitest-environment node
// The promises of the rooms (package P4c, checks R1 to R10, decision 127): random lists of every room action, in
// both approved rooms, with undo, redo and saving through the database mixed in. After every command: nothing
// floats, overlaps, tips or sticks out of wood, a coffin or the ceiling; nothing is lost or doubled; a refusal
// changes nothing; save and reopen gives the same home; undo reaches each earlier step exactly.
import { beforeAll, describe, expect, it } from 'vitest';
import { prototypeStart, type Start } from './reference/homes';
import { THING_MOVES } from './reference/moves';
import { brokenPromises } from './reference/promises';
import { checkRuns } from './reference/run';
import { homeFrom, partsOf } from './saving';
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

/** The home after making these moves one after the other. */
function replayed(start: Start, moves: ReadonlyArray<readonly [string, ...number[]]>): Start['home'] {
  let home = start.home;
  for (const [kind, ...n] of moves) home = { ...THING_MOVES, ...WOOD_MOVES }[kind]!(home, n, { base: start.base })?.home ?? home;
  return home;
}

describe('R1–R10 the promises, after every action', { timeout: 900_000 }, () => {
  // B-019, found by a random run (seed 46593960): a figure's head reaches 0.8 over the one leaning beside it, which is
  // no overlap (that starts at 1), yet the leaning check allowed only 0.6 and called it "leaning on nothing".
  it('B-019: a neighbour’s pile reaching a hair over a leaning figure still holds it', () => {
    const none = [0, 0, 0, 0] as const;
    const home = replayed(crypt, [
      ['toBoard', 0, 900, 0, 0, ...none],
      ['toBoard', 0, 0, 0, 0, ...none],
      ['lean', 7577, 0, 0, 0, ...none],
      ['nudge', 9827, 4993, 0, 7070, ...none],
    ]);
    expect(brokenPromises(home, crypt.owned)).toEqual([]);
    // The check still notices: with the neighbour (and what stands on it) taken away, the figure leans on nothing.
    const { p_suku: _neighbour, p_yuji: _onIt, ...spots } = home.here.state.spots;
    const alone = { ...home, here: { ...home.here, state: { ...home.here.state, spots } } };
    expect(brokenPromises(alone, crypt.owned)).toContain('crypt: p_gojo leans on nothing');
  });
  // B-032, found by a random run (seed -187986583): p_yogo, the top of the pile on p_gojo, made bigger, reaches 2 over
  // p_suku, which leans on p_gojo beside it. It hangs above p_suku's head, so nothing overlaps, and p_suku still
  // touches p_gojo itself; the checker measured the whole pile's outline and called it "leaning on nothing".
  it('B-032: a pile’s top made wider, reaching over the leaning figure beside it, does not take away what that one leans on', () => {
    const z = [0, 0, 0, 0, 0, 0, 0, 0];
    let home = replayed(crypt, [['settleIn', ...z], ['lean', 5323, 1397, 0, 0, 0, 0, 0, 0], ['carry', 0, 4573, 0, 0, 0, 0, 0, 0], ['pack', ...z]]);
    home = homeFrom(partsOf(home), { here: 'crypt', base: crypt.base }); // saved and opened again
    expect(brokenPromises(home, crypt.owned)).toEqual([]);
    home = replayed({ ...crypt, home }, [['size', 1015, 0, 0, 6423, 0, 0, 0, 0]]);
    expect(home.here.thing('p_yogo').w).toBeGreaterThan(80); // it really was made bigger
    expect(home.here.state.spots['p_yogo']!.x).toBeLessThan(-1); // and now reaches over p_suku
    expect(brokenPromises(home, crypt.owned)).toEqual([]);
    // The check still notices: with p_gojo taken away (and its pile), p_suku leans on nothing.
    const { p_gojo: _gone, p_yogo: _top, ...spots } = home.here.state.spots;
    expect(brokenPromises({ ...home, here: { ...home.here, state: { ...home.here.state, spots } } }, crypt.owned)).toContain('crypt: p_suku leans on nothing');
  });
  // B-034, found by a random run (seed 7501296): two things stood side by side on one flat CD; taking that CD away
  // carried only the first, and the other was left resting on nothing, so the next look at the room crashed.
  it('B-034: a thing with two things on it takes both along', () => {
    const z = [0, 0, 0, 0, 0, 0, 0, 0] as const;
    const home = replayed(crypt, [['walk', ...z], ['drop', 472, 1138, 0, 0, 0, 0, 0, 0], ['toBoard', 0, 0, 0, 0, 0, 0, 2298, 0]]);
    expect(brokenPromises(home, crypt.owned)).toEqual([]);
  });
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
