// Where each thing that hangs is drawn (package P13b, spec DE10), checked number by number (package P14: the StrykerJS
// run found this file barely tried outside the screen tests): a poster at its corner with its own size and tilt, a web
// held near its corner, a sticker where it lies on what it is stuck to, and a sticker on something not seen left out.
import { describe, expect, it } from 'vitest';
import { drawnHangings } from './drawnHangings';
import type { Hanging } from './hangings';
import { libraryHome } from './library';
import { boardsFor, stickPlace } from './stickers';

const start = libraryHome([], []).shown.here;
const roomWith = (hangings: Hanging[]) => ({ ...start, hangings, thing: start.thing });

describe('DE10 where each hanging is drawn', () => {
  it('a poster: at its corner, its kind’s size times its own, untilted, held in its middle', () => {
    const poster: Hanging = { id: 'h1', kind: 'raven', x: 300, y: 80, size: 1.5 };
    expect(drawnHangings(roomWith([poster]))).toEqual([{ h: poster, left: 300, top: 80, w: 180, height: 240, angle: 0, grip: { x: 390, y: 200 } }]);
  });

  it('the owner’s own picture: its own shape, and its tilt', () => {
    const mine: Hanging = { id: 'h2', kind: 'pic', x: 10, y: 20, size: 2, w: 30, h: 50, tilt: -8, picture: 'abc' };
    expect(drawnHangings(roomWith([mine]))).toEqual([{ h: mine, left: 10, top: 20, w: 60, height: 100, angle: -8, grip: { x: 40, y: 70 } }]);
  });

  it('a web is taken hold of near its corner, not its middle', () => {
    const web: Hanging = { id: 'h3', kind: 'web', x: 500, y: 40, size: 1 };
    expect(drawnHangings(roomWith([web]))[0]).toMatchObject({ left: 500, top: 40, w: 120, height: 120, grip: { x: 510, y: 50 } });
    const spider: Hanging = { id: 'h4', kind: 'spider', x: 700, y: 0, size: 0.5 };
    expect(drawnHangings(roomWith([spider]))[0]).toMatchObject({ w: 20, height: 76, grip: { x: 710, y: 10 } });
  });

  it('a sticker on a board of the room: where it lies there, its middle in the middle, turned with it', () => {
    const side = boardsFor(start)[0]!;
    const sticker: Hanging = { id: 'h5', kind: 'sbat', x: 0, y: 0, size: 0.8, tilt: 12, on: { id: side.id, side: side.side, u: 30, v: 20, wall: true } };
    const room = roomWith([sticker]);
    const p = stickPlace(room, sticker)!;
    expect(p).not.toBeNull();
    expect(drawnHangings(room)).toEqual([{ h: sticker, left: p.x - p.w / 2, top: p.y - p.h / 2, w: p.w, height: p.h, angle: p.ang, grip: { x: p.x, y: p.y } }]);
    expect([p.w, p.h]).not.toEqual([0, 0]);
  });

  it('a sticker on something not seen is left out; the others are drawn in the order they were hung', () => {
    const lost: Hanging = { id: 'h6', kind: 'sskull', x: 0, y: 0, size: 1, on: { id: 'nowhere', side: 'front', u: 1, v: 1 } };
    const a: Hanging = { id: 'a', kind: 'moons', x: 1, y: 2, size: 1 };
    const b: Hanging = { id: 'b', kind: 'him', x: 3, y: 4, size: 1 };
    expect(drawnHangings(roomWith([a, lost, b])).map((d) => d.h.id)).toEqual(['a', 'b']);
  });

  it('nothing hung, nothing drawn', () => {
    expect(drawnHangings(roomWith([]))).toEqual([]);
  });
});
