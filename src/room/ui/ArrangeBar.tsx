// The buttons for the chosen book (package P6 stage 2, spec M14; the prototype's side panel and its Undo and Redo):
// Move left and Move right for a mouse or a finger, as the arrows do (held down they keep going, as the prototype's
// `press`: after 340 ms, a step every 60 ms), In the unpacking box (asks first), Undo and Redo.
import { useEffect, useRef, type PointerEvent } from 'react';

/** How long a Move button is held before it keeps going, and how often it steps then (the prototype's numbers). */
export const REPEAT_AFTER_MS = 340;
export const REPEAT_EVERY_MS = 60;

/** A step held down: after a while it repeats, never starting a step while the last one is still being saved. */
function useHeldStep(step: (held: boolean) => Promise<unknown>) {
  const timer = useRef(0);
  const ran = useRef(false);
  const busy = useRef(false);
  const stop = () => {
    clearTimeout(timer.current);
    clearInterval(timer.current);
  };
  // Held while the window loses the focus, the release never arrives: stop then too.
  useEffect(() => {
    window.addEventListener('blur', stop);
    return () => {
      window.removeEventListener('blur', stop);
      stop();
    };
  }, []);
  const once = () => {
    if (busy.current) return;
    busy.current = true;
    void step(true).finally(() => (busy.current = false));
  };
  return {
    onPointerDown: (e: PointerEvent) => {
      if (e.button !== 0) return;
      stop();
      ran.current = false;
      timer.current = window.setTimeout(() => {
        ran.current = true;
        timer.current = window.setInterval(once, REPEAT_EVERY_MS);
      }, REPEAT_AFTER_MS);
    },
    onPointerUp: stop,
    onPointerLeave: stop,
    onPointerCancel: stop,
    // A click after a hold that kept going is the end of the hold, not one more step; Enter and Space make one step.
    onClick: () => {
      if (ran.current) ran.current = false;
      else void step(false);
    },
  };
}

interface Props {
  /** The chosen book's name as written on it, or null when none is chosen. */
  chosen: string | null;
  canUndo: boolean;
  canRedo: boolean;
  onStep: (d: 1 | -1, held: boolean) => Promise<unknown>;
  onBox: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export function ArrangeBar({ chosen, canUndo, canRedo, onStep, onBox, onUndo, onRedo }: Props) {
  const left = useHeldStep((held) => onStep(-1, held));
  const right = useHeldStep((held) => onStep(1, held));
  return (
    <div className="arrange" role="group" aria-label="Arrange the Library">
      {chosen ? (
        <>
          <span className="arrange__name">{chosen}:</span>
          <button type="button" className="button button--secondary arrange__move" {...left}>
            Move left
          </button>
          <button type="button" className="button button--secondary arrange__move" {...right}>
            Move right
          </button>
          <button type="button" className="button button--secondary" onClick={onBox}>
            In the unpacking box
          </button>
        </>
      ) : (
        <span className="muted">Choose a book to move it: press it, or Tab to it.</span>
      )}
      <span className="arrange__history">
        <button type="button" className="button button--secondary" disabled={!canUndo} onClick={onUndo}>
          Undo
        </button>
        <button type="button" className="button button--secondary" disabled={!canRedo} onClick={onRedo}>
          Redo
        </button>
      </span>
    </div>
  );
}
