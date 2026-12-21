// The owner's decorating on screen (package P13b, spec DE9 and DD1): what hangs and what stands, as actions for the
// state layer (room/session.ts), so each is worked out on what is stored, saved, and undone like any step.
import { settleIn } from './actions';
import { layoutFor, type Built } from './carpentry';
import { DECORATIONS, decorationThing, type DecorationKind } from './decorations';
import { dropHanging, hangUp, putAway, resizeHanging, stepHanging, tiltSticker, turnWeb, type Hand } from './decorating';
import type { Act, Done } from './editing';
import type { HangKind } from './hangings';
import { ownPicturesFrom } from './ownPictures';
import { actedHere, type Home } from './home';

export const done = (home: Home, out: Built, made?: string): Done => ({ home: { ...home, here: out.room }, say: out.say, changed: out.changed, ...(made && out.changed ? { made } : {}) });

/** A new one near `middle`, the middle of what the owner sees; `made` is its id, so it is chosen at once. */
export const hang = ({ kind, middle }: { kind: HangKind; middle: number }): Act => (home, newName) => {
  const id = newName('hang-');
  return done(home, hangUp(home.here, { id, kind, middle }), id);
};

/** The hanging may have gone since the panel was drawn (another device): then nothing happens. */
export const onHanging = (id: string, move: (home: Home) => Built): Act => (home) =>
  home.here.hangings.some((h) => h.id === id) ? done(home, move(home)) : { home, say: 'It is not on the wall any more.', changed: false };

export const drag = ({ id, ...hand }: { id: string } & Hand): Act => onHanging(id, (home) => dropHanging(home.here, { id, ...hand }));
export const nudgeHanging = (move: { id: string; dx: number; dy: number }): Act => onHanging(move.id, (home) => stepHanging(home.here, move));
export const sizeHanging = (change: { id: string; percent: number }): Act => onHanging(change.id, (home) => resizeHanging(home.here, change));
export const turnHanging = ({ id }: { id: string }): Act => onHanging(id, (home) => turnWeb(home.here, { id }));
export const tiltHanging = (change: { id: string; angle: number }): Act => onHanging(change.id, (home) => tiltSticker(home.here, change));
export const takeDown = ({ id }: { id: string }): Act => (home, name, parts) => {
  const out = onHanging(id, (at) => putAway(at.here, { id }))(home, name, parts);
  const picture = home.here.hangings.find((h) => h.id === id)?.picture;
  const kept = !!picture && ownPicturesFrom(parts).some((p) => p.picture === picture);
  return out.changed && kept ? { ...out, say: 'It is put away. It stays under Your pictures.' } : out;
};

/** A new decoration on the free spot nearest to `middle`, lower boards first; it is saved as its part and its place. */
export const addDecoration = ({ kind, middle }: { kind: DecorationKind; middle: number }): Act => (home, newName) => {
  const id = newName('deco-');
  const known = home.here.thing;
  const room = { ...home.here, thing: (k: string) => (k === id ? decorationThing(id, kind) : known(k)) };
  const out = settleIn(layoutFor(room), room.state, { id, middle, say: `${DECORATIONS[kind].name} is on: ` });
  if (!out.changed) return { home, say: out.say, changed: false };
  return { home: actedHere({ ...home, here: room }, out.state), say: out.say, changed: true, made: id, also: (parts) => [...parts, { id, kind: 'decoration', shape: kind }] };
};

/** A flame lit or blown out. */
export const setFlame = ({ id, lit }: { id: string; lit: boolean }): Act => (home) => ({
  home,
  say: lit ? 'Lit.' : 'Blown out.',
  changed: !!home.here.state.spots[id],
  also: (parts) => parts.map((p) => (p.id === id && p.kind === 'decoration' ? { ...p, lit } : p)),
});
