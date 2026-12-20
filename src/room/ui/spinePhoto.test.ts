// How a photo of a real spine is cut to the spine's shape (package P8, spec K7; the prototype's `cutSpine`).
import { describe, expect, it } from 'vitest';
import { spineCut } from './spinePhoto';

describe('K7 cutting a photo to the spine', () => {
  it('a tall picture fills four times the spine, centred, without stretching', () => {
    expect(spineCut({ width: 200, height: 1200 }, { w: 28, h: 146 })).toEqual({ width: 112, height: 584, turned: false, scale: 0.56 });
  });

  it('a wide picture is a spine lying down: it is turned upright first', () => {
    expect(spineCut({ width: 1200, height: 200 }, { w: 28, h: 146 })).toEqual({ width: 112, height: 584, turned: true, scale: 0.56 });
  });

  it('a square picture is not turned, and covers the whole spine', () => {
    expect(spineCut({ width: 100, height: 100 }, { w: 30, h: 150 })).toMatchObject({ turned: false, scale: 6 });
  });

  it('a picture with no size is refused', () => {
    expect(() => spineCut({ width: 0, height: 0 }, { w: 28, h: 146 })).toThrow('could not be read');
  });
});
