// The room's own yes or no question (package P6 stage 2, spec M15; the prototype's ask box in keys.js and Main): over
// the Library, read out as soon as it opens, the focus on the yes button, Tab kept between the two buttons, Esc for
// no, and the focus back where it was afterwards. It replaces the browser's own confirm box (decision 142).
import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';

/** What a question says, and its two answers in the prototype's words. */
export interface Question {
  text: string;
  yes?: string;
  no?: string;
  /** The focus starts on the no button: for what cannot be done by accident (deleting from the collection). */
  safe?: boolean;
}

interface Asking extends Question {
  answer: (yes: boolean) => void;
}

function Ask({ asking }: { asking: Asking }) {
  const id = useId();
  const yes = useRef<HTMLButtonElement>(null);
  const no = useRef<HTMLButtonElement>(null);
  useEffect(() => (asking.safe ? no : yes).current?.focus(), [asking]);
  const onKey = (e: KeyboardEvent) => {
    e.stopPropagation(); // the room's keys and Ctrl Z wait until it is answered
    if (e.key === 'Escape') {
      e.preventDefault();
      asking.answer(false);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      (document.activeElement === yes.current ? no : yes).current?.focus();
    }
  };
  return (
    <div className="ask">
      <div className="ask__box" role="alertdialog" aria-modal="true" aria-labelledby={id} onKeyDown={onKey}>
        <p className="ask__text" id={id}>
          {asking.text}
        </p>
        <div className="ask__answers">
          <button ref={yes} type="button" className="button button--primary" onClick={() => asking.answer(true)}>
            {asking.yes ?? 'Put it in'}
          </button>
          <button ref={no} type="button" className="button button--secondary" onClick={() => asking.answer(false)}>
            {asking.no ?? 'Keep it here'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The question on screen while one is asked, and `ask`, which resolves to the answer. One question at a time: asked while one is open, the answer is no at once. */
export function useQuestion(): { question: ReactNode; ask: (q: Question) => Promise<boolean>; asking: boolean } {
  const [asking, setAsking] = useState<Asking | null>(null);
  const open = useRef(false);
  const ask = useCallback(
    (q: Question) =>
      new Promise<boolean>((resolve) => {
        if (open.current) return resolve(false);
        open.current = true;
        const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const answer = (yes: boolean) => {
          open.current = false;
          setAsking(null);
          // Back to where it was: the book, or the button that asked. Left alone if that is gone.
          if (back?.isConnected) back.focus();
          resolve(yes);
        };
        setAsking({ ...q, answer });
      }),
    [],
  );
  return { question: asking && <Ask asking={asking} />, ask, asking: !!asking };
}
