// The Carpentry panel (packages P7a and P7b, spec W1 to W5, W9, W12 and W13): draws what room/woodPanel.ts and
// bookcasePanel.ts describe, in the approved prototype's look (wood.css), with a label on every control. The controls
// themselves are in WoodControls.tsx; the logic stays in room/.
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Group, Panel, WoodRef } from '../woodPanel';
import { ControlOf, type Kit } from './WoodControls';
import './wood.css';

/** Says which wood the panel is for, so the heading gets the focus when the owner chose it in the panel. */
const refKey = (r: WoodRef) => Object.values(r).join(':');

function GroupOf({ g, kit }: { g: Group; kit: Kit }) {
  return (
    <div className={`wood__group ${g.layout ? `wood__group--${g.layout}` : ''}`} {...(g.heading ? { role: 'group', 'aria-label': g.heading } : {})}>
      {g.heading && <h3 className="wood__heading">{g.heading}</h3>}
      {g.controls.map((c) => (
        <ControlOf key={c.key} c={c} kit={kit} layout={g.layout} />
      ))}
    </div>
  );
}

interface Props extends Kit {
  panel: Panel;
  onClose: () => void;
}

export function WoodPanel({ panel, run, choose, onClose }: Props) {
  const title = useRef<HTMLHeadingElement>(null);
  const shown = refKey(panel.ref);
  const box = useRef<HTMLElement>(null);
  // Chosen from inside the panel (or what had the focus is gone): the focus goes to the heading, not to the page.
  useEffect(() => {
    const at = document.activeElement;
    if (!at || at === document.body || box.current?.contains(at)) title.current?.focus();
  }, [shown]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    e.stopPropagation();
    onClose();
  };
  return (
    <section ref={box} className="wood" aria-labelledby="wood-title" onKeyDown={onKey}>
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
        <GroupOf key={g.key} g={g} kit={{ run, choose }} />
      ))}
    </section>
  );
}
