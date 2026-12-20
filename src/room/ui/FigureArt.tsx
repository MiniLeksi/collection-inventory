// A figure or a Funko Pop in the Crypt, drawn as itself (package P10b, spec CR9): the owner's own photo, whole, when
// there is one; else a drawing in the colour of its series: a standing figure on its base, or a Pop's big head on a
// small body. The name is not written on it: the button's own name says it (as for the books).
import type { LibraryThing } from '../library';

const DARK = 'rgba(0, 0, 0, 0.45)';

/** A standing figure on a round base, drawn in a box 60 wide and 100 high. */
function StandingFigure({ colour }: { colour: string }) {
  return (
    <svg aria-hidden="true" className="figure__drawing figure__drawing--figure" viewBox="0 0 60 100" preserveAspectRatio="xMidYMax meet">
      <ellipse cx="30" cy="94" rx="24" ry="5" fill={DARK} />
      <rect x="20" y="58" width="8" height="34" rx="3" fill={colour} />
      <rect x="32" y="58" width="8" height="34" rx="3" fill={colour} />
      <path d="M17 30 L43 30 L40 62 L20 62 Z" fill={colour} />
      <rect x="9" y="30" width="8" height="30" rx="4" fill={colour} />
      <rect x="43" y="30" width="8" height="30" rx="4" fill={colour} />
      <circle cx="30" cy="18" r="11" fill={colour} />
      <path d="M17 30 L43 30 L40 62 L20 62 Z M19 16 A11 11 0 0 1 41 16 L36 12 L30 14 L24 11 Z" fill="rgba(255,255,255,0.12)" />
    </svg>
  );
}

/** A Funko Pop: a big head on a small body, with its two black eyes. */
function PopDrawing({ colour }: { colour: string }) {
  return (
    <svg aria-hidden="true" className="figure__drawing figure__drawing--pop" viewBox="0 0 60 100" preserveAspectRatio="xMidYMax meet">
      <ellipse cx="30" cy="96" rx="19" ry="3.5" fill={DARK} />
      <rect x="21" y="64" width="18" height="30" rx="4" fill={colour} />
      <rect x="14" y="66" width="7" height="14" rx="3" fill={colour} />
      <rect x="39" y="66" width="7" height="14" rx="3" fill={colour} />
      <rect x="9" y="8" width="42" height="54" rx="12" fill={colour} />
      <rect x="9" y="8" width="42" height="54" rx="12" fill="rgba(255,255,255,0.14)" />
      <circle cx="21" cy="36" r="4.5" fill="#0b0b0e" />
      <circle cx="39" cy="36" r="4.5" fill="#0b0b0e" />
    </svg>
  );
}

/** The figure's picture, filling its box. `url` is its first photo, when it has one and it has been read. */
export function FigureArt({ thing, url }: { thing: LibraryThing; url?: string }) {
  if (url) return <img className="figure__photo" src={url} alt="" draggable={false} />;
  const Drawing = thing.item.type === 'Funko Pop' ? PopDrawing : StandingFigure;
  return <Drawing colour={thing.spine.colour} />;
}
