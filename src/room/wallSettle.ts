// After the wood changed (package P13a, the prototype's settleWall): webs go along with what they hold on to, or take
// hold of the nearest other edge; a sticker on wood that is gone comes loose. What has nothing to hold on to any
// more is put away, and the sentence says so. Run by carpentry for every change to the wood it keeps.
import type { Furnished } from './carpentry';
import { isWeb, specOf, type Hanging } from './hangings';
import { hostSide } from './stickers';
import { edgesOf, holdsOn, webBlocks, webHit, websAlong, webSpot, type Edge } from './webs';

/** The board ids built into each room that stickers may lie on. */
const BUILT_FLATS: Record<Furnished['wall']['room'], readonly string[]> = { lib: ['chest'], crypt: ['tomb'] };

/** True while what a sticker lies on is still in the room. A sticker on a thing goes wherever the thing goes. */
function hostThere(room: Furnished, h: Hanging): boolean {
  const on = h.on!;
  if (!on.wall || BUILT_FLATS[room.wall.room].includes(on.id)) return true;
  if (room.wall.shelves.some((q) => q.id === on.id) || room.hangings.some((q) => q.id === on.id)) return true;
  return room.wall.bookcases.some((q) => q.id === on.id) && !!hostSide(room, on);
}

/** What one hanging does after the change: stays as it is, goes to another place, or comes loose (null). */
function settled(room: Furnished, h: Hanging, { E, B, list }: { E: readonly Edge[]; B: ReturnType<typeof webBlocks>; list: readonly Hanging[] }): Hanging | null {
  if (h.on) return hostThere(room, h) ? h : null;
  if (!isWeb(h) || (holdsOn(h, E) && !webHit(room, h, { blocks: B, list }))) return h;
  return webSpot(room, h, { reach: 90, edges: E, blocks: B, list });
}

/** What came loose, in words to add to the sentence. */
function looseSay(gone: readonly Hanging[]): string {
  if (!gone.length) return '';
  // A picture of your own stays listed under Your pictures (spec DP4); a built-in one Decorate brings back.
  const what = gone.length === 1 ? `The ${specOf(gone[0]!).name.toLowerCase()} came loose and is` : `${gone.length} things came loose and are`;
  return ` ${what} put away.${gone.some((h) => h.picture) ? ' Your pictures still has it.' : ''}`;
}

/** The room with its hangings settled, and what to add to the sentence. */
export function settleWall(room: Furnished): { room: Furnished; say: string } {
  const E = edgesOf(room);
  const B = webBlocks(room);
  const gone: Hanging[] = [];
  let list = websAlong(room);
  for (const h of list.slice()) {
    const n = settled(room, h, { E, B, list });
    if (!n) gone.push(h);
    if (n !== h) list = n ? list.map((q) => (q === h ? n : q)) : list.filter((q) => q !== h);
  }
  const same = list.length === room.hangings.length && list.every((h, i) => h === room.hangings[i]);
  return { room: same ? room : { ...room, hangings: list }, say: looseSay(gone) };
}
