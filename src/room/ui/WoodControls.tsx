// Each kind of control in the Carpentry panel (packages P7a and P7b, spec W1 to W5, W9 and W13), drawn the way the
// approved prototype's side panel draws it, from the plain description in room/woodPanel.ts. What a control does stays
// there; here it is only shown and used. A slider saves when it is let go (its `change`), not while it is dragged.
import { useEffect, useRef, useState } from 'react';
import type { Said } from '../editing';
import type { Control, Group, Picture, WoodRef } from '../woodPanel';
import { useHeldStep } from './ArrangeBar';
import type { Make } from './useWoodWork';
import { WoodPicture } from './WoodPicture';

export interface Kit {
  run: (make: Make) => Promise<Said>;
  choose: (to: WoodRef) => void;
}

type Of<K extends Control['kind']> = Extract<Control, { kind: K }>;

/** A slider shows its value as it moves and saves once let go; refused or stopped short, it shows what is stored. */
function Range({ c, run }: { c: Of<'range'>; run: Kit['run'] }) {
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
function Text({ c, run }: { c: Of<'text'>; run: Kit['run'] }) {
  const save = (value: string) => value !== c.value && void run(() => c.act(value));
  return (
    <label className="wood__text">
      <span className="wood__label">{c.label}</span>
      <input
        type="text"
        className="wood__field"
        defaultValue={c.value}
        maxLength={c.max}
        onBlur={(e) => save(e.currentTarget.value)}
        onKeyDown={(e) => e.key === 'Enter' && save(e.currentTarget.value)}
      />
    </label>
  );
}

/** The classes of a button: a picture tile or a plain one, how it stands out, and whether it takes the whole line. */
function classOf({ picture, look, wide }: { picture?: Picture; look?: string; wide?: boolean }): string {
  return ['wood__btn', picture && 'wood__btn--tile', look && `wood__btn--${look}`, wide && 'wood__btn--wide'].filter(Boolean).join(' ');
}

function Held({ c, run }: { c: Of<'held'>; run: Kit['run'] }) {
  const held = useHeldStep((h) => run(() => c.act(h)));
  return (
    <button type="button" className="wood__btn" {...held}>
      {c.label}
    </button>
  );
}

function Press({ c, run }: { c: Of<'button'>; run: Kit['run'] }) {
  return (
    <button type="button" className={classOf(c)} aria-label={c.aria} onClick={() => void run(c.act)}>
      {c.picture && <WoodPicture picture={c.picture} />}
      {c.label}
    </button>
  );
}

function Pick({ c, run }: { c: Of<'pick'>; run: Kit['run'] }) {
  return (
    <label className="wood__text">
      <span className="wood__label">{c.label}</span>
      <select className="wood__select" value={c.value} onChange={(e) => void run(() => c.act(e.currentTarget.value))}>
        {c.options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** One of a few, each a button that shows whether it is the one; Made of also shows each look. */
function Pressed({ c, run }: { c: Of<'pressed'>; run: Kit['run'] }) {
  return (
    <div className="wood__pressed" role="group" aria-label={c.label}>
      <span className="wood__label">{c.label}</span>
      {c.options.map((o) => (
        <button key={o.label} type="button" className={o.picture ? 'wood__seg wood__seg--tile' : 'wood__seg'} aria-pressed={o.pressed} onClick={() => void run(o.act)}>
          {o.picture && <WoodPicture picture={o.picture} />}
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Goes to another piece of wood in the panel; its note (how many things, which rows) is read with it. */
function Choose({ c, choose, pair }: { c: Of<'choose'>; choose: Kit['choose']; pair: boolean }) {
  // A picture tile; in a pair a plain button (Bookcase, beside Take it out); else a row of the list.
  const className = c.picture ? classOf(c) : pair ? 'wood__btn' : 'wood__item';
  return (
    <button type="button" className={className} aria-label={c.note ? `${c.label}, ${c.note}` : undefined} onClick={() => choose(c.to)}>
      {c.picture && <WoodPicture picture={c.picture} />}
      <b>{c.label}</b>
      {/* The space keeps the words apart in the text a screen reader and axe see. */}
      {c.note && ' '}
      {c.note && <span className="wood__note">{c.note}</span>}
    </button>
  );
}

export function ControlOf({ c, kit, layout }: { c: Control; kit: Kit; layout: Group['layout'] }) {
  const { run, choose } = kit;
  switch (c.kind) {
    case 'range':
      return <Range key={`${c.key}:${c.value}`} c={c} run={run} />;
    case 'text':
      return <Text key={`${c.key}:${c.value}`} c={c} run={run} />;
    case 'held':
      return <Held c={c} run={run} />;
    case 'button':
      return <Press c={c} run={run} />;
    case 'choose':
      return <Choose c={c} choose={choose} pair={layout === 'pair'} />;
    case 'pick':
      return <Pick c={c} run={run} />;
    case 'pressed':
      return <Pressed c={c} run={run} />;
    case 'note':
      return <p className="wood__tip">{c.text}</p>;
  }
}
