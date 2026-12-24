// One bookcase of the wall, drawn. Only the picture: the books and its name plate are buttons on top of it (WoodButtons).
// Only bookcases near the window are drawn (spec L12); each knows itself when it comes near (useNear, B-033).
import { memo } from 'react';
import { shapeOf, type Bookcase } from '../bookcase';
import { lightsOf } from './glassDrawing';
import { useNear } from './useNear';
import { woodDrawing } from './woodDrawing';

export const BookcaseArt = memo(function BookcaseArt({ bookcase, viewTop }: { bookcase: Bookcase; viewTop: number }) {
  const shape = shapeOf(bookcase);
  const near = useNear(bookcase.x, shape.W);
  if (!near) return null;
  return (
    <div className="room__case" style={{ left: bookcase.x, top: -viewTop, width: shape.W }}>
      <svg aria-hidden="true" width={shape.W} height={848} className="room__wood">
        {woodDrawing(shape, bookcase.shape).map((piece, i) => (
          <path key={i} {...piece} />
        ))}
      </svg>
      {bookcase.shape === 'glass' && lightsOf(shape).map((light) => <div key={light.top} className="room__light" style={light} />)}
    </div>
  );
});
