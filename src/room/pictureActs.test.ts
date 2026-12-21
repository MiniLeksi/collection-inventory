// Your own pictures through the state layer and the real database (spec DP1 to DP5, package P13b part 4): added to
// the list and hung in one step, kept when taken down, forgotten only on request, each undone the way it was done.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CollectionDb } from '../data/db';
import { roomStore, saveRooms } from '../data/roomRepo';
import { takeDown } from './decorActs';
import { libraryHome, libraryOf } from './library';
import type { RoomPart } from './parts';
import { forgetPicture, hangOwn, pictureOn } from './pictureActs';
import { RoomSession } from './session';
import { ownPictureId } from './ownPictures';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`pictures-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak' };
const hash = 'c'.repeat(64);
const other = 'd'.repeat(64);

async function opened() {
  await saveRooms(db, [], [oak]);
  const session = new RoomSession(roomStore(db), (parts) => libraryHome([], parts));
  await session.open();
  const view = () => {
    const v = session.current;
    if (v.kind !== 'open') throw new Error('not open');
    return libraryOf([], v.parts);
  };
  return { session, view };
}

const poster = { picture: hash, ratio: 1.5, use: 'poster' as const, added: 1 };
const sticker = { picture: other, ratio: 2, use: 'sticker' as const, added: 2 };

describe('hangOwn', () => {
  it('hangs the picture in its own shape and lists it, in one step', async () => {
    const { session, view } = await opened();
    const said = await session.act(hangOwn({ ...poster, middle: 400 }));
    expect(said).toMatchObject({ changed: true, made: expect.stringMatching(/^hang-/) });
    expect(view().pictures).toEqual([{ id: ownPictureId(hash, 'poster'), ...poster }]);
    const [shown] = view().hangings;
    expect(shown!.h).toMatchObject({ kind: 'pic', picture: hash });
    expect(shown!.w / shown!.height).toBeCloseTo(1.5, 1);
  });

  it('one Undo takes the picture off the wall and off the list; Redo puts both back', async () => {
    const { session, view } = await opened();
    await session.act(hangOwn({ ...sticker, middle: 400 }));
    expect(view().hangings).toHaveLength(1);
    await session.undo();
    expect([view().hangings.length, view().pictures.length]).toEqual([0, 0]);
    await session.redo();
    expect([view().hangings.length, view().pictures.length]).toEqual([1, 1]);
  });

  it('the same picture hung twice is listed once and hangs twice', async () => {
    const { session, view } = await opened();
    await session.act(hangOwn({ ...poster, middle: 400 }));
    await session.act(hangOwn({ ...poster, middle: 400 }));
    expect(view().hangings).toHaveLength(2);
    expect(view().pictures).toHaveLength(1);
  });

  it('is saved: another session sees the list and what hangs', async () => {
    const { session } = await opened();
    await session.act(hangOwn({ ...poster, middle: 400 }));
    const again = new RoomSession(roomStore(db), (parts) => libraryHome([], parts));
    await again.open();
    const v = again.current;
    expect(v.kind === 'open' && libraryOf([], v.parts).pictures).toHaveLength(1);
  });
});

describe('pictureOn', () => {
  it('puts the picture on the chosen poster, which becomes a picture frame in the picture’s shape', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hang({ kind: 'nosferatu', middle: 400 }))).made!;
    await session.act(pictureOn({ id: made, ...poster }));
    expect(view().hangings[0]!.h).toMatchObject({ kind: 'pic', picture: hash });
    expect(view().pictures.map((p) => p.picture)).toEqual([hash]);
  });

  it('a built-in sticker becomes a sticker of your own', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hang({ kind: 'sbat', middle: 400 }))).made!;
    await session.act(pictureOn({ id: made, ...sticker }));
    expect(view().hangings[0]!.h).toMatchObject({ kind: 'mine', picture: other });
  });

  it('a web takes no picture, and nothing is listed', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hang({ kind: 'web', middle: 400 }))).made!;
    expect(await session.act(pictureOn({ id: made, ...poster }))).toMatchObject({ changed: false, say: 'A web takes no picture.' });
    expect(view().pictures).toEqual([]);
  });

  it('one that was taken down meanwhile (another device) changes nothing', async () => {
    const { session, view } = await opened();
    expect(await session.act(pictureOn({ id: 'hang-gone', ...poster }))).toMatchObject({ changed: false });
    expect(view().pictures).toEqual([]);
  });

  it('Undo brings back the drawing and takes the picture off the list', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hang({ kind: 'raven', middle: 400 }))).made!;
    await session.act(pictureOn({ id: made, ...poster }));
    await session.undo();
    expect(view().hangings[0]!.h).toMatchObject({ kind: 'raven' });
    expect(view().hangings[0]!.h.picture).toBeUndefined();
    expect(view().pictures).toEqual([]);
  });
});

describe('taking down and forgetting', () => {
  it('taken down, a picture of your own is gone from the wall and still listed, and the room says so', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hangOwn({ ...poster, middle: 400 }))).made!;
    expect(await session.act(takeDown({ id: made }))).toMatchObject({ changed: true, say: 'It is put away. It stays under Your pictures.' });
    expect(view().hangings).toEqual([]);
    expect(view().pictures).toHaveLength(1);
  });

  it('a built-in one just says it is put away', async () => {
    const { session } = await opened();
    const made = (await session.act(hang({ kind: 'moons', middle: 400 }))).made!;
    expect(await session.act(takeDown({ id: made }))).toMatchObject({ say: 'It is put away. Decorate brings another one.' });
  });

  it('after Forget it, taking down what hangs does not promise the list', async () => {
    const { session, view } = await opened();
    const made = (await session.act(hangOwn({ ...poster, middle: 400 }))).made!;
    await session.act(forgetPicture({ id: ownPictureId(hash, 'poster') }));
    expect(view().hangings).toHaveLength(1);
    expect(view().pictures).toEqual([]);
    expect(await session.act(takeDown({ id: made }))).toMatchObject({ say: 'It is put away. Decorate brings another one.' });
  });

  it('Forget it is undone, and forgetting what is not listed changes nothing', async () => {
    const { session, view } = await opened();
    await session.act(hangOwn({ ...poster, middle: 400 }));
    await session.act(forgetPicture({ id: ownPictureId(hash, 'poster') }));
    await session.undo();
    expect(view().pictures).toHaveLength(1);
    expect(await session.act(forgetPicture({ id: 'own-nothing' }))).toMatchObject({ changed: false });
  });
});

import { hang } from './decorActs';
