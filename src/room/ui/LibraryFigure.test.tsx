// The look panel of a figure and of a Pop, used the way the owner does, with the real database (spec FP1 to FP10): from
// the list or with L, one size, in or out of the box with the right photo, another shelf, several at once, one Undo.
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import { saveRooms } from '../../data/roomRepo';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { lookId, placeId, type RoomPart } from '../parts';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
/** Which picture each address shows: jsdom has no pictures, so the tests look at which photo was asked for. */
const shows = new Map<string, string>();
beforeEach(async () => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => {
    const url = `blob:${shows.size}`;
    shows.set(url, String((blob as Blob).type));
    return url;
  });
  vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  // The type stands in for the name of the picture, so that an address can be told from another.
  for (const hash of ['image/box', 'image/loose', 'image/fig']) await db.photos.put({ hash, type: hash, data: new ArrayBuffer(4) });
});
afterEach(async () => {
  vi.restoreAllMocks();
  await db.delete();
});

const item = (id: string, name: string, patch: Partial<Item> = {}): Item => ({ id, type: 'Figure', names: [name], status: 'Owned', createdAt: '', updatedAt: '', ...patch });
const guts = item('f1', 'Guts', { photos: ['image/fig'] });
const casca = item('f2', 'Casca');
const ryuk = item('p1', 'Ryuk', { type: 'Funko Pop', photos: ['image/box', 'image/loose'] });
const misa = item('p2', 'Misa', { type: 'Funko Pop', photos: ['image/box'] });
const light = item('p3', 'Light', { type: 'Funko Pop' });
const at = (id: string, x: number, more: object = {}): RoomPart => ({ id: placeId(id), kind: 'place', at: { room: 'lib', on: 'c1:s1', x, pose: 'stand', ...more } });
const oak: RoomPart = { id: 'c1', kind: 'bookcase', room: 'lib', x: 0, name: 'Oak', width: 720 };

async function show(items: Item[], places: RoomPart[]) {
  await saveRooms(db, [], [oak, ...places]);
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
}
const thing = (name: string) => screen.findByRole('button', { name: new RegExp(`^${name},`) });
const panel = () => document.querySelector<HTMLElement>('.wood')!;
const inPanel = () => within(panel());
const size = () => inPanel().getByRole<HTMLInputElement>('slider', { name: /^Size/ });
const box = async (name: string) => {
  const { left, width, height } = (await thing(name)).style;
  return [left, width, height].map((v) => +parseFloat(v).toFixed(1));
};
const photo = async (name: string) => shows.get((await thing(name)).querySelector('img')?.getAttribute('src') ?? '');
const press = async (name: string, keys = {}) => {
  const b = await thing(name);
  fireEvent.pointerDown(b, keys);
  fireEvent.click(b, keys);
};
const looks = async () => Object.fromEntries((await db.roomParts.toArray()).filter((p) => p.kind === 'look').map(({ id, kind: _, ...p }) => [id, p]));

async function openFor(name: string) {
  const user = userEvent.setup();
  (await thing(name)).focus();
  await user.keyboard('l');
  expect(inPanel().getByRole('heading', { name, level: 2 })).toHaveFocus();
  return user;
}

