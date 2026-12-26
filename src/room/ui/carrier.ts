// Carrying a book (package P6 stage 2, spec M9, M10 and M12, decisions 139 and 140): what picking it up, following the
// pointer, letting go and putting it back do. Plain code, no React: useBookDrag feeds it the gesture's effects and
// tells it the room as it now is. Where a book lands is room/aim.ts, worked out on the room as shown while carrying
// and again on the room as stored when let go (room/moving.ts `dropAt`, one change through the session, so it is
// saved and undone like every other). A thing is picked up from a shelf or from the unpacking box (package P9).
import type { Item } from '../../domain/item';
import { aimAt, crateOf, outlineOf, pickUp, type Aim, type Carried } from '../aim';
import { layoutFor } from '../carpentry';
import { libraryHome, type Library } from '../library';
import { dropAt } from '../moving';
import { STANDING } from '../place';
import type { Act } from '../editing';
import type { Home } from '../home';
import type { RoomSession, RoomView } from '../session';
import { aimStack, dropStack, stackOf, type Stack } from '../stacks';
import { aimRow } from '../row';
import { settle, type Layout } from '../support';
import type { Box } from '../things';
import { dropTogether, holderOf, packTogether, pickUpAll, type Group } from '../together';
import { dropFromBox, moveInBox, packAt } from '../unpacking';
import { overBoxAt } from './boxDrop';
import { DragStore, type Drawable, type DragShow } from './dragShow';
import { edgeWalker } from './edgeWalk';
import type { Effect, Point } from './gesture';
import { drawnTogether } from './heldTogether';
import type { PressKeys } from './useTogether';

/** Said when a drag is stopped (Esc, a second finger, the pointer lost, a change of the room) or let go outside the room. */
export const NOTHING_MOVED = 'Nothing moved.';

/** The room as it is now, and how to speak; set on every render. */
export interface Now {
  session: RoomSession;
  view: RoomView;
  items: readonly Item[];
  library: Library | null;
  /** The room's top in its own units (what the screen leaves out above the bookcases). */
  viewTop: number;
  /** Tells the owner something the session does not (a drag stopped, a book that cannot be picked up). */
  say: (text: string) => void;
  /** Those chosen to move together (spec MT3), what a press does while choosing, and what to do once they moved. */
  together: { ids: ReadonlySet<string>; press: (id: string, keys: PressKeys) => boolean; end: () => void };
}

/** A book being carried: what was picked up, where it was gripped, and what the room looks like without it. */
interface Hold {
  id: string;
  carried: Carried;
  L: Layout;
  crate: Box;
  /** The pointer's place on the book, from its top left corner, in room units. */
  grip: Point;
  show: Pick<DragShow, 'things' | 'count'>;
  /** Picked up out of the unpacking box, not off a shelf. */
  boxed: boolean;
  /** Everything carried, the thing held first: it with what lies on it, or a whole stack out of the box. */
  moving: readonly string[];
  /** The series carried out of the box at once (spec U10). */
  stack?: Stack;
  /** Those chosen, carried together (spec MT3), with all their names. */
  group?: Group & { ids: readonly string[] };
  /** The room as it was when picked up: any other change stops the drag (spec M12). */
  view: RoomView;
}

/** True when the pointer is over the part of the room that is on the screen (not the menu or the heading around it). */
function overRoom(root: HTMLElement | null, at: Point): boolean {
  const r = root?.querySelector<HTMLElement>('.room')?.getBoundingClientRect();
  return !!r && at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom;
}

/** The screen point in the room's own units, or null when the room is not on the page. */
export function roomPoint(root: HTMLElement | null, at: Point, viewTop: number): Point | null {
  const wall = root?.querySelector<HTMLElement>('.room__wall');
  if (!wall || !wall.offsetWidth) return null;
  const r = wall.getBoundingClientRect();
  const scale = r.width / wall.offsetWidth;
  return { x: (at.x - r.left) / scale, y: (at.y - r.top) / scale + viewTop };
}

/** A thing in the box is carried alone, upright; nothing on the shelves depends on it. */
const outOfBox = (home: Home, id: string): Carried => ({ id, how: STANDING, rest: home.here.state.spots, up: {} });

/** Where the pointer holds it: where it was pressed on a shelf; a thing out of the box by its middle, a little down. */
const gripOf = (thing: Drawable, p: Point, boxed: boolean): Point => (boxed ? { x: thing.box.w / 2, y: 70 } : { x: p.x - thing.box.x, y: p.y - thing.box.y });

/** The most volumes of a carried stack that are drawn: the outline shows where all of them go. */
const DRAWN = 6;

