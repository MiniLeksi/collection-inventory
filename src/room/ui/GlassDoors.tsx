// The two doors in front of every glass cabinet (spec W16, the prototype's `panesOf`). A drawing only: nothing presses
// them, and they stand open whenever the owner is working with something inside.
import { useSyncExternalStore } from 'react';
import { shapeOf } from '../bookcase';
import type { Library } from '../library';
import type { WoodRef } from '../woodPanel';
import type { DragStore } from './dragShow';
import { doorsOf } from './glassDrawing';
import { bookcaseChosen } from './LibraryWood';

interface Props {
  library: Library;
  viewTop: number;
  /** The things chosen: a book, a figure or a decoration. */
  chosen: ReadonlyArray<string | null | undefined>;
  wood: WoodRef | null;
  boxOpen: boolean;
  drag: DragStore;
}

/** The bookcases something chosen is in, or that are chosen themselves. */
function inUse({ library, chosen, wood }: Pick<Props, 'library' | 'chosen' | 'wood'>): ReadonlySet<string | undefined> {
  const holding = [...library.things, ...library.decorations].filter((t) => chosen.includes(t.id)).map((t) => t.bookcase);
  return new Set([bookcaseChosen(wood), ...holding]);
}

export function GlassDoors({ library, viewTop, chosen, wood, boxOpen, drag }: Props) {
  const carrying = useSyncExternalStore(drag.subscribe, () => drag.current !== null); // drawn again only when it starts or ends
  const glass = library.wall.bookcases.filter((c) => c.shape === 'glass');
  if (!glass.length) return null;
  const used = inUse({ library, chosen, wood });
  return glass.map((c) => (
    <div key={c.id} className={`doors ${carrying || boxOpen || used.has(c.id) ? 'doors--open' : ''}`} data-doors={c.id} aria-hidden="true" style={{ left: c.x, top: -viewTop }}>
      {doorsOf(shapeOf(c)).map((pane) => (
        <div key={pane.left} className="doors__pane" style={pane} />
      ))}
    </div>
  ));
}
