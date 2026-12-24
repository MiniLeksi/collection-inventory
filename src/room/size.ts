// Changing a thing's size in the room (package P4b, carried over from the prototype's `sized`, `resize`, `stop` and
// `plain`). A bigger or smaller thing keeps its middle where it was, carries what lies on it, and must still stand:
// under the row above, on what is under it, beside its neighbours. Asked for more than fits, it grows (or shrinks)
// as far as it can, and the sentence says what stopped it.
import { saved, type Outcome, type RoomState } from './actions';
import { Placer } from './place';
import { carries, looked, posed, sizeOf, SIZE_LIMITS, type Look, type Spot, type Spots, type Thing } from './things';
import { isStable, loadOf, onTop, restingOn, withThing, type Layout } from './support';

/** What can be resized: a book's width (`w`) or height (`h`), or the scale of anything else (`k`, in %). */
export type SizeKey = 'w' | 'h' | 'k';

/**
 * The spots with the thing in its new look, or null with `why`: 'load' (something lies across it), 'tip' (it, or
 * what is on it, would tip over), 'tall', 'wide', a thing it would cover, or '' (no room beside it).
 */
export function sized(L: Layout, spots: Spots, { id, thing }: { id: string; thing: Thing }): { spots: Spots | null; why: string } {
  const c = spots[id];
  if (!c) return { spots, why: '' };
  if (restingOn(L, spots, id).length) return { spots: null, why: 'load' };
  const was = sizeOf(L.thing(id), c)[0];
  const L2 = withThing(L, thing);
  const placer = new Placer(L2);
  const R = placer.take(spots, [id]).spots;
  if (!R) return { spots: null, why: 'load' };
  const now = sizeOf(thing, c)[0];
  const up: Record<string, Spot> = { ...placer.up };
  const top = Object.keys(up).filter((k) => up[k]!.on === id);
  for (const k of top) up[k] = { ...up[k]!, x: up[k]!.x + (now - was) / 2 }; // what lies on it stays in the middle
  const N = placer.put(R, { id, how: posed(c), on: c.on, x: c.x + (was - now) / 2, up });
  if (!N) return { spots: null, why: placer.why };
  if (Math.abs(N[id]!.x + now / 2 - c.x - was / 2) > Math.abs(now - was) / 2 + 10) return { spots: null, why: '' }; // it would move away
  return tips(L2, N, id) ? { spots: null, why: 'tip' } : { spots: N, why: '' };
}

/**
 * True when the thing, or something in its pile, would tip: standing on something narrower, or off balance. What
 * lies flat may be wider than what is under it; so may a Pop in its box. (The prototype also lets a book lying
 * across stick out, but such a book always lies flat, so that check is left out here.)
 */
function tips(L: Layout, N: Spots, id: string): boolean {
  const wider = (k: string) => {
    const o = N[k]!;
    const under = N[o.on];
    return !carries(L.thing(k), o) && !!under && sizeOf(L.thing(k), o)[0] > sizeOf(L.thing(o.on), under)[0];
  };
  // Side by side on it, each still has to be on it with its whole foot (B-048).
  const past = (k: string) => {
    const o = N[k]!;
    if (o.on !== id || carries(L.thing(k), o) || onTop(N, id).length < 2) return false;
    return o.x < -0.5 || o.x + sizeOf(L.thing(k), o)[0] > sizeOf(L.thing(id), N[id]!)[0] + 0.5;
  };
  return loadOf(L, N, id).some((k) => wider(k) || past(k)) || !isStable(L, N, id);
}

/** What stopped it growing (`up`) or shrinking, in the prototype's words. */
function stopSay(why: string, up: boolean): string {
  if (why === 'wide') return 'Any bigger and it would not stand on what is under it.';
  if (why === 'load') return 'Something lies across the top of it. Move that first.';
  if (why === 'tall') return 'Any bigger and it would not fit under the shelf above.';
  if (why === 'tip') return `${up ? 'Any bigger' : 'Any smaller'} and it would tip over.`;
  return why ? `Any bigger and it would cover ${why}.` : 'No room beside it to grow. Make a gap first.';
}

/** The size the owner asks for, rounded to a step (5% for a scale) and kept within the limits. */
export function clampSize(key: SizeKey, want: number): number {
  const step = key === 'k' ? 5 : 1;
  const [lo, hi] = SIZE_LIMITS[key];
  return Math.max(lo, Math.min(hi, Math.round(want / step) * step));
}

/**
 * Makes a thing's width, height or scale `want` (scale in %). When that does not fit, it goes as far as it can
 * towards it (found by halving), and says what stopped it.
 */
export function resize(L: Layout, state: RoomState, { id, key, want, base }: { id: string; key: SizeKey; want: number; base: Thing }): Outcome {
  const l = state.looks?.[id] ?? {};
  const now = key === 'k' ? Math.round((l.k || 1) * 100) : L.thing(id)[key];
  const target = clampSize(key, want);
  if (target === now) return { state, say: '', changed: false };
  const tryAt = (v: number): Tried => {
    const n: Look = { ...l, [key]: key === 'k' ? v / 100 : v };
    return { n, ...sized(L, state.spots, { id, thing: looked(base, n) }) };
  };
  const { got, why } = asFarAsItGoes(tryAt, { now, target, step: key === 'k' ? 5 : 1 });
  if (!got) return { state, say: why, changed: false };
  // What leaned on it is checked against its new size.
  return saved(withThing(L, looked(base, got.n)), { ...state, spots: got.spots!, looks: { ...state.looks, [id]: got.n } }, why || 'Changed.');
}

type Tried = { n: Look; spots: Spots | null; why: string };

/** The size nearest to `target` that fits, found by halving the way from `now`, and what stopped it going further. */
function asFarAsItGoes(tryAt: (v: number) => Tried, { now, target, step }: { now: number; target: number; step: number }): { got: Tried | null; why: string } {
  const up = target > now;
  const first = tryAt(target);
  if (first.spots) return { got: first, why: '' };
  let [got, why] = [null as Tried | null, stopSay(first.why, up)];
  let [a, b] = [0, Math.round(Math.abs(target - now) / step)];
  while (b - a > 1) {
    const m = (a + b) >> 1;
    const t = tryAt(now + (up ? m : -m) * step);
    if (t.spots) [got, a] = [t, m];
    else [why, b] = [stopSay(t.why, up), m];
  }
  return { got, why };
}

/**
 * Back to how it looked at first. With no room for its first size, its colours and title go back but it keeps the
 * size it has now: a book its width and height, anything else its scale (the prototype forgot the scale, decision 123).
 */
export function plain(L: Layout, state: RoomState, { id, base }: { id: string; base: Thing }): Outcome {
  const rest = { ...state.looks };
  delete rest[id];
  const r = sized(L, state.spots, { id, thing: base });
  if (r.spots) return saved(withThing(L, base), { ...state, spots: r.spots, looks: rest }, 'It looks as it did at first.');
  const o = state.looks?.[id] ?? {};
  const kept: Look = { ...(o.w ? { w: o.w } : {}), ...(o.h ? { h: o.h } : {}), ...(o.k ? { k: o.k } : {}) };
  return saved(L, { ...state, looks: { ...rest, [id]: kept } }, 'The old look is back, but there is no room for its old size.');
}
