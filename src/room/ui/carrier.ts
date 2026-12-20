// Carrying a book (package P6 stage 2, spec M9, M10 and M12, decisions 139 and 140): what picking it up, following the
// pointer, letting go and putting it back do. Plain code, no React: useBookDrag feeds it the gesture's effects and
// tells it the room as it now is. Where a book lands is room/aim.ts, worked out on the room as shown while carrying
// and again on the room as stored when let go (room/moving.ts `dropAt`, one change through the session, so it is
// saved and undone like every other).
import type { Item } from '../../domain/item';
import { aimAt, crateOf, outlineOf, pickUp, type Carried } from '../aim';
import { layoutFor } from '../carpentry';
import { libraryHome, type Library } from '../library';
import { dropAt } from '../moving';
import type { RoomSession, RoomView } from '../session';
import type { Layout } from '../support';
import type { Box } from '../things';
import { DragStore, type DragShow } from './dragShow';
import { edgeWalker } from './edgeWalk';
import type { Effect, Point } from './gesture';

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
}

/** A book being carried: what was picked up, where it was gripped, and what the room looks like without it. */
interface Hold {
  id: string;
  carried: Carried;
  L: Layout;
  crate: Box;
  /** The pointer's place on the book, from its top left corner, in room units. */
  grip: Point;
  show: Pick<DragShow, 'things'>;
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
    const corner = { x: p.x - h.grip.x, y: p.y - h.grip.y };
    // Outside the room there is nowhere to land, whatever the room's measure makes of that point (spec M12).
    const aim = overRoom(this.root(), at) ? aimAt(h.L, h.carried, { ...corner, crate: h.crate }) : null;
    this.store.set({ ...h.show, at: corner, outline: aim?.kind === 'land' ? outlineOf(h.L, h.carried, aim.spots) : null, toBox: aim?.kind === 'box' });
  }

  private pick(id: string, from: Point): boolean {
    const now = this.now;
    const thing = now?.library?.things.find((t) => t.id === id);
    const p = now && roomPoint(this.root(), from, now.viewTop);
    if (!now || now.view.kind !== 'open' || !thing || !p) return false;
    const home = libraryHome(now.items, now.view.parts).shown;
    const L = layoutFor(home.here);
    const carried = pickUp(L, home.here.state.spots, id);
    if ('say' in carried) {
      now.say(carried.say);
      return false;
    }
    const pile = new Set([id, ...Object.keys(carried.up)]);
    const things = [thing, ...now.library!.things.filter((t) => t.id !== id && pile.has(t.id))];
    this.hold = { id, carried, L, crate: crateOf(home.here.wall), grip: { x: p.x - thing.box.x, y: p.y - thing.box.y }, show: { things }, view: now.view };
    this.showHeld(pile);
    this.walk.start();
    return true;
  }

  private letGo(): void {
    const h = this.hold;
    const shown = this.store.current;
    if (!h || !shown || !this.now) return this.end();
    if (!this.last.current || !overRoom(this.root(), this.last.current)) return this.putBack();
    // The drawing waits where it lands until the room is saved and read again, so the book does not flash back.
    if (shown.outline) this.store.set({ ...shown, at: { x: shown.outline[0]!.x, y: shown.outline[0]!.y }, outline: null });
    this.hold = null;
    this.walk.stop();
    void this.now.session.act(dropAt({ id: h.id, ...shown.at })).finally(() => {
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
