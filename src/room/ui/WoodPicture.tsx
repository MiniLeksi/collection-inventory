// The drawings on the Carpentry panel's buttons (package P7b, spec W13; the approved prototype's buttons.js). A
// bookcase is drawn by the room's own drawing (woodDrawing.ts), so the button shows what the room shows; the wall
// shelf with its books and candle and the plinth with its figure are the prototype's. Decoration only: the button's
// words say what it is.
import { memo, type ReactNode } from 'react';
import { shapeOf, type Bookcase } from '../bookcase';
import type { Picture } from '../woodPanel';
import { woodDrawing } from './woodDrawing';

function Svg({ viewBox, children }: { viewBox: string; children: ReactNode }) {
  return (
    <svg className="wood__picture" aria-hidden="true" focusable="false" viewBox={viewBox}>
      {children}
    </svg>
  );
}

/** From just above the crown's tip to just under the plinth; a bookcase's `up` moves its top, not its floor. */
function BookcasePicture({ bookcase }: { bookcase: Bookcase }) {
  const shape = shapeOf(bookcase);
  return (
    <Svg viewBox={`0 ${24 + shape.up} ${shape.W} ${816 - shape.up}`}>
      {woodDrawing(shape, bookcase.shape).map((piece, i) => (
        <path key={i} {...piece} />
      ))}
    </Svg>
  );
}

/** Each shape of the two hand-drawn pictures, back to front, with its colour. */
const SHELF: ReadonlyArray<[string, string]> = [
  ['M6 44H70V51H6Z', '#7a5a5c'],
  ['M6 51H70V55H6Z', '#2a1d1f'],
  ['M14 55H22L18 68ZM54 55H62L58 68Z', '#4a3638'],
  ['M12 17H21V44H12Z', '#641d21'],
  ['M21 13H29V44H21Z', '#394955'],
  ['M29 20H38V44H29Z', '#6b5128'],
  ['M47 30H57V44H47Z', '#cabd9f'],
  ['M52 14q7 9 4 14q-4 5 -8 0q-3 -5 4 -14Z', '#d08a3c'],
];
const PLINTH: ReadonlyArray<[string, string]> = [
  ['M20 31H56V38H20Z', '#7a727c'],
  ['M23 38H53V42H23Z', '#2a262d'],
  ['M25 42H51V66H25Z', '#57515a'],
  ['M41 42H51V66H41Z', '#37323a'],
  ['M22 66H54V70H22Z', '#4b464e'],
  ['M18 70H58V77H18Z', '#6a636c'],
];
/** The little figure standing on the plinth, drawn at its own size and set on top of it. */
const FIGURE: ReadonlyArray<[string, string]> = [
  [
    'M30 4a10 10 0 0 1 10 10q0 7 -5 10l10 5q6 3 6 12l1 22l-7 1l-3 -18l-2 12l3 34h-10l-3 -26l-3 26h-10l3 -34l-2 -12l-3 18l-7 -1l1 -22q0 -9 6 -12l10 -5q-5 -3 -5 -10a10 10 0 0 1 10 -10Z',
    '#b9ae96',
  ],
  ['M12 92H48V98H12Z', '#2b2529'],
];
const shapes = (drawing: ReadonlyArray<[string, string]>) => drawing.map(([d, fill]) => <path key={d} d={d} fill={fill} />);

export const WoodPicture = memo(function WoodPicture({ picture }: { picture: Picture }) {
  if (picture.kind === 'bookcase') return <BookcasePicture bookcase={picture.bookcase} />;
  if (picture.kind === 'shelf') return <Svg viewBox="0 0 76 78">{shapes(SHELF)}</Svg>;
  return (
    <Svg viewBox="0 0 76 78">
      {shapes(PLINTH)}
      <g transform="translate(26.6 1) scale(.38 .305)">{shapes(FIGURE)}</g>
    </Svg>
  );
});
