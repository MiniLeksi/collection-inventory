// One bookcase of the wall, drawn, with its name on a plate. Only the picture: the books are buttons on top of it.
// Only bookcases near the window are drawn (spec L12); memo keeps one from being worked out again while walking.
import { memo } from 'react';
import { shapeOf, type Bookcase } from '../bookcase';
import { woodDrawing } from './woodDrawing';

export const BookcaseArt = memo(function BookcaseArt({ bookcase, viewTop }: { bookcase: Bookcase; viewTop: number }) {
  const shape = shapeOf(bookcase);
  return (
    <div className="room__case" style={{ left: bookcase.x, top: -viewTop, width: shape.W }}>
      <svg aria-hidden="true" width={shape.W} height={848} className="room__wood">
        {woodDrawing(shape, bookcase.shape).map((piece, i) => (
          <path key={i} {...piece} />
        ))}
      </svg>
      <span className="room__plate" style={{ left: shape.W / 2 - 100, top: 97 + shape.up }}>
        {bookcase.name}
      </span>
    </div>
  );
});
