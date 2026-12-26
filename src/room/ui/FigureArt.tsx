// A figure or a Funko Pop in the Crypt, drawn as itself (package P10b, spec CR9, FP4 and FP6): the owner's own photo,
// whole, when there is one; else a drawing in the colour of its series: a standing figure on its base, or a Pop's big
// head on a small body, in the window of its box or alone. The name is not written on it: the button's own name says it.
import { useState, type SyntheticEvent } from 'react';
import type { LibraryThing } from '../library';
import { learnPicture } from './photoShapes';

const DARK = 'rgba(0, 0, 0, 0.45)';

/** A figure on a round base, or with its legs hanging down when it sits, drawn in a box 60 wide and 100 high. */
function FigureDrawing({ colour, sits }: { colour: string; sits: boolean }) {
  return (
    <svg aria-hidden="true" className="figure__drawing figure__drawing--figure" viewBox="0 0 60 100" preserveAspectRatio="xMidYMax meet">
      {!sits && <ellipse cx="30" cy="94" rx="24" ry="5" fill={DARK} />}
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

/** A Funko Pop: a big head on a small body, with its two black eyes; 60 wide and 100 high. */
function PopShape({ colour }: { colour: string }) {
  return (
    <>
      <ellipse cx="30" cy="96" rx="19" ry="3.5" fill={DARK} />
      <rect x="21" y="64" width="18" height="30" rx="4" fill={colour} />
      <rect x="14" y="66" width="7" height="14" rx="3" fill={colour} />
      <rect x="39" y="66" width="7" height="14" rx="3" fill={colour} />
      <rect x="9" y="8" width="42" height="54" rx="12" fill={colour} />
      <rect x="9" y="8" width="42" height="54" rx="12" fill="rgba(255,255,255,0.14)" />
      <circle cx="21" cy="36" r="4.5" fill="#0b0b0e" />
      <circle cx="39" cy="36" r="4.5" fill="#0b0b0e" />
    </>
  );
}

function PopDrawing({ colour }: { colour: string }) {
  return (
    <svg aria-hidden="true" className="figure__drawing figure__drawing--pop" viewBox="5 6 50 94" preserveAspectRatio="xMidYMax meet">
      <PopShape colour={colour} />
    </svg>
  );
}

/** A Pop's box: its window with the Pop behind it, and a band under it where the name stands on a real one. */
function PopBox({ colour }: { colour: string }) {
  return (
    <svg aria-hidden="true" className="figure__drawing figure__drawing--box" viewBox="0 0 62 86" preserveAspectRatio="none">
      <rect width="62" height="86" rx="1.5" fill={colour} />
      <rect width="62" height="86" rx="1.5" fill="rgba(0,0,0,0.42)" />
      <rect x="0.75" y="0.75" width="60.5" height="84.5" rx="1.5" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.5" />
      <rect x="6" y="9" width="50" height="61" rx="2" fill="#141118" />
      <g transform="translate(13.6 12.5) scale(0.58)">
        <PopShape colour={colour} />
      </g>
      <path d="M38 9 L49 9 L24 70 L13 70 Z" fill="rgba(255,255,255,0.09)" />
      <rect x="6" y="74" width="50" height="6.5" rx="1" fill="rgba(255,255,255,0.3)" />
    </svg>
  );
}

const isPop = (thing: LibraryThing) => thing.item.type === 'Funko Pop';
const isOut = (thing: LibraryThing) => isPop(thing) && !!thing.spot.view;

/** The photo it shows: its first, or for a Pop out of its box its second, when it has one (spec FP4). */
export const photoOf = (thing: LibraryThing): string | undefined => (isOut(thing) ? thing.item.photos?.[1] : undefined) ?? thing.item.photos?.[0];

/** A picture this close to the shape of a Pop's box is a picture of the box: it fills it, so that what stands on it stands on it. */
const LIKE_A_BOX = 0.15;

/** The owner's photo, whole, on the shelf. Its shape is remembered for the figure's next change of size (spec FP3). */
function Photo({ thing, url }: { thing: LibraryThing; url: string }) {
  const [boxed, setBoxed] = useState(false);
  const seen = (e: SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = e.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    learnPicture(photoOf(thing)!, e.currentTarget);
    setBoxed(isPop(thing) && !isOut(thing) && Math.abs(ratio / (thing.size.w / thing.size.h) - 1) < LIKE_A_BOX);
  };
  return <img className={`figure__photo ${boxed ? 'figure__photo--boxed' : ''}`} src={url} alt="" draggable={false} onLoad={seen} />;
}

/** The figure's picture, filling its box. `url` is its photo (photoOf), when it has one and it has been read. */
export function FigureArt({ thing, url }: { thing: LibraryThing; url?: string }) {
  if (url) return <Photo key={url} thing={thing} url={url} />;
  if (!isPop(thing)) return <FigureDrawing colour={thing.spine.colour} sits={thing.drop !== undefined} />;
  const Drawing = isOut(thing) ? PopDrawing : PopBox;
  return <Drawing colour={thing.spine.colour} />;
}
