// The owner's own pictures (package P13b part 4, spec DP1 to DP6): each one added is kept as its own part, listed
// under Your pictures, and hangs as often as wanted. The picture's bytes are a photo, stored under their hash.
import { HANG, type HangKind } from './hangings';
import type { RoomPart } from './parts';

export type PictureUse = 'poster' | 'sticker';

export interface OwnPicture {
  id: string;
  /** The photo's hash. */
  picture: string;
  /** Its width over its height. */
  ratio: number;
  use: PictureUse;
  /** When it was added, for the order of the list. */
  added: number;
}

/** The same picture added twice for the same use is listed once. */
export const ownPictureId = (picture: string, use: PictureUse) => `own-${picture.slice(0, 24)}-${use}`;

export const ownPicturePart = (p: Omit<OwnPicture, 'id'>): RoomPart => ({ ...p, id: ownPictureId(p.picture, p.use), kind: 'picture' });

/** The list with `p` in it; one already listed stays where it is. */
export const listed = (parts: readonly RoomPart[], p: Omit<OwnPicture, 'id'>): RoomPart[] =>
  parts.some((q) => q.id === ownPictureId(p.picture, p.use)) ? [...parts] : [...parts, ownPicturePart(p)];

const sound = (p: RoomPart): p is RoomPart & OwnPicture =>
  p.kind === 'picture' &&
  typeof p.picture === 'string' &&
  typeof p.ratio === 'number' &&
  p.ratio > 0 &&
  Number.isFinite(p.ratio) &&
  (p.use === 'poster' || p.use === 'sticker');

/** The sound entries, oldest first. One this version cannot read is left alone and not listed. */
export function ownPicturesFrom(parts: readonly RoomPart[]): OwnPicture[] {
  return parts
    .filter(sound)
    .map(({ id, picture, ratio, use, added }) => ({ id, picture, ratio, use, added: typeof added === 'number' ? added : 0 }))
    .sort((a, b) => a.added - b.added || a.id.localeCompare(b.id));
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

/**
 * The size, at 100 %, of a picture of this shape put on a hanging of kind `like`: as much wall as that kind takes, in
 * the picture's shape. A new sticker of your own has its longer side 56.
 */
export function ownShape(like: HangKind, ratio: number): { w: number; h: number } {
  if (like === 'mine') {
    const r = clamp(ratio, 0.15, 7);
    return { w: Math.round(r > 1 ? 56 : 56 * r), h: Math.round(r > 1 ? 56 / r : 56) };
  }
  const k = HANG[like];
  const r = clamp(ratio, 0.3, 3.4);
  const area = Math.sqrt(k.w * k.h);
  return { w: Math.round(area * Math.sqrt(r)), h: Math.round(area / Math.sqrt(r)) };
}
