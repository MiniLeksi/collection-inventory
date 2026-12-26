// What stands in the rooms, and how much room it takes (package P4b, carried over from the prototype's `size`,
// `fw`, `viewOf` and `bears`). A thing is an item of the collection or a decoration; the screens turn an item and its
// look (room/parts.ts) into a Thing, so these rules never need the database.

/** How a thing stands: upright, cover to the front, or lying down. */
export type Pose = 'stand' | 'face' | 'flat';

/** One photo of a figure or a Pop, with the size it shows at; `box` when it shows the Pop in its box. */
export interface View {
  w: number;
  h: number;
  box?: boolean;
}

export interface Thing {
  id: string;
  /** Books are manga, books and CDs. */
  shape: 'book' | 'figure' | 'pop' | 'decoration';
  name: string;
  /** Width and height when standing, after the owner's own sizes. */
  w: number;
  h: number;
  /** A CD case: cover out it is as wide as it is tall. */
  cd?: boolean;
  /** Figures and Pops: one per pose photo. Their size is the photo's, times `scale`. */
  views?: readonly View[];
  scale?: number;
  /** A figure that sits on the edge: the share of its height that hangs down over it (spec FP8). */
  sit?: number;
  /** Not owned: only its place is kept (decision 84). It never goes into the unpacking box. */
  placeOnly?: boolean;
  /** A decoration: which one it is (eyejar, lantern…), for the flat part a sticker holds on (stickers.ts). */
  art?: string;
}

/**
 * The owner's own look for a thing. Only the sizes matter to the room rules: a book's own width and height, or the
 * scale of anything else, the shape of a figure's picture (`ratio`, width by height) and how much of it hangs down when
 * it sits (`sit`). The rest (colours, title, picture) is kept as it is.
 */
export type Look = { w?: number; h?: number; k?: number; ratio?: number; sit?: number } & Record<string, unknown>;

/** The smallest and largest sizes the owner may give (the prototype's LIM): book width and height, and scale in %. */
export const SIZE_LIMITS = { w: [14, 64], h: [90, 150], k: [60, 170] } as const;

/** The smallest and largest size of a figure or a Pop, in % (spec FP2), and one step. */
export const FIGURE_SCALE = { min: 50, max: 200, step: 5 } as const;

/** How far a sitting figure hangs down, in % of its height (spec FP9). */
export const FIGURE_HANGS = { min: 5, max: 75, step: 1 } as const;

/** A figure in the shape of its picture, as large as the picture is drawn in its first frame (spec FP3). */
function framed(base: Thing, ratio?: number): Pick<Thing, 'w' | 'h'> {
  if (base.shape !== 'figure' || !ratio) return base;
  const h = Math.min(base.h, base.w / ratio);
  return { w: h * ratio, h };
}

/** A thing as it looks: a book with its own sizes, anything else scaled (0 or missing keeps the first size). */
export function looked(base: Thing, look: Look = {}): Thing {
  if (base.shape === 'book') return { ...base, w: look.w || base.w, h: look.h || base.h };
  const k = look.k || 1;
  const { scale: _, ...rest } = base;
  const { w, h } = framed(base, look.ratio);
  const sit = base.shape === 'figure' ? look.sit : 0;
  return { ...rest, w: w * k, h: h * k, ...(k !== 1 ? { scale: k } : {}), ...(sit ? { sit } : {}) };
}

/** Where a thing stands in a room: on a board or on another thing (`on`), how far along, and how. */
export interface Spot {
  on: string;
  x: number;
  pose: Pose;
  /** Leaning, in degrees: below zero to the left. */
  angle?: number;
  /** Upside down, or the back to the front. */
  flipped?: boolean;
  /** Which view of a figure or Pop. */
  view?: number;
}

/** Every thing in one room and where it stands. Never changed in place: each action makes a new one. */
export type Spots = Readonly<Record<string, Spot>>;

/** Only the parts of a spot that say how it stands (the prototype's `posed`). */
export function posed(spot: Partial<Spot> & { pose: Pose }): Pick<Spot, 'pose' | 'angle' | 'flipped' | 'view'> {
  return {
    pose: spot.pose,
    ...(spot.angle ? { angle: spot.angle } : {}),
    ...(spot.flipped ? { flipped: true } : {}),
    ...(spot.view ? { view: spot.view } : {}),
  };
}

type HowItStands = Pick<Spot, 'pose' | 'angle' | 'view'> & Partial<Pick<Spot, 'on'>>;

/** The view of a figure or Pop in this pose, or undefined for a book or decoration. */
export function viewOf(thing: Thing, how?: Pick<Spot, 'view'>): View | undefined {
  if (!thing.views) return undefined;
  return thing.views[how?.view ?? 0] ?? thing.views[0];
}

/** How wide a book is cover out: a CD as wide as tall, a book about two thirds of its height. */
export const faceWidth = (thing: Thing) => (thing.cd ? thing.h : Math.round(thing.h * 0.68));

/** Whether it sits on the edge as it is now: upright, and not on the floor, which has no edge (spec FP10). */
const sits = (thing: Thing, how: HowItStands) => !!thing.sit && how.pose === 'stand' && !how.angle && how.on !== 'floor';

/**
 * Width and height it takes, standing, cover out, lying or leaning. A leaning book takes the box around it, a sitting
 * figure only what is above the edge.
 */
export function sizeOf(thing: Thing, how: HowItStands): [number, number] {
  const view = viewOf(thing, how);
  if (view) {
    const z = thing.scale ?? 1;
    return [view.w * z, view.h * z];
  }
  if (how.pose === 'flat') return [thing.h, thing.w];
  const w = how.pose === 'face' ? faceWidth(thing) : thing.w;
  if (!how.angle) return [w, sits(thing, how) ? thing.h * (1 - thing.sit!) : thing.h];
  const t = (Math.abs(how.angle) * Math.PI) / 180;
  const cos = Math.cos(t);
  const sin = Math.sin(t);
  return [w * cos + thing.h * sin, thing.h * cos + w * sin];
}

/** The size its picture is drawn at: a Pop's in or out of its box, anything else's own. */
export function pictured(thing: Thing, how: Pick<Spot, 'view'>): Pick<Thing, 'w' | 'h'> {
  if (!thing.views) return { w: thing.w, h: thing.h };
  const [w, h] = sizeOf(thing, { pose: 'stand', ...how });
  return { w, h };
}

/** Can something stand or lie on it? A book lying flat carries, and so does a Pop in its box. */
export function carries(thing: Thing, how: HowItStands): boolean {
  return how.pose === 'flat' || (thing.shape === 'pop' && !!viewOf(thing, how)?.box);
}

/** A box on the wall: x, y of its top left corner, then width and height. */
export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** True when two boxes overlap by more than a pixel each way (touching is fine). */
export const overlaps = (a: Box, b: Box) => a.x < b.x + b.w - 1 && a.x + a.w > b.x + 1 && a.y < b.y + b.h - 1 && a.y + a.h > b.y + 1;
