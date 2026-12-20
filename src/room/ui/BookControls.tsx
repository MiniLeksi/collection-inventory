// The book panel's own controls (package P8, spec K2 to K7), drawn the way the approved prototype's side panel draws
// them: the Roman tick, the two colours with their warning, "Move it to", and the photo of a real spine. What each does
// comes from the plain description in room/bookPanel.ts.
import { useEffect, useRef, useState } from 'react';
import { PhotoError, savePhoto } from '../../data/photos';
import { fixedInk, hardToRead } from '../../looks/phoneTheme';
import { useDb } from '../../ui/DbContext';
import type { Control } from '../woodPanel';
import { cutSpine } from './spinePhoto';
import type { Kit } from './WoodControls';

type Of<K extends Control['kind']> = Extract<Control, { kind: K }>;

/** What is shown while something is picked, until what is stored changes. */
function useLive<T extends string | boolean>(stored: T) {
  const [live, setLive] = useState<T>(stored);
  const [was, setWas] = useState<T>(stored);
  if (was !== stored) {
    setWas(stored);
    setLive(stored);
  }
  return [live, setLive] as const;
}

/** Ticked or not at once, while it is being saved; when nothing changed, as stored again. */
function Check({ c, run }: { c: Of<'check'>; run: Kit['run'] }) {
  const [on, setOn] = useLive<boolean>(c.checked);
  const tick = (next: boolean) => {
    setOn(next);
    void run(() => c.act(next)).then((said) => said.changed || setOn(c.checked));
  };
  return (
    <label className="wood__check">
      <input type="checkbox" data-control={c.key} checked={on} onChange={(e) => tick(e.currentTarget.checked)} />
      <span>{c.label}</span>
    </label>
  );
}

/** One colour: shown while it is picked, saved once it is (its `change`), and following what is stored. */
function Colour({ label, value, onPick, onSave }: { label: string; value: string; onPick: (value: string) => void; onSave: (value: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  const latest = useRef(onSave);
  useEffect(() => {
    latest.current = onSave;
  });
  useEffect(() => {
    if (ref.current) ref.current.value = value;
  }, [value]);
  useEffect(() => {
    const el = ref.current!; // drawn with this effect
    const commit = () => latest.current(el.value);
    el.addEventListener('change', commit);
    return () => el.removeEventListener('change', commit);
  }, []);
  return (
    <label className="wood__colour">
      <input ref={ref} type="color" defaultValue={value} onInput={(e) => onPick(e.currentTarget.value)} />
      <span>{label}</span>
    </label>
  );
}

function Colours({ c, run }: { c: Of<'colours'>; run: Kit['run'] }) {
  const [colour, setColour] = useLive<string>(c.colour);
  const [ink, setInk] = useLive<string>(c.ink);
  const save = (change: { colour?: string; ink?: string }) => void run(() => c.act(change));
  return (
    <div className="wood__colours">
      <Colour label="Book colour" value={c.colour} onPick={setColour} onSave={(value) => save({ colour: value })} />
      <Colour label="Text colour" value={c.ink} onPick={setInk} onSave={(value) => save({ ink: value })} />
      <div className="wood__warn" aria-live="polite">
        {hardToRead(ink, colour) && (
          <>
            <p className="wood__tip">That text is hard to read on that colour.</p>
            <button type="button" className="wood__btn" onClick={() => save({ colour, ink: fixedInk(colour) })}>
              Fix the text
            </button>
          </>
        )}
      </div>
    </div>
  );
}

/** A shelf picked from a list, moved there with its button: picking alone moves nothing. Also used by the unpacking box. */
export function Move({ c, run }: { c: Of<'move'>; run: Kit['run'] }) {
  const [to, setTo] = useState('');
  return (
    <div className="wood__move">
      <label className="wood__text">
        <span className="wood__label">{c.label}</span>
        <select className="wood__select" value={to} onChange={(e) => setTo(e.currentTarget.value)}>
          {c.options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      <button type="button" className="wood__btn" onClick={() => to && void run(() => c.act(to)).then(() => setTo(''))}>
        {c.button}
      </button>
    </div>
  );
}

const UNREADABLE = 'That picture could not be read. Try a JPEG or PNG.';
const UNSAVED = 'That picture could not be saved, so nothing changed.';

/** Takes a picture, cuts it to the spine's shape, keeps it and puts it on the book. */
function FilePick({ c, run, say }: { c: Of<'file'>; run: Kit['run']; say: Kit['say'] }) {
  const db = useDb();
  const input = useRef<HTMLInputElement>(null);
  const take = async (file: File) => {
    try {
      const photo = await savePhoto(db, await cutSpine(file, c.spine));
      await run(() => c.act(photo));
    } catch (e) {
      say?.(e instanceof PhotoError ? UNREADABLE : UNSAVED);
    }
  };
  return (
    <>
      <button type="button" className="wood__btn" onClick={() => input.current?.click()}>
        {c.label}
      </button>
      <input ref={input} type="file" accept="image/*" hidden onChange={(e) => {
        const file = e.currentTarget.files?.[0];
        e.currentTarget.value = ''; // the same picture can be picked again
        if (file) void take(file);
      }} />
    </>
  );
}

export function BookControl({ c, kit }: { c: Of<'check' | 'colours' | 'move' | 'file'>; kit: Kit }) {
  const { run, say } = kit;
  switch (c.kind) {
    case 'check':
      return <Check c={c} run={run} />;
    case 'colours':
      return <Colours c={c} run={run} />;
    case 'move':
      return <Move c={c} run={run} />;
    case 'file':
      return <FilePick c={c} run={run} say={say} />;
  }
}
