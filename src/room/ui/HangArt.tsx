// The drawings of posters, webs, spiders and stickers (package P13b). The markup is our own, from the approved design
// (hangSvg.ts). Each is drawn once, unseen, and shown by reference, as the prototype does: the words printed on a
// poster then do not count as words written on its button. Your own pictures come later, so "mine" is an empty frame.
import { memo } from 'react';
import { HANG, type HangKind } from '../hangings';
import { HANG_SVG } from './hangSvg';

const EMPTY = '<rect width="56" height="56" fill="none" stroke="#6b5a43"/>';

/** The drawings, once on the page; every HangArt points here. Drawn once: a redraw of the room leaves them alone. */
export const HangDefs = memo(function HangDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        {(Object.keys(HANG) as HangKind[]).map((kind) => (
          // Fixed markup from hangSvg.ts, never anything the owner or a file typed.
          <g key={kind} id={`hang-art-${kind}`} dangerouslySetInnerHTML={{ __html: kind === 'mine' ? EMPTY : HANG_SVG[kind] }} />
        ))}
      </defs>
    </svg>
  );
});

export function HangArt({ kind, flipped }: { kind: HangKind; flipped?: boolean }) {
  const { w, h } = HANG[kind];
  return (
    <svg
      aria-hidden="true"
      className="hanging__art"
      viewBox={`0 0 ${w} ${h}`}
      preserveAspectRatio="xMidYMid meet"
      style={flipped ? { transform: 'scaleX(-1)' } : undefined}
    >
      <use href={`#hang-art-${kind}`} />
    </svg>
  );
}
