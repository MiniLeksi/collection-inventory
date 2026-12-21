// The unpacking box beside the Choir's wheel (package P11a, spec CH3; decision 88): the CDs that wait in it, each with
// its case and Put it on the wheel.
import { useRef } from 'react';
import { usePhotoUrl } from '../../ui/photoUrl';
import type { LibraryThing } from '../library';

const nameOf = (item: LibraryThing['item']) => item.names[0] ?? '';

/** A boxed CD's case, small: the owner's photo of it, or its first picture. */
function BoxCover({ thing }: { thing: LibraryThing }) {
  const own = thing.look?.cover;
  const url = usePhotoUrl(typeof own === 'string' ? own : thing.item.photos?.[0]);
  return url ? <img className="choir__thumb" src={url} alt="" /> : null;
}

/** The unpacking box beside the wheel: the CDs that wait in it, each with Put it on the wheel (decision 88). */
export function ChoirBox({ waiting, onPut }: { waiting: readonly LibraryThing[]; onPut: (id: string) => Promise<unknown> }) {
  const ref = useRef<HTMLElement>(null);
  // The button pressed is gone with its CD: the box keeps the focus, so Esc still shuts it.
  const put = (id: string) => void onPut(id).then(() => ref.current?.contains(document.activeElement) || ref.current?.focus());
  return (
    <aside ref={ref} className="wood choir__box" aria-label="The unpacking box" tabIndex={-1}>
      <h2 className="choir__boxTitle">The unpacking box</h2>
      {waiting.length ? (
        <ul className="choir__waiting" aria-label="CDs in the box">
          {waiting.map((t) => (
            <li key={t.id}>
              <BoxCover thing={t} />
              <span>
                <b>{t.item.names[0]}</b>
                {t.item.creator && ` · ${t.item.creator}`}
              </span>
              <button type="button" className="button button--secondary" aria-label={`Put it on the wheel: ${nameOf(t.item)}`} onClick={() => put(t.id)}>
                Put it on the wheel
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">No CDs wait in the box.</p>
      )}
    </aside>
  );
}
