// Your own pictures in Decorate, used the way the owner does (spec DP1 to DP6, package P13b part 4). Reading a file
// into a small picture needs a real browser (e2e); here the reader is a stand-in that gives a shape.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { PhotoError } from '../../data/photos';
import { saveRooms } from '../../data/roomRepo';
import { DbContext } from '../../ui/DbContext';
import type { RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';
import { readPicture } from './readPicture';

vi.mock('./readPicture', () => ({ readPicture: vi.fn() }));

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  localStorage.clear();
  URL.createObjectURL = () => 'blob:picture';
  URL.revokeObjectURL = () => {};
  let n = 0;
  vi.mocked(readPicture).mockImplementation(async (_file, use) => ({ type: 'image/webp', data: new TextEncoder().encode(`picture ${++n} ${use}`).buffer as ArrayBuffer, ratio: use === 'sticker' ? 2 : 1.5 }));
});
afterEach(async () => {
  await db.delete();
  vi.restoreAllMocks();
});

const show = () =>
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={[]} onOpen={() => {}} onClose={() => {}} />
    </DbContext.Provider>,
  );
const panel = () => within(screen.getByRole('complementary', { name: 'Decorate' }));
const onWall = () => [...document.querySelectorAll<HTMLElement>('.hanging')];
const said = () => within(document.querySelector<HTMLElement>('.library')!).getByRole('status').textContent;
const file = (name = 'cat.png') => new File(['x'], name, { type: 'image/png' });
const input = (label: string) => screen.getByLabelText(label) as HTMLInputElement;

async function open() {
  const user = userEvent.setup();
  show();
  await user.click(await screen.findByRole('button', { name: 'Decorate' }));
  return user;
}

describe('your own pictures', () => {
  it('DP1: a picture becomes a sticker in its own shape, drawn from the picture, and is listed', async () => {
    const user = await open();
    await user.upload(input('Picture for a sticker'), file());
    await waitFor(() => expect(onWall()).toHaveLength(1));
    const sticker = onWall()[0]!;
    expect(sticker).toHaveAttribute('aria-label', expect.stringMatching(/^Your sticker\. /));
    expect(parseFloat(sticker.style.width) / parseFloat(sticker.style.height)).toBeCloseTo(2, 1);
    await waitFor(() => expect(sticker.querySelector('img')).toHaveAttribute('src', 'blob:picture'));
    expect(readPicture).toHaveBeenCalledWith(expect.any(File), 'sticker');
    expect(panel().getByRole('button', { name: 'Hang your sticker 1' })).toBeInTheDocument();
  });

  it('DP1: a picture can also be hung as a poster, framed', async () => {
    const user = await open();
    await user.upload(input('Picture for the wall'), file());
    await waitFor(() => expect(onWall()).toHaveLength(1));
    expect(onWall()[0]).toHaveAttribute('aria-label', expect.stringMatching(/^Picture\. /));
    await waitFor(() => expect(onWall()[0]!.querySelector('img')).toHaveClass('hanging__photo--framed'));
  });

  it('DP2: a chosen poster takes the picture in place of its drawing; a chosen web offers none', async () => {
    const user = await open();
    await user.click(within(panel().getByRole('group', { name: 'Hang up' })).getByRole('button', { name: 'Raven poster' }));
    await user.upload(await screen.findByLabelText('Picture for the one chosen') as HTMLInputElement, file());
    await waitFor(() => expect(onWall()[0]).toHaveAttribute('aria-label', expect.stringMatching(/^Picture\. /)));
    expect(onWall()).toHaveLength(1);
    expect(readPicture).toHaveBeenCalledWith(expect.any(File), 'poster');
    await user.click(within(panel().getByRole('group', { name: 'Hang up' })).getByRole('button', { name: 'Spider web' }));
    await waitFor(() => expect(onWall()).toHaveLength(2));
    // The web is on the wall a moment before the panel shows it (B-043): wait for its panel, then look.
    expect(await panel().findByRole('heading', { name: 'Spider web' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Picture for the one chosen')).not.toBeInTheDocument();
  });

  it('DP3: a listed picture hangs again, and is still listed once', async () => {
    const user = await open();
    await user.upload(input('Picture for the wall'), file());
    await waitFor(() => expect(onWall()).toHaveLength(1));
    await user.click(await panel().findByRole('button', { name: 'Hang your poster 1' }));
    await waitFor(() => expect(onWall()).toHaveLength(2));
    expect(panel().getAllByRole('button', { name: /^Hang your poster/ })).toHaveLength(1);
  });

  it('DP4: put away, it is gone from the wall, stays on the list, and the room says so', async () => {
    const user = await open();
    await user.upload(input('Picture for the wall'), file());
    await waitFor(() => expect(onWall()).toHaveLength(1));
    await user.click(await panel().findByRole('button', { name: 'Put it away' }));
    await waitFor(() => expect(onWall()).toHaveLength(0));
    expect(said()).toBe('It is put away. It stays under Your pictures.');
    expect(panel().getByRole('button', { name: 'Hang your poster 1' })).toBeInTheDocument();
  });

  it('DP5: Forget asks first; keeping it changes nothing, forgetting takes it off the list, and Undo brings it back', async () => {
    const user = await open();
    await user.upload(input('Picture for the wall'), file());
    await waitFor(() => expect(onWall()).toHaveLength(1));
    await user.click(await panel().findByRole('button', { name: 'Forget your poster 1' }));
    await user.click(await screen.findByRole('button', { name: 'Keep it' }));
    expect(panel().getByRole('button', { name: 'Hang your poster 1' })).toBeInTheDocument();
    await user.click(panel().getByRole('button', { name: 'Forget your poster 1' }));
    await user.click(await screen.findByRole('button', { name: 'Take it off' }));
    await waitFor(() => expect(panel().queryByRole('button', { name: 'Hang your poster 1' })).not.toBeInTheDocument());
    expect(onWall()).toHaveLength(1); // what hangs stays
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(panel().getByRole('button', { name: 'Hang your poster 1' })).toBeInTheDocument());
  });

  it('DP6: a file that cannot be read says so and changes nothing', async () => {
    vi.mocked(readPicture).mockRejectedValueOnce(new PhotoError("This picture can't be read here. Try a JPG or PNG picture."));
    const user = await open();
    await user.upload(input('Picture for the wall'), file('notes.pdf'));
    expect(await panel().findByRole('alert')).toHaveTextContent("This picture can't be read here");
    expect(onWall()).toHaveLength(0);
    expect(panel().queryByRole('list')).not.toBeInTheDocument();
  });

  it('DP6: until a picture has arrived on this device, the drawing shows instead', async () => {
    const parts: RoomPart[] = [
      { id: 'hang-a', kind: 'hanging', room: 'lib', shape: 'pic', at: { x: 300, y: 200 }, size: 1, picture: 'f'.repeat(64), w: 130, h: 90 },
      { id: 'own-f-poster', kind: 'picture', picture: 'f'.repeat(64), ratio: 1.4, use: 'poster', added: 1 },
    ];
    await saveRooms(db, [], parts);
    show();
    await waitFor(() => expect(onWall()).toHaveLength(1));
    expect(onWall()[0]!.querySelector('svg')).toBeInTheDocument();
    expect(onWall()[0]!.querySelector('img')).not.toBeInTheDocument();
  });
});