/** A whole series out of the box, held by the middle of its first volume, the next ones beside it. */
function heldStack(now: Now, view: Extract<RoomView, { kind: 'open' }>, stack: Stack): Hold {
  const home = libraryHome(now.items, view.parts, now.library!.wall.room).shown;
  const [first] = stack.things;
  let x = 0;
  const things = stack.things.slice(0, DRAWN).map((t) => {
    const beside = { ...t, box: { ...t.box, x } };
    x += t.box.w;
    return beside;
  });
  return { id: first!.id, carried: outOfBox(home, first!.id), L: layoutFor(home.here), crate: crateOf(home.here.wall), grip: gripOf(first!, { x: 0, y: 0 }, true), show: { things, count: stack.things.length }, boxed: true, moving: stack.things.map((t) => t.id), stack, view };
}

/** All that are chosen, when one of them is pressed; null, with the reason said, when they cannot be picked up. */
function heldTogether(now: Now, view: Extract<RoomView, { kind: 'open' }>, { id, p }: { id: string; p: Point }): Hold | null {
  const library = now.library!;
  const home = libraryHome(now.items, view.parts, library.wall.room).shown;
  const L = layoutFor(home.here);
  const ids = [...now.together.ids];
  const group = pickUpAll(L, home.here.state, ids);
  if ('say' in group) {
    now.say(group.say);
    return null;
  }
  const held = holderOf(group, id);
  const unit = group.units.find((u) => u.id === held)!;
  const all = new Map([...standingIn(library), ...library.box].map((t) => [t.id, t]));
  const thing = all.get(held)!;
  const boxed = !home.here.state.spots[held];
  const others = group.units.filter((u) => u !== unit).flatMap((u) => [u.id, ...Object.keys(u.up)]);
  const show = { things: drawnTogether(L, { units: group.units, held }, all), count: ids.length };
  return { id: held, carried: { id: held, how: unit.how, rest: group.rest, up: unit.up }, L, crate: crateOf(home.here.wall), grip: gripOf(thing, p, boxed), show, boxed, moving: [held, ...Object.keys(unit.up), ...others], group: { ...group, ids }, view };
}

/** Several carried at once, when what is pressed is a stack or one of those chosen; undefined when it goes alone. */
function heldAtOnce(now: Now, view: Extract<RoomView, { kind: 'open' }>, press: { id: string; p: Point }): Hold | null | undefined {
  const stack = stackOf(now.library!.box, press.id);
  if (stack) return heldStack(now, view, stack);
  const { ids } = now.together;
  return ids.size > 1 && ids.has(press.id) ? heldTogether(now, view, press) : undefined;
}

/** Everything that can be picked up off the shelves. */
const standingIn = (library: Library): Drawable[] => [...library.things, ...library.decorations];

/** The thing under the press, from a shelf (with what lies on it) or out of the box; null when it cannot be picked up. */
function holdOf(now: Now, id: string, p: Point): Hold | null {
  if (now.view.kind !== 'open' || !now.library) return null;
  const standing = standingIn(now.library);
  const shelved = standing.find((t) => t.id === id);
  const thing = shelved ?? now.library.box.find((t) => t.id === id);
  const several = heldAtOnce(now, now.view, { id, p });
  if (several !== undefined) return several;
  if (!thing) return null;
  const home = libraryHome(now.items, now.view.parts, now.library.wall.room).shown;
  const L = layoutFor(home.here);
  const carried = shelved ? pickUp(L, home.here.state.spots, id) : outOfBox(home, id);
  if ('say' in carried) {
    now.say(carried.say);
    return null;
  }
  const things = [thing, ...standing.filter((t) => t.id !== id && t.id in carried.up)];
  return { id, carried, L, crate: crateOf(home.here.wall), grip: gripOf(thing, p, !shelved), show: { things }, boxed: !shelved, moving: [id, ...Object.keys(carried.up)], view: now.view };
}

const aimOf = (h: Hold, corner: Point): Aim => {
  const at = { ...corner, crate: h.crate };
  if (h.group) {
    const aim = aimRow(h.L, { ...h.group, held: h.id }, at);
    return aim.kind === 'land' ? { kind: 'land', on: aim.on, x: corner.x, spots: settle(h.L, aim.spots)[0] } : aim;
  }
  return h.stack ? aimStack(h.L, { ids: h.moving, rest: h.carried.rest }, at) : aimAt(h.L, h.carried, at);
};

