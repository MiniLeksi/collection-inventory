// The owner's own pictures (package P13b part 4, spec DP1 to DP5) as actions for the state layer: each adds to Your
// pictures and hangs in one step, so one Undo takes both back.
import { done, onHanging } from './decorActs';
import { hangUp, ownPicture } from './decorating';
import type { Act, Done } from './editing';
import { listed, ownShape, type OwnPicture, type PictureUse } from './ownPictures';

/** A picture as it was read from the file: its photo's hash and its shape. */
export interface Added {
  picture: string;
  ratio: number;
  use: PictureUse;
  added: number;
}

const listing = (out: Done, p: Added): Done => (out.changed ? { ...out, also: (parts) => listed(parts, p) } : out);

/** Hangs one of Your pictures near `middle`; a new one is added to the list too. */
export const hangOwn = ({ middle, ...p }: Added & { middle: number }): Act => (home, newName) => {
  const id = newName('hang-');
  const kind = p.use === 'sticker' ? 'mine' : 'pic';
  const out = hangUp(home.here, { id, kind, middle, own: { picture: p.picture, ...ownShape(kind, p.ratio) } });
  return listing(done(home, out, id), p);
};

/** Puts a picture on the chosen poster, frame or sticker (spec DP2). */
export const pictureOn = ({ id, ...p }: Omit<Added, 'use'> & { id: string; use: PictureUse }): Act => (home, name, parts) =>
  listing(onHanging(id, (at) => ownPicture(at.here, { id, picture: p.picture, ratio: p.ratio }))(home, name, parts), p);

/** Takes a picture off the list; what already hangs stays (spec DP5). */
export const forgetPicture = ({ id }: Pick<OwnPicture, 'id'>): Act => (home, _name, parts) => ({
  home,
  say: 'It is off your list. Undo brings it back.',
  changed: parts.some((p) => p.id === id),
  also: (all) => all.filter((p) => p.id !== id),
});
