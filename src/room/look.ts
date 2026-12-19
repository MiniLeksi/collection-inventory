// A bookcase's look: wood, glass, stone or a coffin (package P4b, carried over from the prototype's `lookGo`). Only a
// coffin changes what fits: it is narrow at the top and the foot, so its rows lose their cuts and everything on them
// has to fit inside first. The other looks change only how it is drawn.
import { DEFAULT_ROWS, type Bookcase } from './bookcase';
import { bookcaseIn, kept, refused, sound, tell, withBookcase, type Built, type Furnished } from './carpentry';

export type BookcaseLook = NonNullable<Bookcase['shape']>;

/** Why a coffin cannot be made, in the prototype's words. */
const noCoffin = (why: string) => `${why === 'foot' ? 'A divider' : tell(why).replace(' is in the way.', '')} would stick out. A coffin is narrow at the top and the foot.`;

/** The bookcase in another look; to a coffin only when everything on it still fits. */
export function changeLook(room: Furnished, { id, look }: { id: string; look: BookcaseLook }): Built {
  const { shape: was, ...rest } = bookcaseIn(room.wall, id);
  if ((was ?? 'wood') === look) return refused(room, '');
  const rows = look === 'coffin' ? (rest.rows ?? DEFAULT_ROWS).map(({ left: _l, right: _r, side: _s, ...w }) => w) : undefined;
  const c: Bookcase = { ...rest, ...(look === 'wood' ? {} : { shape: look }), ...(rows ? { rows } : {}) };
  const o = sound(room, { ...room, wall: withBookcase(room.wall, c) }, id);
  if ('why' in o) return refused(room, look === 'coffin' ? noCoffin(o.why) : tell(o.why));
  return kept(o.o, `It is ${look === 'coffin' ? 'a coffin' : look} now.`);
}
