// The room's side panel (packages P7a, P7b and P8, spec W1 to W5, W9, W12, W13 and K1): draws what room/woodPanel.ts,
// bookcasePanel.ts and bookPanel.ts describe, in the approved prototype's look (wood.css), with a label on every
// control. The controls themselves are in WoodControls.tsx and BookControls.tsx; the logic stays in room/.
import { useEffect, useLayoutEffect, useRef, type FocusEvent, type KeyboardEvent, type RefObject } from 'react';
import type { Group, Panel } from '../woodPanel';
import { ControlOf, type Kit } from './WoodControls';
import './wood.css';

function GroupOf({ g, kit, of }: { g: Group; kit: Kit; of: string }) {
  return (
    <div className={`wood__group ${g.layout ? `wood__group--${g.layout}` : ''}`} {...(g.heading ? { role: 'group', 'aria-label': g.heading } : {})}>
      {g.heading && <h3 className="wood__heading">{g.heading}</h3>}
      {g.controls.map((c) => (
        // Keyed by what the panel is for too, so a field never carries what was typed to another book or wood.
        <ControlOf key={`${of}:${c.key}`} c={c} kit={kit} layout={g.layout} />
      ))}
    </div>
  );
}

interface Props extends Kit {
  panel: Pick<Panel, 'title' | 'lines' | 'groups'>;
  /** What the panel is for (a book, a piece of wood). */
  shown: string;
  /** Takes the focus when it opens, wherever the focus was (the book panel, spec K1). */
  takeFocus?: boolean;
  onClose: () => void;
}

/**
 * The heading has the focus when the panel opens to take it, or when what it shows was chosen from inside it. A control
 * that saves may be drawn anew or go away: the focus then goes to its new self, else to the heading (bug B-023).
 */
function useFocusKept(box: RefObject<HTMLElement | null>, shown: string, takeFocus: boolean) {
  const title = useRef<HTMLHeadingElement>(null);
  const had = useRef<HTMLElement | null>(null);
  const opened = useRef(false);
  useEffect(() => {
    const at = document.activeElement;
    if ((takeFocus && !opened.current) || !at || at === document.body || box.current?.contains(at)) title.current?.focus();
    opened.current = true;
  }, [box, shown, takeFocus]);
  useLayoutEffect(() => {
    const was = had.current;
    if (!was || was.isConnected || (document.activeElement && document.activeElement !== document.body)) return;
    const again = was.dataset.control ? box.current?.querySelector<HTMLElement>(`[data-control="${was.dataset.control}"]`) : null;
    (again ?? title.current)?.focus();
  });
  const onFocus = (e: FocusEvent) => (had.current = e.target as HTMLElement);
  const onBlur = (e: FocusEvent) => {
    if ((e.target as HTMLElement).isConnected) had.current = null;
  };
  return { title, onFocus, onBlur };
}

export function WoodPanel({ panel, shown, takeFocus = false, run, choose, say, onClose }: Props) {
  const box = useRef<HTMLElement>(null);
  const { title, onFocus, onBlur } = useFocusKept(box, shown, takeFocus);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onClose();
  };
  return (
    <section ref={box} className="wood" aria-labelledby="wood-title" onKeyDown={onKey} onFocus={onFocus} onBlur={onBlur}>
      <div className="wood__head">
        <h2 id="wood-title" ref={title} tabIndex={-1} className="wood__title">
          {panel.title}
        </h2>
        <button type="button" className="wood__close" onClick={onClose}>
          Close
        </button>
      </div>
      {panel.lines.map((line) => (
        <p key={line} className="wood__tip">
          {line}
        </p>
      ))}
      {panel.groups.map((g) => (
        <GroupOf key={g.key} g={g} kit={{ run, choose, say }} of={shown} />
      ))}
    </section>
  );
}
