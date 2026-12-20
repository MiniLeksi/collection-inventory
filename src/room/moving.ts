// The owner's moves on screen as actions on the home (package P6, spec M1, M4, M9 and M10): one press of an arrow or
// of Move left or right, putting a thing in the unpacking box, with the question asked first (the prototype's keys.js),
// and letting go of a dragged thing. The rules are actions.ts and aim.ts; this only applies them to the room here.
import { drop, dropRefusal, nudge, pack, type Outcome, type RoomState } from './actions';
import { aimAt, crateOf, pickUp } from './aim';
import { layoutFor } from './carpentry';
import type { Done } from './editing';
import { actedHere, type Home } from './home';
import { towerOf, type Layout } from './support';
import type { Spot } from './things';

/** Said when the thing acted on is no longer on the shelves (another device moved it a moment ago). */
export const NOT_THERE = 'It is no longer on the shelves.';

/** An action of the rules on one thing standing in the room here; refused, with a reason, when it is not there. */
export function onThing(id: string, f: (L: Layout, s: RoomState, home: Home) => Outcome): (home: Home) => Done {
  return (home) => {
    if (!home.here.state.spots[id]) return { home, say: NOT_THERE, changed: false };
    const o = f(layoutFor(home.here), home.here.state, home);
    return { home: actedHere(home, o.state), say: o.say, changed: o.changed };
  };
}

/** One small step left (d = -1) or right (d = 1). Held down, it never jumps past what stops it. */
export const stepAlong = ({ id, d, held }: { id: string; d: 1 | -1; held: boolean }) => onThing(id, (L, s) => nudge(L, s, { id, d, run: held }));

/** Into the unpacking box, with what lies on it; a decoration is put away, a kept place freed. */
export const intoBox = (id: string) => onThing(id, (L, s) => pack(L, s, [id]));

const samePlace = (a: Spot, b: Spot) => a.on === b.on && a.x === b.x && a.pose === b.pose && (a.angle ?? 0) === (b.angle ?? 0);

/**
 * Lets go of a dragged thing with its top left corner at x, y (room units). Worked out again on the room as it is
 * stored now, as the outline was (aim.ts): it lands there, goes into the box, or goes back and says why. Let go where
 * it already stood, nothing changes and nothing is said.
 */
export const dropAt = ({ id, x, y }: { id: string; x: number; y: number }) =>
  onThing(id, (L, s, home): Outcome => {
    const carried = pickUp(L, s.spots, id);
    if ('say' in carried) return { state: s, say: carried.say, changed: false };
    const aim = aimAt(L, carried, { x, y, crate: crateOf(home.here.wall) });
    if (aim.kind === 'box') return pack(L, s, [id]);
    if (aim.kind === 'none') return { state: s, say: dropRefusal(aim.why), changed: false };
    if (samePlace(aim.spots[id]!, s.spots[id]!)) return { state: s, say: '', changed: false }; // the landing has it: it was carried
    return drop(L, s, { id, how: carried.how, on: aim.on, x: aim.x });
  });

/**
 * The question to ask before putting a thing in the box: only when it, or what lies on it, is something the owner has
 * (the prototype asks for those only). `name` is what the screen calls it. Null when there is nothing to ask.
 */
export function boxQuestion(home: Home, { id, name }: { id: string; name: string }): string | null {
  const { spots } = home.here.state;
  if (!spots[id]) return null;
  const L = layoutFor(home.here);
  const tower = towerOf(L, spots, id);
  const owned = (k: string) => L.thing(k).shape !== 'decoration' && !L.thing(k).placeOnly;
  if (!tower.some(owned)) return null;
  return `Put ${name} in the unpacking box?${tower.length > 1 ? ' What lies on top goes along.' : ''}`;
}
