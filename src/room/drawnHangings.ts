// Where each thing that hangs is drawn (package P13b, spec DE10): worked out here, so the screen only gets numbers.
import type { Furnished } from './carpentry';
import { hangSize, isWeb, type Hanging } from './hangings';
import { stickPlace } from './stickers';

export interface Point {
  x: number;
  y: number;
}

export interface Drawn {
  h: Hanging;
  left: number;
  top: number;
  w: number;
  height: number;
  angle: number;
  /** The point the hand takes hold of: the middle, or near a web's corner. */
  grip: Point;
}

/** Where one is drawn, or null when what a sticker lies on is not seen. */
function drawnAt(room: Furnished, h: Hanging): Drawn | null {
  if (h.on) {
    const p = stickPlace(room, h);
    return p && { h, left: p.x - p.w / 2, top: p.y - p.h / 2, w: p.w, height: p.h, angle: p.ang, grip: { x: p.x, y: p.y } };
  }
  const { w, h: height } = hangSize(h);
  const grip = isWeb(h) ? { x: h.x + 10, y: h.y + 10 } : { x: h.x + w / 2, y: h.y + height / 2 };
  return { h, left: h.x, top: h.y, w, height, angle: h.tilt ?? 0, grip };
}

/** Everything seen on the wall and on the things, in the order it was hung. */
export const drawnHangings = (room: Furnished): Drawn[] => room.hangings.flatMap((h) => drawnAt(room, h) ?? []);
