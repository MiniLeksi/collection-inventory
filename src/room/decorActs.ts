// The owner's decorating on screen (package P13b, spec DE9): each move of decorating.ts as an action for the state
// layer (room/session.ts), so it is worked out on what is stored, saved, and undone like any step.
import type { Built } from './carpentry';
import { dropHanging, hangUp, putAway, resizeHanging, stepHanging, tiltSticker, turnWeb, type Hand } from './decorating';
import type { Act, Done } from './editing';
import type { HangKind } from './hangings';
import type { Home } from './home';

const done = (home: Home, out: Built, made?: string): Done => ({ home: { ...home, here: out.room }, say: out.say, changed: out.changed, ...(made && out.changed ? { made } : {}) });

/** A new one near `middle`, the middle of what the owner sees; `made` is its id, so it is chosen at once. */
export const hang = ({ kind, middle }: { kind: HangKind; middle: number }): Act => (home, newName) => {
  const id = newName('hang-');
  return done(home, hangUp(home.here, { id, kind, middle }), id);
};

/** The hanging may have gone since the panel was drawn (another device): then nothing happens. */
const onHanging = (id: string, move: (home: Home) => Built): Act => (home) =>
  home.here.hangings.some((h) => h.id === id) ? done(home, move(home)) : { home, say: 'It is not on the wall any more.', changed: false };

export const drag = ({ id, ...hand }: { id: string } & Hand): Act => onHanging(id, (home) => dropHanging(home.here, { id, ...hand }));
export const nudgeHanging = (move: { id: string; dx: number; dy: number }): Act => onHanging(move.id, (home) => stepHanging(home.here, move));
export const sizeHanging = (change: { id: string; percent: number }): Act => onHanging(change.id, (home) => resizeHanging(home.here, change));
export const turnHanging = ({ id }: { id: string }): Act => onHanging(id, (home) => turnWeb(home.here, { id }));
export const tiltHanging = (change: { id: string; angle: number }): Act => onHanging(change.id, (home) => tiltSticker(home.here, change));
export const takeDown = ({ id }: { id: string }): Act => onHanging(id, (home) => putAway(home.here, { id }));