describe('FP1 and FP2 the panel of a figure', () => {
  it('opens from the list; one size, saved, with one Undo; nothing about spines is in it', async () => {
    await show([guts, casca], [at('f1', 100), at('f2', 300)]);
    const user = userEvent.setup();
    await press('Guts');
    await user.click(screen.getByRole('button', { name: 'This figure' }));
    await user.click(screen.getByRole('button', { name: 'Change its look' }));
    expect(inPanel().getByRole('heading', { name: 'Guts', level: 2 })).toHaveFocus();
    for (const name of [/Thickness/, /colour/i, /Words/, /spine/, /box/]) expect(inPanel().queryByLabelText(name)).toBeNull();
    expect(size()).toHaveAttribute('min', '50');
    expect(size()).toHaveAttribute('max', '200');
    expect(size().closest('label')).toHaveTextContent('100%');
    fireEvent.change(size(), { target: { value: '130' } });
    await waitFor(async () => expect(await box('Guts')).toEqual([await thing('Guts').then((b) => +parseFloat(b.style.left).toFixed(1)), 78, 130]));
    expect(screen.getByRole('status')).toHaveTextContent('Changed.');
    expect(await looks()).toEqual({ [lookId('f1')]: { k: 1.3 } });
    expect(size().closest('label')).toHaveTextContent('130%');
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await box('Guts')).slice(1)).toEqual([60, 100]));
  });

  it('Back to how it came is there once it was changed', async () => {
    await show([guts], [at('f1', 100), { id: lookId('f1'), kind: 'look', k: 1.2 }]);
    const user = await openFor('Guts');
    await user.click(inPanel().getByRole('button', { name: 'Back to how it came' }));
    await waitFor(async () => expect(await looks()).toEqual({}));
    await waitFor(() => expect(inPanel().queryByRole('button', { name: 'Back to how it came' })).toBeNull());
  });

  it('Move it to puts it on another shelf', async () => {
    await show([guts], [at('f1', 100)]);
    const user = await openFor('Guts');
    const shelves = inPanel().getByRole<HTMLSelectElement>('combobox', { name: 'Move it to' });
    const other = [...shelves.options].find((o) => o.value === 'c1:s2')!;
    await user.selectOptions(shelves, other);
    await user.click(inPanel().getByRole('button', { name: 'Move it' }));
    await waitFor(async () => expect((await thing('Guts')).getAttribute('aria-label')).toContain(other.text));
  });

  it('FP3: once its picture was seen, the frame takes the shape of the picture', async () => {
    // A photo of its own: the shape of one that was seen is remembered while the app is open.
    await db.photos.put({ hash: 'image/low', type: 'image/low', data: new ArrayBuffer(4) });
    await show([{ ...guts, photos: ['image/low'] }], [at('f1', 100)]);
    await openFor('Guts');
    const img = await waitFor(async () => {
      const found = (await thing('Guts')).querySelector('img');
      if (!found) throw new Error('not read yet');
      return found;
    });
    Object.defineProperties(img, { naturalWidth: { value: 300 }, naturalHeight: { value: 150 } });
    fireEvent.load(img);
    fireEvent.change(size(), { target: { value: '200' } });
    await waitFor(async () => expect((await box('Guts')).slice(1)).toEqual([120, 60]));
    expect(await looks()).toEqual({ [lookId('f1')]: { k: 2, ratio: 2 } });
  });
});