/** What the drag shows with the pointer at `at` and the held thing's top left corner at `corner`, in room units. */
function showAt(h: Hold, root: HTMLElement | null, { at, corner }: { at: Point; corner: Point }): DragShow {
  const over = overBoxAt(root, at, h.id);
  const inRoom = !over && overRoom(root, at);
  // Outside the room there is nowhere to land, whatever the room's measure makes of that point (spec M12).
  const aim = inRoom ? aimOf(h, corner) : null;
  return { ...h.show, at: corner, outline: aim?.kind === 'land' ? outlineOf(h.L, h.moving, aim.spots) : null, toBox: aim?.kind === 'box', over, pointer: inRoom ? null : at };
}

/** The change that letting go makes: onto a shelf, or to a place in the open box, from a shelf or from the box. */
function dropped({ id, boxed, moving, stack, group }: Hold, { over, at }: DragShow): Act {
  if (group) return over ? packTogether({ ids: group.ids, before: over.before }) : dropTogether({ ids: group.ids, held: id, ...at });
  if (stack) return dropStack({ ids: moving, name: stack.name, ...at });
  if (over) return (boxed ? moveInBox : packAt)({ id, before: over.before });
  return (boxed ? dropFromBox : dropAt)({ id, ...at });
}

export class Carrier {
  readonly store = new DragStore();
  /** Where the pointer is on the screen, for the wall's walk too. */
  readonly last: { current: Point | null } = { current: null };
  private now: Now | null = null;
  private hold: Hold | null = null;
  /** The wall walks while the carried book is near its left or right edge (spec M13). */
  private readonly walk: ReturnType<typeof edgeWalker>;

  /**
   * @param root the `.library` element
   * @param showHeld draws the held things faint in their places (an empty set when nothing is held)
   */
  constructor(
    private readonly root: () => HTMLElement | null,
    private readonly showHeld: (ids: ReadonlySet<string>) => void,
  ) {
    this.walk = edgeWalker(root, { last: this.last, onWalk: () => this.follow() });
  }

  /** The room as it is now (after every render). */
  see(now: Now): void {
    this.now = now;
  }

  /** A press that was no drag: true when it was for choosing several, and so opens nothing (spec MT1). */
  pressed(id: string, keys: PressKeys): boolean {
    return !!this.now?.together.press(id, keys);
  }

  /** The Library is closed: the wall stops walking. */
  dispose(): void {
    this.walk.stop();
  }

  /** Carries out what the gesture says. False when picking up failed (then the gesture ends). */
  apply(effect: Effect): boolean {
    if (effect.kind === 'pick') {
      if (!this.pick(effect.id, effect.from)) return false;
      this.follow(effect.at);
    } else if (effect.kind === 'follow') this.follow(effect.at);
    else if (effect.kind === 'drop') this.letGo();
    else if (effect.kind === 'cancel') this.putBack();
    return true;
  }

  /** True when the room changed under a carried book (then the drag must stop). */
  changedUnder(view: RoomView): boolean {
    return !!this.hold && this.hold.view !== view;
  }

  /** Puts the drawing under the pointer and the outline where it would land. */
  follow(at: Point | null = this.last.current): void {
    this.last.current = at;
    const h = this.hold;
    const p = at && this.now && roomPoint(this.root(), at, this.now.viewTop);
    if (!h || !p) return;
    this.store.set(showAt(h, this.root(), { at, corner: { x: p.x - h.grip.x, y: p.y - h.grip.y } }));
  }

  private pick(id: string, from: Point): boolean {
    const now = this.now;
    const p = now && roomPoint(this.root(), from, now.viewTop);
    const hold = now && p && holdOf(now, id, p);
    if (!hold) return false;
    this.hold = hold;
    this.showHeld(new Set(hold.moving));
    this.walk.start();
    return true;
  }

  private letGo(): void {
    const h = this.hold;
    const shown = this.store.current;
    if (!h || !shown || !this.now) return this.end();
    if (shown.over && h.stack) return this.putBack(); // it is in the box already, and its order is not changed as a stack
    if (!shown.over && (!this.last.current || !overRoom(this.root(), this.last.current))) return this.putBack();
    // The drawing waits where it lands until the room is saved and read again, so the book does not flash back.
    if (shown.outline) this.store.set({ ...shown, at: { x: shown.outline[0]!.x, y: shown.outline[0]!.y }, outline: null });
    this.hold = null;
    this.walk.stop();
    const { session, together } = this.now;
    void session
      .act(dropped(h, shown))
      .then((said) => h.group && said.changed && together.end())
      .finally(() => {
        this.store.set(null);
        this.showHeld(new Set());
      });
  }

  /** The book goes back where it was, and the room says so; nothing is saved. */
  private putBack(): void {
    this.end();
    this.now?.say(NOTHING_MOVED);
  }

  private end(): void {
    this.hold = null;
    this.walk.stop();
    this.store.set(null);
    this.showHeld(new Set());
  }
}
