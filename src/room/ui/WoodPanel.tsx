// The Carpentry panel (package P7a, spec W1 to W5, W9 and W12): draws what room/woodPanel.ts and bookcasePanel.ts
// describe, plain, with a label on every control. Package P7b gives it the prototype's look and pictures; the logic
// stays there. A slider saves when it is let go (its `change`), not while it is dragged.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import type { Said } from '../editing';
import type { Control, Panel, WoodRef } from '../woodPanel';
import { useHeldStep } from './ArrangeBar';
import type { Make } from './useWoodWork';

interface Kit {
  run: (make: Make) => Promise<Said>;
  choose: (to: WoodRef) => void;
}

/** A slider shows its value as it moves and saves once let go; refused or stopped short, it shows what is stored. */
function Range({ c, run }: { c: Extract<Control, { kind: 'range' }>; run: Kit['run'] }) {
  const ref = useRef<HTMLInputElement>(null);
  const [live, setLive] = useState(c.value);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const commit = () => {
      void run(() => c.act(Number(el.value))).then(() => {
        // Still here: the stored value did not change (refused), so the slider goes back to it.
        el.value = String(c.value);
        setLive(c.value);
      });
    };
    el.addEventListener('change', commit);
    return () => el.removeEventListener('change', commit);
  }, [c, run]);
  return (
    <label className="wood__range">
      <span className="wood__label">
        {c.label}
        <span className="wood__value">{c.words(live)}</span>
      </span>
      <input ref={ref} type="range" min={c.min} max={c.max} step={1} defaultValue={c.value} onInput={(e) => setLive(Number(e.currentTarget.value))} />
    </label>
  );
}

/** A name: saved with Enter or on leaving the field, when it changed. */
function Text({ c, run }: { c: Extract<Control, { kind: 'text' }>; run: Kit['run'] }) {
  const save = (value: string) => value !== c.value && void run(() => c.act(value));
  return (
    <label className="wood__text">
      <span className="wood__label">{c.label}</span>
      <input
        type="text"
        className="field__input"
        defaultValue={c.value}
        maxLength={c.max}
        onBlur={(e) => save(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && save(e.currentTarget.value)}
      />
    </label>
  );
}

function Held({ c, run }: { c: Extract<Control, { kind: 'held' }>; run: Kit['run'] }) {
  const held = useHeldStep((h) => run(() => c.act(h)));
  return (
    <button type="button" className="button button--secondary" {...held}>
      {c.label}
    </button>
  );
}

function Pick({ c, run }: { c: Extract<Control, { kind: 'pick' }>; run: Kit['run'] }) {
  return (
    <label className="wood__text">
      <span className="wood__label">{c.label}</span>
      <select className="field__input" value={c.value} onChange={(e) => void run(() => c.act(e.currentTarget.value))}>
        {c.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** One of a few, each a button that shows whether it is the one (Made of). */
function Pressed({ c, run }: { c: Extract<Control, { kind: 'pressed' }>; run: Kit['run'] }) {
  return (
    <div className="wood__pressed" role="group" aria-label={c.label}>
      <span className="wood__label">{c.label}</span>
      {c.options.map((o) => (
        <button key={o.label} type="button" className="button button--secondary" aria-pressed={o.pressed} onClick={() => void run(o.act)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Goes to another piece of wood in the panel; its note (how many things, which rows) is read with it. */
function Choose({ c, choose }: { c: Extract<Control, { kind: 'choose' }>; choose: Kit['choose'] }) {
  return (
    <button type="button" className="button button--secondary wood__choose" aria-label={c.note ? `${c.label}, ${c.note}` : undefined} onClick={() => choose(c.to)}>
      <b>{c.label}</b>
      {c.note && <span className="wood__note"> · {c.note}</span>}
    </button>
  );
}

function ControlOf({ c, kit }: { c: Control; kit: Kit }) {
  const { run, choose } = kit;
  switch (c.kind) {
    case 'range':
      return <Range key={`${c.key}:${c.value}`} c={c} run={run} />;
    case 'text':
      return <Text key={`${c.key}:${c.value}`} c={c} run={run} />;
    case 'held':
      return <Held c={c} run={run} />;
    case 'button':
      return (
        <button type="button" className="button button--secondary" aria-label={c.aria} onClick={() => void run(c.act)}>
          {c.label}
        </button>
      );
    case 'choose':
      return <Choose c={c} choose={choose} />;
    case 'pick':
      return <Pick c={c} run={run} />;
    case 'pressed':
      return <Pressed c={c} run={run} />;
    case 'note':
      return <p className="muted wood__tip">{c.text}</p>;
  }
}

/** Says which wood the panel is for, so the heading gets the focus when the owner chose it in the panel. */
const refKey = (r: WoodRef) => Object.values(r).join(':');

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
        <button type="button" className="button button--secondary" onClick={onClose}>
          Close
        </button>
      </div>
      {panel.lines.map((line) => (
        <p key={line} className="muted wood__tip">
          {line}
        </p>
      ))}
      {panel.groups.map((g) => (
        <div key={g.key} className="wood__group" {...(g.heading ? { role: 'group', 'aria-label': g.heading } : {})}>
          {g.heading && <h3 className="wood__heading">{g.heading}</h3>}
          {g.controls.map((c) => (
            <ControlOf key={c.key} c={c} kit={{ run, choose }} />
          ))}
        </div>
      ))}
    </section>
  );
}
