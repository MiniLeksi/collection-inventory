// The candles, jars and the rest on the shelves (package P13b part 3, spec DD2 to DD6): each a button where it stands,
// with its drawing, a flame that can be lit, and its smoke. Drawn once, unseen, and shown by reference (DecoDefs).
import { memo } from 'react';
import { DECORATION_KINDS, DECORATIONS, FLAMES, type DecorationKind } from '../decorations';
import type { LibraryDecoration } from '../library';
import { DECO_SVG } from './decoSvg';
import './decor.css';

/** The drawings, once on the page. */
export const DecoDefs = memo(function DecoDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
      <defs>
        {DECORATION_KINDS.map((kind) => (
          // Fixed markup from decoSvg.ts, never anything the owner or a file typed.
          <g key={kind} id={`deco-art-${kind}`} dangerouslySetInnerHTML={{ __html: DECO_SVG[kind] }} />
        ))}
      </defs>
    </svg>
  );
});

export function DecoArt({ kind, lit = true, flipped }: { kind: DecorationKind; lit?: boolean; flipped?: boolean }) {
  const { w, h } = DECORATIONS[kind];
  const style = { '--f': lit ? 1 : 0, ...(flipped ? { transform: 'scaleX(-1)' } : {}) };
  return (
    <svg aria-hidden="true" className="deco__art" viewBox={`0 0 ${w} ${h}`} style={style}>
      <use href={`#deco-art-${kind}`} />
    </svg>
  );
}

/** Where smoke rises from a flame or the cauldron (the design's numbers). */
const SMOKE: Partial<Record<DecorationKind, { x: number; y: number; puffs: number; wide: boolean }>> = {
  candle: { x: 23, y: 0, puffs: 2, wide: false },
  trio: { x: 48, y: 2, puffs: 2, wide: false },
  cauldron: { x: 44, y: 4, puffs: 6, wide: true },
};

/** At most this many smoke at once, so a full room stays quick. */
const SMOKING = 6;

function Smoke({ d, viewTop }: { d: LibraryDecoration; viewTop: number }) {
  const from = SMOKE[d.kind]!;
  return (
    <>
      {Array.from({ length: from.puffs }, (_, k) => (
        <span
          key={k}
          aria-hidden="true"
          className={`puff${from.wide ? ' puff--green' : ''}`}
          style={{ left: d.box.x + from.x + (from.wide ? ((k * 17) % 40) - 20 : 0), top: d.box.y + from.y - viewTop, animationDelay: `${-(k * (from.wide ? 0.77 : 2.9)).toFixed(2)}s` }}
        />
      ))}
    </>
  );
}

interface Props {
  decorations: readonly LibraryDecoration[];
  viewTop: number;
  chosen: string | null;
  smoke: boolean;
  /** Carried by the pointer: drawn faint in their places (spec DD7). */
  held: ReadonlySet<string>;
  onChoose: (id: string) => void;
}

export function Decorations({ decorations, viewTop, chosen, smoke, held, onChoose }: Props) {
  const smoking = smoke ? decorations.filter((d) => !held.has(d.id) && SMOKE[d.kind] && (d.lit || !FLAMES.has(d.kind))).slice(0, SMOKING) : [];
  return (
    <>
      {decorations.map((d) => (
        <button
          key={d.id}
          type="button"
          data-deco={d.id}
          className={`deco${chosen === d.id ? ' hanging--chosen' : ''}${held.has(d.id) ? ' deco--held' : ''}`}
          aria-label={`${d.name}, ${d.board}. Drag it, or press to change it`}
          aria-pressed={chosen === d.id}
          title={d.name}
          style={{ left: d.box.x, top: d.box.y - viewTop, width: d.box.w, height: d.box.h }}
          // With another one in the panel, the one taken hold of is the one meant (spec DD7).
          onPointerDown={() => chosen && chosen !== d.id && onChoose(d.id)}
          onClick={() => onChoose(d.id)}
        >
          <DecoArt kind={d.kind} lit={d.lit} flipped={d.flipped} />
        </button>
      ))}
      {smoking.map((d) => (
        <Smoke key={d.id} d={d} viewTop={viewTop} />
      ))}
    </>
  );
}
