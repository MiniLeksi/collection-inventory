// "This book" above the room (spec AB2 and AB3): one button, and under it the list of what can be done with what is
// chosen. The list closes by itself once something of it is used, except by what is marked data-stay (Move left and
// right); Esc, a press anywhere else and Tab past its end close it too.
import { useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';

interface Props {
  /** What the button says: "This book", or "5 chosen". */
  words: string;
  /** What is chosen, by its whole name; null when nothing is. */
  name: string | null;
  children: ReactNode;
}

/** The button of the list that was used and closes it, if the press was on one. */
const closing = (e: MouseEvent) => (e.target as HTMLElement).closest('button:not([data-stay])');

function useList() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const outside = (el: EventTarget | null) => !root.current?.contains(el as Node | null);
  useEffect(() => {
    if (!open) return;
    const onPress = (e: Event) => outside(e.target) && setOpen(false);
    document.addEventListener('pointerdown', onPress, true);
    return () => document.removeEventListener('pointerdown', onPress, true);
  }, [open]);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !open) return;
    e.stopPropagation(); // the details, a panel and choosing several stay as they are
    button.current?.focus();
    setOpen(false);
  };
  return {
    open,
    button,
    toggle: () => setOpen(!open),
    around: { ref: root, onKeyDown, onBlur: (e: FocusEvent) => e.relatedTarget && outside(e.relatedTarget) && setOpen(false) },
    // The focus goes first, so that what is asked or opened gives it back to a button that is still there; the list
    // goes last: taken away before the press has done its work, that work would never be done.
    inside: { onClickCapture: (e: MouseEvent) => void (closing(e) && button.current?.focus()), onClick: (e: MouseEvent) => void (closing(e) && setOpen(false)) },
  };
}

export function ThisMenu({ words, name, children }: Props) {
  const id = useId();
  const { open, button, toggle, around, inside } = useList();
  return (
    <div className="this" {...around}>
      <button ref={button} type="button" className="button button--secondary" aria-expanded={open} aria-controls={open ? id : undefined} data-this="" onClick={toggle}>
        {words}
        <svg className="this__arrow" viewBox="0 0 12 8" aria-hidden="true">
          <path d="M1 1.5 6 6.5 11 1.5" />
        </svg>
      </button>
      {open && (
        <div id={id} className="this__list" role="group" aria-label={name ?? 'Nothing is chosen'} {...inside}>
          {name && <p className="this__name">{name}</p>}
          {children}
        </div>
      )}
    </div>
  );
}
