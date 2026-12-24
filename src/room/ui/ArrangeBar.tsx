// The buttons for the chosen book (package P6 stage 2, spec M14; the prototype's side panel and its Undo and Redo):
// Move left and Move right for a mouse or a finger, as the arrows do (held down they keep going, as the prototype's
// `press`: after 340 ms, a step every 60 ms), In the unpacking box (asks first), Undo and Redo; from package P7a also
// Make a gap after it, and the button that opens the Carpentry panel; from P8 also Change its look (BookLook.tsx).
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';

/** How long a Move button is held before it keeps going, and how often it steps then (the prototype's numbers). */
export const REPEAT_AFTER_MS = 340;
export const REPEAT_EVERY_MS = 60;

/** A step held down: after a while it repeats, never starting a step while the last one is still being saved. Also for the Carpentry panel's Move buttons. */
export function useHeldStep(step: (held: boolean) => Promise<unknown>) {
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

const WORDS = { several: 'Select several', left: 'Move left', right: 'Move right', box: 'In the unpacking box', gap: 'Make a gap after it', look: 'Change its look', carry: 'Take to the Library' };

/**
 * The room the buttons take, unseen: the same buttons beside a name as wide as a name can be. The words are drawn by
 * the style sheet, so there is nothing here to press, read out or find twice.
 */
const RoomForButtons = () => (
  <div className="arrange__row arrange__room" aria-hidden="true">
    <span className="arrange__name" />
    {Object.values(WORDS).map((words) => (
      <span key={words} className="button button--secondary" data-words={words} />
    ))}
  </div>
);

interface Props {
  /** The chosen book's name as written on it, or null when none is chosen. */
  chosen: string | null;
  onStep: (d: 1 | -1, held: boolean) => Promise<unknown>;
  onBox: () => void;
  /** Opens a gap a finger wide after the chosen book (package P7a, spec W6). */
  onGap: () => void;
  /** The chosen book's panel: whether it is open, and the way to open it (spec K1). None for a figure or a Pop. */
  look?: { open: boolean; onLook: () => void };
  /** Takes it through the door to the other room, by way of the unpacking box (spec CR5). */
  carry: { to: 'Crypt' | 'Library'; onCarry: () => void };
  /** Choosing several to move together (spec MT1 and MT2): the way to start or end it, and while it is on, what can be done with all of them. */
  several?: { toggle: () => void; bar: ReactNode };
  /** The room these buttons are for. */
  room: 'Library' | 'Crypt';
}

const SelectSeveral = ({ toggle, bar }: NonNullable<Props['several']>) => (
  <button type="button" className="button button--secondary" aria-pressed={!!bar} data-several="" onClick={toggle}>
    {WORDS.several}
  </button>
);

const ChangeLook = ({ open, onLook }: NonNullable<Props['look']>) => (
  <button type="button" className="button button--secondary" aria-expanded={open} data-look="" onClick={onLook}>
    {WORDS.look}
  </button>
);

export function ArrangeBar({ chosen, onStep, onBox, onGap, look, carry, several, room }: Props) {
  const left = useHeldStep((held) => onStep(-1, held));
  const right = useHeldStep((held) => onStep(1, held));
  return (
    <div className="arrange" role="group" aria-label={`Arrange the ${room}`}>
      <div className="arrange__row">
        {several && <SelectSeveral {...several} />}
        {several?.bar ? (
          several.bar
        ) : chosen ? (
          <>
            <span className="arrange__name">{chosen}:</span>
            <button type="button" className="button button--secondary arrange__move" {...left}>
              {WORDS.left}
            </button>
            <button type="button" className="button button--secondary arrange__move" {...right}>
              {WORDS.right}
            </button>
            <button type="button" className="button button--secondary" onClick={onBox}>
              {WORDS.box}
            </button>
            <button type="button" className="button button--secondary" onClick={onGap}>
              {WORDS.gap}
            </button>
            <button type="button" className="button button--secondary" onClick={carry.onCarry}>
              {`Take to the ${carry.to}`}
            </button>
            {look && <ChangeLook {...look} />}
          </>
        ) : (
          <span className="muted">{`Choose ${room === 'Crypt' ? 'a figure or a Pop' : 'a book'} to move it: press it, or Tab to it.`}</span>
        )}
      </div>
      <RoomForButtons />
    </div>
  );
}

interface HistoryProps {
  /** How many wait in the unpacking box, whether it is open, and the way to open or close it (spec U2). */
  unpack: { waiting: number; open: boolean; toggle: () => void };
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  /** Whether the Carpentry panel is open, and the way to open or close it (spec W1). */
  carpentry: boolean;
  onCarpentry: () => void;
  /** The same for the Decorate panel (package P13b, spec DE9). */
  decorate: boolean;
  onDecorate: () => void;
}

/**
 * Unpack, Carpentry, Decorate, Undo and Redo: always there, on the line above the chosen book's buttons, so choosing a book never moves
 * the room (a press that moved the room under the pointer would lose its click).
 */
export function HistoryBar({ unpack, canUndo, canRedo, onUndo, onRedo, carpentry, onCarpentry, decorate, onDecorate }: HistoryProps) {
  return (
    <span className="arrange__history">
      <button type="button" className="button button--secondary" aria-expanded={unpack.open} data-unpack="" onClick={unpack.toggle}>
        {`Unpack ${unpack.waiting}`}
      </button>
      <button type="button" className="button button--secondary" aria-expanded={carpentry} data-carpentry="" onClick={onCarpentry}>
        Carpentry
      </button>
      <button type="button" className="button button--secondary" aria-expanded={decorate} data-decorate="" onClick={onDecorate}>
        Decorate
      </button>
      <button type="button" className="button button--secondary" disabled={!canUndo} onClick={onUndo}>
        Undo
      </button>
      <button type="button" className="button button--secondary" disabled={!canRedo} onClick={onRedo}>
        Redo
      </button>
    </span>
  );
}
