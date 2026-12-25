// The buttons above the room (spec AB1 to AB5): always the same seven, in three groups. What is about the chosen book
// is in the list under "This book" (ThisMenu.tsx; package P6 stage 2, spec M14, W6, K1 and CR5): Move left and Move
// right for a mouse or a finger, as the arrows do (held down they keep going, as the prototype's `press`: after 340 ms,
// a step every 60 ms), Change its look, a gap, the unpacking box and the door.
import { useEffect, useRef, type PointerEvent, type ReactNode } from 'react';
import type { ItemType } from '../../domain/item';
import { ThisMenu } from './ThisMenu';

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

/** What the button calls the chosen thing (spec AB2). */
export const CALLED: Record<ItemType, string> = { Manga: 'book', Book: 'book', CD: 'CD', Figure: 'figure', 'Funko Pop': 'Pop' };

interface Props {
  /** The chosen book's name as written on it, or null when none is chosen. */
  chosen: string | null;
  /** What it is called: "book" for This book. */
  what: string;
  onStep: (d: 1 | -1, held: boolean) => Promise<unknown>;
  onBox: () => void;
  /** Opens a gap a finger wide after the chosen book (package P7a, spec W6). */
  onGap: () => void;
  /** Opens the chosen book's panel (spec K1). None for a figure or a Pop. */
  onLook?: () => void;
  /** Takes it through the door to the other room, by way of the unpacking box (spec CR5). */
  carry: { to: 'Crypt' | 'Library'; onCarry: () => void };
  /** Choosing several to move together (spec MT1 and MT2): the way to start or end it, and while it is on, how many and what can be done with all of them. */
  several?: { toggle: () => void; on: boolean; count: number; list: ReactNode };
  /** The room these buttons are for. */
  room: 'Library' | 'Crypt';
}

const Item = ({ onClick, children }: { onClick: () => void; children: ReactNode }) => (
  <button type="button" className="button this__item" onClick={onClick}>
    {children}
  </button>
);

function ForOne({ onStep, onBox, onGap, onLook, carry }: Props) {
  const left = useHeldStep((held) => onStep(-1, held));
  const right = useHeldStep((held) => onStep(1, held));
  return (
    <>
      {onLook && <Item onClick={onLook}>Change its look</Item>}
      <div className="this__pair">
        <button type="button" className="button this__item arrange__move" data-stay="" {...left}>
          Move left
        </button>
        <button type="button" className="button this__item arrange__move" data-stay="" {...right}>
          Move right
        </button>
      </div>
      <Item onClick={onGap}>Make a gap after it</Item>
      <Item onClick={onBox}>In the unpacking box</Item>
      <Item onClick={carry.onCarry}>{`Take to the ${carry.to}`}</Item>
    </>
  );
}

/** This book, with its list, and Select several. */
export function ArrangeBar(props: Props) {
  const { chosen, what, several, room } = props;
  const count = several?.on ? several.count : null;
  return (
    <div className="arrange tools__group" role="group" aria-label={`Arrange the ${room}`}>
      {count === null ? (
        <ThisMenu words={`This ${what}`} name={chosen}>
          {chosen ? <ForOne {...props} /> : <p className="this__hint">{`Choose ${room === 'Crypt' ? 'a figure or a Pop' : 'a book'} first: press it, or Tab to it.`}</p>}
        </ThisMenu>
      ) : (
        <ThisMenu words={`${count} chosen`} name={count ? `${count} chosen` : null}>
          {several?.list}
        </ThisMenu>
      )}
      {several && (
        <button type="button" className="button button--secondary" aria-pressed={several.on} data-several="" onClick={several.toggle}>
          Select several
        </button>
      )}
    </div>
  );
}

interface UndoProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

const Arrow = () => (
  <svg className="tools__arrow" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 5 4 10l5 5M4 10h10a5.5 5.5 0 0 1 0 11h-3" />
  </svg>
);

/** Undo and Redo as two arrows, in every room (spec AB1). */
export const UndoRedo = ({ canUndo, canRedo, onUndo, onRedo }: UndoProps) => (
  <span className="tools__group">
    <button type="button" className="button button--secondary tools__undo" aria-label="Undo" title="Undo (Ctrl Z)" disabled={!canUndo} onClick={onUndo}>
      <Arrow />
    </button>
    <button type="button" className="button button--secondary tools__undo tools__undo--redo" aria-label="Redo" title="Redo (Ctrl Y)" disabled={!canRedo} onClick={onRedo}>
      <Arrow />
    </button>
  </span>
);

interface PanelsProps {
  /** How many wait in the unpacking box, whether it is open, and the way to open or close it (spec U2). */
  unpack: { waiting: number; open: boolean; toggle: () => void };
  /** Whether the Carpentry panel is open, and the way to open or close it (spec W1). */
  carpentry: boolean;
  onCarpentry: () => void;
  /** The same for the Decorate panel (package P13b, spec DE9). */
  decorate: boolean;
  onDecorate: () => void;
}

/** Unpack, Carpentry and Decorate: each opens or closes its panel beside the room. */
export const PanelButtons = ({ unpack, carpentry, onCarpentry, decorate, onDecorate }: PanelsProps) => (
  <span className="tools__group">
    <button type="button" className="button button--secondary" aria-expanded={unpack.open} data-unpack="" onClick={unpack.toggle}>
      {`Unpack ${unpack.waiting}`}
    </button>
    <button type="button" className="button button--secondary" aria-expanded={carpentry} data-carpentry="" onClick={onCarpentry}>
      Carpentry
    </button>
    <button type="button" className="button button--secondary" aria-expanded={decorate} data-decorate="" onClick={onDecorate}>
      Decorate
    </button>
  </span>
);