describe('FP4 a Pop in or out of its box', () => {
  it('shows the photo of the box, then its second photo; the buttons say which; it is saved', async () => {
    await show([ryuk], [at('p1', 100)]);
    await waitFor(async () => expect(await photo('Ryuk')).toBe('image/box'));
    const user = await openFor('Ryuk');
    const group = within(inPanel().getByRole('group', { name: 'In or out of its box' }));
    expect(group.getByRole('button', { name: 'In its box' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(group.getByRole('button', { name: 'Out of its box' }));
    await waitFor(async () => expect(await box('Ryuk')).toEqual([await thing('Ryuk').then((b) => +parseFloat(b.style.left).toFixed(1)), 52, 60]));
    await waitFor(async () => expect(await photo('Ryuk')).toBe('image/loose'));
    expect(screen.getByRole('status')).toHaveTextContent('It is out of its box.');
    expect(within(panel()).getByRole('button', { name: 'Out of its box' })).toHaveAttribute('aria-pressed', 'true');
    expect(inPanel().queryByText(/Give it a second photo/)).toBeNull();
    expect((await db.roomParts.get(placeId('p1')))!.at).toMatchObject({ view: 1 });
    await user.click(within(panel()).getByRole('button', { name: 'In its box' }));
    await waitFor(async () => expect(await photo('Ryuk')).toBe('image/box'));
  });

  it('with one photo it shows that one and the panel says how to add the other; with none it is drawn, boxed or alone', async () => {
    await show([misa, light], [at('p2', 100), at('p3', 300)]);
    expect((await thing('Light')).querySelector('svg.figure__drawing--box')).not.toBeNull();
    const user = await openFor('Misa');
    await user.click(inPanel().getByRole('button', { name: 'Out of its box' }));
    expect(await inPanel().findByText(/Give it a second photo, without the box/)).toBeInTheDocument();
    await waitFor(async () => expect(await photo('Misa')).toBe('image/box'));
    (await thing('Light')).focus();
    expect(await inPanel().findByRole('heading', { name: 'Light', level: 2 })).toBeInTheDocument();
    await user.click(inPanel().getByRole('button', { name: 'Out of its box' }));
    await waitFor(async () => expect((await thing('Light')).querySelector('svg.figure__drawing--pop')).not.toBeNull());
    expect((await thing('Light')).querySelector('svg.figure__drawing--box')).toBeNull();
  });
});

describe('FP7 several figures and Pops', () => {
  it('one size for all and out of the box for the Pops, each one Undo, and they stay chosen', async () => {
    await show([guts, ryuk, light], [at('f1', 0), at('p1', 100), at('p3', 200)]);
    for (const name of ['Guts', 'Ryuk', 'Light']) await press(name, { ctrlKey: true });
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: '3 chosen' }));
    await user.click(screen.getByRole('button', { name: 'Change their look' }));
    expect(inPanel().getByRole('heading', { name: '3 chosen', level: 2 })).toHaveFocus();
    expect(inPanel().getByText('What you change here changes all of them.')).toBeInTheDocument();
    expect(inPanel().queryByLabelText('Move it to')).toBeNull();
    fireEvent.change(size(), { target: { value: '80' } });
    await waitFor(async () => expect(Object.values(await looks())).toEqual([{ k: 0.8 }, { k: 0.8 }, { k: 0.8 }]));
    await user.click(inPanel().getByRole('button', { name: 'Out of their boxes' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Both are out of their boxes.'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(inPanel().getByRole('button', { name: 'In their boxes' })).toHaveAttribute('aria-pressed', 'true'));
    expect(document.querySelectorAll('[data-book][aria-pressed="true"]')).toHaveLength(3);
    await user.click(inPanel().getByRole('button', { name: 'Back to how they came' }));
    await waitFor(async () => expect(await looks()).toEqual({}));
  });

  it('sizes that differ are said', async () => {
    await show([guts, casca], [at('f1', 0), at('f2', 200), { id: lookId('f1'), kind: 'look', k: 1.2 }]);
    for (const name of ['Guts', 'Casca']) await press(name, { ctrlKey: true });
    (await thing('Casca')).focus();
    await userEvent.setup().keyboard('l');
    expect(size().closest('label')).toHaveTextContent('Not all the same');
  });
});

describe('FP8 to FP10 a figure that sits on the edge', () => {
  const choice = (name: string) => inPanel().getByRole('button', { name });
  const hangs = () => inPanel().getByRole<HTMLInputElement>('slider', { name: /^How far it hangs down/ });
  /** Where its picture is: top and height, against the shelf's own height on the page. */
  const drawn = async (name: string) => {
    const { top, height } = (await thing(name)).style;
    return { top: parseFloat(top), height: parseFloat(height), foot: parseFloat(top) + parseFloat(height) };
  };

  it('sits with one press: its picture keeps its size and hangs down; the slider sets how far; each one Undo', async () => {
    await show([guts, casca], [at('f1', 100), at('f2', 300)]);
    const user = await openFor('Guts');
    const stood = await drawn('Guts');
    expect(choice('Stands')).toHaveAttribute('aria-pressed', 'true');
    expect(inPanel().queryByRole('slider', { name: /^How far it hangs down/ })).toBeNull();
    await user.click(choice('Sits on the edge'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('It sits on the edge.'));
    expect(await looks()).toEqual({ [lookId('f1')]: { sit: 0.4 } });
    expect(await drawn('Guts')).toEqual({ top: stood.top + 40, height: 100, foot: stood.foot + 40 });
    expect(await thing('Guts')).toHaveClass('book--sits');
    expect(await thing('Casca')).not.toHaveClass('book--sits');
    expect(choice('Sits on the edge')).toHaveAttribute('aria-pressed', 'true');
    expect(hangs().closest('label')).toHaveTextContent('40%');
    expect([hangs().min, hangs().max]).toEqual(['5', '75']);
    fireEvent.change(hangs(), { target: { value: '55' } });
    await waitFor(async () => expect((await drawn('Guts')).foot).toBe(stood.foot + 55));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(async () => expect((await drawn('Guts')).foot).toBe(stood.foot + 40));
    await user.click(choice('Stands'));
    await waitFor(async () => expect(await drawn('Guts')).toEqual(stood));
    expect(await looks()).toEqual({});
  });

  it('FP9: the seat is looked for in its picture once it was seen', async () => {
    // A picture 100 rows high whose lowest 52 rows are only a leg: its see-through part has no alpha.
    const pen = {
      drawImage: vi.fn(),
      getImageData: (...[, , w, h]: [number, number, number, number]) => ({ data: Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 && (i / 4) % w < (Math.floor(i / 4 / w) < h * 0.48 ? w : w * 0.3) ? 255 : 0)) }),
    };
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as null);
    await db.photos.put({ hash: 'image/sits', type: 'image/sits', data: new ArrayBuffer(4) });
    await show([{ ...guts, photos: ['image/sits'] }], [at('f1', 100)]);
    const user = await openFor('Guts');
    const img = await waitFor(async () => {
      const found = (await thing('Guts')).querySelector('img');
      if (!found) throw new Error('not read yet');
      return found;
    });
    Object.defineProperties(img, { naturalWidth: { value: 300 }, naturalHeight: { value: 600 } });
    fireEvent.load(img);
    expect(pen.drawImage).not.toHaveBeenCalled(); // only looked for when it is asked to sit
    await user.click(choice('Sits on the edge'));
    await waitFor(async () => expect(await looks()).toEqual({ [lookId('f1')]: { sit: 0.52, ratio: 0.5 } }));
  });

  it('FP10: on the floor it stands whole, and the panel says why', async () => {
    await show([casca], [at('f2', 1300, { on: 'floor' }), { id: lookId('f2'), kind: 'look', sit: 0.4 }]);
    await openFor('Casca');
    expect((await drawn('Casca')).height).toBe(100);
    expect(await thing('Casca')).not.toHaveClass('book--sits');
    expect(inPanel().getByText('On the floor there is no edge to sit on, so it stands there.')).toBeInTheDocument();
  });

  it('with no photo it is drawn without the base under its feet', async () => {
    await show([casca], [at('f2', 100)]);
    const user = await openFor('Casca');
    const base = async () => (await thing('Casca')).querySelector('svg ellipse');
    expect(await base()).not.toBeNull();
    await user.click(choice('Sits on the edge'));
    await waitFor(async () => expect(await base()).toBeNull());
  });

  it('a Pop is not offered it; several figures sit at once, a Pop chosen with them does not', async () => {
    await show([guts, casca, light], [at('f1', 0), at('f2', 100), at('p3', 200)]);
    const user = await openFor('Light');
    expect(inPanel().queryByRole('button', { name: 'Sits on the edge' })).toBeNull();
    await press('Guts', { ctrlKey: true });
    await press('Casca', { ctrlKey: true });
    await press('Light', { ctrlKey: true });
    await waitFor(() => expect(inPanel().getByRole('heading', { name: '3 chosen' })).toBeInTheDocument());
    await user.click(choice('Sit on the edge'));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Both sit on the edge.'));
    expect(await looks()).toEqual({ [lookId('f1')]: { sit: 0.4 }, [lookId('f2')]: { sit: 0.4 } });
    expect(inPanel().queryByRole('slider', { name: /^How far it hangs down/ })).toBeNull();
  });
});
