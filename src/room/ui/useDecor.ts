// The Decorate panel's state and its moves (package P13b): whether it is open, which hanging is chosen, and each move
// run through the same session as everything else, so it is saved and undone like any step.
import { useState, type RefObject } from 'react';
import { addDecoration, hang, drag as dragAct, nudgeHanging, sizeHanging, takeDown, tiltHanging, turnHanging, setFlame } from '../decorActs';
import { stepAlong, intoBox } from '../moving';
import { forgetPicture, hangOwn, pictureOn } from '../pictureActs';
import type { Question } from './RoomQuestion';
import type { Act, Said } from '../editing';
import type { RoomSession } from '../session';
import type { RoomName } from '../wall';
import { useHaunting } from './useHaunting';
import type { DecorMoves } from './DecorPanel';
import type { HangingMoves } from './Hangings';
import { middleOfView, pixelsPerUnit } from './RoomStage';

interface Kit {
  run: (act: Act) => Promise<Said>;
  choose: (id: string | null) => void;
  chosen: string | null;
  putAway: (id: string) => void;
  close: () => void;
  ask: (question: Question) => Promise<boolean>;
  /** The middle of what the owner sees, where a new one is hung. */
  middle: () => number;
}

/** What the wall and the panel can ask for. */
function movesFor({ run, choose, chosen, putAway, close, ask, middle }: Kit): { onWall: HangingMoves; panel: DecorMoves } {
  const onStep = (move: { id: string; dx: number; dy: number }) => run(nudgeHanging(move));
  return {
    onWall: {
      chosen,
      onChoose: choose,
      onDrag: (move) => {
        choose(move.id);
        run(dragAct(move));
      },
      onStep,
      onPutAway: putAway,
    },
    panel: {
      onAdd: (kind) => run(addDecoration({ kind, middle: middle() })),
      onSlide: ({ id, d }) => run(stepAlong({ id, d, held: false })),
      onFlame: (flame) => run(setFlame(flame)),
      onRemove: (id) => {
        run(intoBox(id));
        choose(null);
      },
      onMove: (to) => run(to()),
      onHang: (kind) => run(hang({ kind, middle: middle() })),
      onOwn: ({ id, ...p }) => run(id ? pictureOn({ id, ...p, added: Date.now() }) : hangOwn({ ...p, added: Date.now(), middle: middle() })),
      onHangOwn: ({ id: _, ...p }) => run(hangOwn({ ...p, middle: middle() })),
      onForget: (id) => void ask({ text: 'Take this picture off your list? What hangs on the wall stays. Undo brings it back.', yes: 'Take it off', no: 'Keep it' }).then((yes) => void (yes && run(forgetPicture({ id })))),
      onStep,
      onSize: (change) => run(sizeHanging(change)),
      onTurn: (id) => run(turnHanging({ id })),
      onTilt: (change) => run(tiltHanging(change)),
      onPutAway: putAway,
      onClose: close,
    },
  };
}

interface Deps {
  session: RoomSession;
  shutOthers: () => void;
  room: RoomName;
  /** How far the window (or tomb) was moved along the wall. */
  bay: number;
  dragging: () => boolean;
  ask: (question: Question) => Promise<boolean>;
}

/** The window's (or tomb's) own place on the wall, where someone looks out. */
const LOOK: Record<RoomName, number> = { lib: 950, crypt: 1020 };

export function useDecor(root: RefObject<HTMLDivElement | null>, { session, shutOthers, room, bay, dragging, ask }: Deps) {
  const haunting = useHaunting({ root, room, look: LOOK[room] + bay, dragging });
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<string | null>(null);
  const stage = () => root.current?.querySelector<HTMLElement>('.room');
  const run = async (act: Act) => {
    const said = await session.act(act);
    if (said.made) setChosen(said.made);
    return said;
  };
  const choose = (id: string | null) => {
    if (!open) shutOthers();
    setOpen(true);
    setChosen(id);
  };
  const close = () => {
    setOpen(false);
    setChosen(null);
    root.current?.querySelector<HTMLElement>('[data-decorate]')?.focus();
  };
  const putAway = (id: string) => {
    run(takeDown({ id }));
    setChosen(null);
  };
  const { onWall, panel } = movesFor({ run, choose, chosen, putAway, close, ask, middle: () => middleOfView(stage()) });
  const toggle = () => (open ? close() : (shutOthers(), setOpen(true)));
  const shut = () => {
    setOpen(false);
    setChosen(null);
  };
  return { open, chosen, toggle, shut, onWall, panel, haunting, scale: () => pixelsPerUnit(stage()) };
}
