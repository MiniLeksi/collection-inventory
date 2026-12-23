// The Choir on screen, used the way the owner does (package P11a, spec CH1 to CH8): reached from the rooms bar, the
// wheel turned by the keys, a scroll and a drag, a case opened and taken apart, moved, put in the box and back.
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../../data/db';
import type { Item } from '../../domain/item';
import { DbContext } from '../../ui/DbContext';
import { LibraryRoom } from './LibraryRoom';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce'), media: q, addEventListener() {}, removeEventListener() {} }));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
  await db.delete();
});

const cd = (id: string, name: string, patch: Partial<Item> = {}): Item => ({ id, type: 'CD', names: [name], creator: 'HIM', status: 'Owned', createdAt: id, updatedAt: id, ...patch });
const three = [cd('c1', 'Join Me'), cd('c2', 'Razorblade Romance'), cd('c3', 'Dark Light'), cd('w1', 'Hounds of Love', { status: 'Wishlist', creator: 'Kate Bush' })];

async function choir(items: Item[] = three) {
  const user = userEvent.setup();
  render(
    <DbContext.Provider value={db}>
      <LibraryRoom items={items} onOpen={vi.fn()} onClose={vi.fn()} />
    </DbContext.Provider>,
  );
  await user.click(within(await screen.findByRole('navigation', { name: 'Rooms' })).getByRole('button', { name: 'The Choir' }));
  await screen.findByRole('region', { name: 'The Choir' });
  return user;
}

const caps = () => [...document.querySelectorAll('[data-caps] b')].map((b) => b.textContent);
const caseOf = (id: string) => document.querySelector<HTMLElement>(`[data-cd="${id}"]`)!;
const status = () => screen.getByRole('status');

describe('the Choir on screen', () => {
  it('CH1, CH5: the rooms bar opens it; the CDs I own are on the wheel, the two in front named below it, a wished one not there', async () => {
    await choir();
    expect(screen.getByText('3 CDs on the wheel')).toBeInTheDocument();
    expect(caps()).toEqual(['Join Me', 'Razorblade Romance']);
    expect(caseOf('w1')).toBeNull();
    expect(caseOf('c1')).toHaveAccessibleName('Join Me, HIM. Open the case');
    expect(caseOf('c3').style.pointerEvents).toBe('none');
    expect(within(screen.getByRole('navigation', { name: 'Rooms' })).getByRole('button', { name: 'The Choir' })).toHaveAttribute('aria-current', 'page');
  });

  it('CH1: with no CDs it says where they will stand, and the rooms bar walks back to the Library', async () => {
    const user = await choir([cd('m1', 'Berserk', { type: 'Manga' })]);
    expect(screen.getByText('Your CDs will stand on the wheel here.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'The Library' }));
    expect(await screen.findByRole('region', { name: 'The Library' })).toBeInTheDocument();
  });

  it('CH5: the arrow keys turn it one CD at a time, round the end; Tab to a case turns it to the front', async () => {
    const user = await choir();
    caseOf('c1').focus();
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(caps()).toEqual(['Razorblade Romance', 'Dark Light']));
    await user.keyboard('{ArrowRight}');
    await waitFor(() => expect(caps()).toEqual(['Dark Light', 'Join Me']));
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    await waitFor(() => expect(caps()).toEqual(['Dark Light', 'Join Me']));
    act(() => caseOf('c2').focus());
    await waitFor(() => expect(caseOf('c2').dataset.front).toBe('true'));
  });

  it('CH5: a scroll turns it and it settles with two in front; a drag turns it and its click opens nothing', async () => {
    await choir();
    const stage = screen.getByRole('region', { name: 'The Choir' });
    fireEvent.wheel(stage, { deltaY: 100 });
    await waitFor(() => expect(caps()).toEqual(['Razorblade Romance', 'Dark Light']));
    fireEvent.pointerDown(caseOf('c2'), { button: 0, pointerId: 1, clientX: 400 });
    fireEvent.pointerMove(caseOf('c2'), { pointerId: 1, clientX: 402 });
    fireEvent.pointerMove(caseOf('c2'), { pointerId: 1, clientX: 270 });
    fireEvent.pointerUp(caseOf('c2'), { pointerId: 1, clientX: 270 });
    fireEvent.click(caseOf('c2'));
    expect(screen.queryByRole('group', { name: /opened/ })).toBeNull();
    await waitFor(() => expect(caps()).toEqual(['Dark Light', 'Join Me']));
  });

  it('CH8: a click opens the case and takes it apart into its four parts; it goes together; Esc goes back to that case', async () => {
    const user = await choir();
    await user.click(caseOf('c2'));
    const opened = screen.getByRole('group', { name: 'Razorblade Romance, opened' });
    await waitFor(() => expect(document.querySelector('.parts')).toHaveAttribute('data-apart', 'true'));
    expect([...document.querySelectorAll('[data-part]')].map((p) => p.getAttribute('data-part'))).toEqual(['Back', 'Disc', 'Booklet', 'Lid']);
    expect(caps()).toEqual([]);
    await user.click(within(opened).getByRole('button', { name: 'Put together' }));
    expect(document.querySelector('.parts')).toHaveAttribute('data-apart', 'false');
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('group', { name: 'Dark Light, opened' })).toBeInTheDocument();
    await user.keyboard('{ArrowLeft}');
    expect(await screen.findByRole('group', { name: 'Razorblade Romance, opened' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: /opened/ })).toBeNull();
    await waitFor(() => expect(caseOf('c2')).toHaveFocus());
  });

  it('CH2: One place later and earlier move it and say so; Undo and Redo, by button and by key, turn it', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    await user.click(screen.getByRole('button', { name: 'One place later' }));
    await waitFor(() => expect(status()).toHaveTextContent('Moved one place on.'));
    await user.click(screen.getByRole('button', { name: 'Back to the wheel' }));
    await waitFor(() => expect(caps()).toEqual(['Razorblade Romance', 'Join Me']));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(caps()).toEqual(['Join Me', 'Razorblade Romance']));
    await user.keyboard('{Control>}y{/Control}');
    await waitFor(() => expect(caps()).toEqual(['Razorblade Romance', 'Join Me']));
    await user.click(caseOf('c1'));
    await user.click(screen.getByRole('button', { name: 'One place earlier' }));
    await waitFor(() => expect(status()).toHaveTextContent('Moved one place back.'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Redo' })).toBeDisabled());
  });

  it('CH3: In the unpacking box takes it off the wheel; the box lists it; Put it on the wheel brings it back; Esc shuts the box', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    await user.click(screen.getByRole('button', { name: 'In the unpacking box' }));
    await waitFor(() => expect(status()).toHaveTextContent('Join Me is in the unpacking box.'));
    expect(screen.queryByRole('group', { name: /opened/ })).toBeNull();
    expect(screen.getByText(/2 CDs on the wheel · 1 waiting in the unpacking box/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unpack 1' }));
    const box = screen.getByRole('complementary', { name: 'The unpacking box' });
    await user.click(within(box).getByRole('button', { name: 'Put it on the wheel: Join Me' }));
    await waitFor(() => expect(status()).toHaveTextContent('Join Me is on the wheel.'));
    expect(within(box).getByText('No CDs wait in the box.')).toBeInTheDocument();
    expect(caseOf('c1')).not.toBeNull();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: 'The unpacking box' })).toBeNull();
  });
});

describe('the Choir: the order, own photos and I don’t have it', () => {
  const orderBox = () => screen.getByRole('complementary', { name: 'The order' });
  const rows = () => within(orderBox()).getAllByRole('listitem').map((li) => li.textContent);

  it('CH11: The order lists them; picking a row, the buttons and ↑ ↓ move it; Show opens its case; Esc and Close shut it', async () => {
    const user = await choir();
    await user.click(screen.getByRole('button', { name: 'The order' }));
    expect(rows()).toEqual(['1Join Me · HIM', '2Razorblade Romance · HIM', '3Dark Light · HIM']);
    expect(within(orderBox()).getByRole('button', { name: 'One place later' })).toBeDisabled();
    await user.click(within(orderBox()).getByRole('button', { name: /Join Me/ }));
    await user.click(within(orderBox()).getByRole('button', { name: 'One place later' }));
    await waitFor(() => expect(rows()[1]).toBe('2Join Me · HIM'));
    within(orderBox()).getByRole('button', { name: /Join Me/ }).focus();
    await user.keyboard('{ArrowDown}');
    await waitFor(() => expect(rows()[2]).toBe('3Join Me · HIM'));
    await user.click(screen.getByRole('button', { name: 'Undo' }));
    await waitFor(() => expect(rows()[0]).toBe('1Join Me · HIM'));
    await user.click(within(orderBox()).getByRole('button', { name: 'Show it on the wheel' }));
    expect(await screen.findByRole('group', { name: 'Join Me, opened' })).toBeInTheDocument();
    expect(screen.queryByRole('complementary', { name: 'The order' })).toBeNull();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'The order' }));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('complementary', { name: 'The order' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'The order' }));
    await user.click(within(orderBox()).getByRole('button', { name: 'Close' }));
    expect(screen.queryByRole('complementary', { name: 'The order' })).toBeNull();
    await waitFor(() => expect(screen.getByRole('button', { name: 'The order' })).toHaveFocus());
  });

  it('CH11: the order and the box are not open at once', async () => {
    const user = await choir();
    await user.click(screen.getByRole('button', { name: 'The order' }));
    await user.click(screen.getByRole('button', { name: 'Unpack 0' }));
    expect(screen.queryByRole('complementary', { name: 'The order' })).toBeNull();
    expect(screen.getByRole('complementary', { name: 'The unpacking box' })).toBeInTheDocument();
  });

  it('CH12: a row dragged onto another takes its place; a press that does not move only picks it', async () => {
    const user = await choir();
    await user.click(screen.getByRole('button', { name: 'The order' }));
    const row = (name: RegExp) => within(orderBox()).getByRole('button', { name });
    const third = () => document.querySelector('[data-row="2"]')!;
    const under = vi.fn(() => third());
    document.elementFromPoint = under;
    fireEvent.pointerDown(row(/Join Me/), { button: 0, pointerId: 1, clientY: 10 });
    fireEvent.pointerMove(row(/Join Me/), { pointerId: 1, clientY: 12 });
    fireEvent.pointerUp(row(/Join Me/), { pointerId: 1, clientY: 12 });
    expect(under).not.toHaveBeenCalled(); // not a drag, so nothing is dropped anywhere
    fireEvent.pointerDown(row(/Join Me/), { button: 0, pointerId: 1, clientY: 10 });
    fireEvent.pointerMove(row(/Join Me/), { pointerId: 1, clientY: 80 });
    fireEvent.pointerUp(row(/Join Me/), { pointerId: 1, clientY: 80 });
    await waitFor(() => expect(rows()[2]).toBe('3Join Me · HIM'));
  });

  it('CH14: a picture of the case and of the disc is put on and taken off; a file that is not a picture changes nothing', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    const pick = (which: string) => document.querySelector<HTMLInputElement>(`input[data-photo="${which}"]`)!;
    const file = (type: string) => new File([new Uint8Array([1, 2, 3])], 'x', { type });
    await userEvent.setup({ applyAccept: false }).upload(pick('cover'), file('text/plain'));
    expect(await screen.findByRole('alert')).toHaveTextContent('That picture could not be read.');
    expect(screen.getByRole('button', { name: 'Use a photo of the case' })).toBeInTheDocument();
    await user.upload(pick('cover'), file('image/png'));
    await waitFor(() => expect(status()).toHaveTextContent('That is its case now.'));
    expect(screen.queryByRole('alert')).toBeNull();
    await user.upload(pick('disc'), file('image/jpeg'));
    await waitFor(() => expect(status()).toHaveTextContent('That is its disc now.'));
    await waitFor(() => expect(document.querySelectorAll('.parts img').length).toBeGreaterThan(0));
    await user.click(screen.getByRole('button', { name: 'Back to the first disc' }));
    await waitFor(() => expect(status()).toHaveTextContent('Back to the first disc.'));
    await user.click(screen.getByRole('button', { name: 'Back to the first cover' }));
    await waitFor(() => expect(status()).toHaveTextContent('Back to the first cover.'));
  });

  it('CH17: a disc is added, picked by its number, given its own photo and taken out; Undo brings it back', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    const parts = () => [...document.querySelectorAll('.part__tag')].map((t) => t.textContent);
    const button = (name: string) => screen.getByRole('button', { name });
    expect(parts()).toEqual(['Back', 'Disc', 'Booklet', 'Lid']);
    expect(screen.queryByRole('group', { name: 'Discs' })).toBeNull();
    await user.click(button('Add a disc'));
    await waitFor(() => expect(status()).toHaveTextContent('Disc 2 is in the case.'));
    expect(parts()).toEqual(['Back', 'Disc 1', 'Disc 2', 'Booklet', 'Lid']);
    expect(screen.getByText(/· 2 discs/)).toBeInTheDocument();
    const discs = within(screen.getByRole('group', { name: 'Discs' }));
    await waitFor(() => expect(discs.getByRole('button', { name: 'Disc 2' })).toHaveAttribute('aria-pressed', 'true')); // picked once it is saved
    await user.upload(document.querySelector<HTMLInputElement>('input[data-photo="disc"]')!, new File([new Uint8Array([1])], 'x', { type: 'image/png' }));
    await waitFor(() => expect(status()).toHaveTextContent('That is disc 2 now.'));
    await waitFor(() => expect(document.querySelectorAll('[data-part="Disc 2"] img')).toHaveLength(1));
    expect(document.querySelectorAll('[data-part="Disc 1"] img')).toHaveLength(0);
    expect(button('Back to the first disc 2')).toBeInTheDocument();
    await user.click(discs.getByRole('button', { name: 'Disc 1' }));
    expect(button('Use a photo of disc 1')).toBeInTheDocument();
    expect(document.querySelector('[data-picked]')).toHaveAttribute('data-part', 'Disc 1');
    await user.click(button('Take disc 1 out'));
    await waitFor(() => expect(status()).toHaveTextContent('Disc 1 is out of the case.'));
    expect(parts()).toEqual(['Back', 'Disc', 'Booklet', 'Lid']);
    await waitFor(() => expect(document.querySelectorAll('[data-part="Disc"] img')).toHaveLength(1));
    await user.click(button('Undo'));
    await waitFor(() => expect(parts()).toEqual(['Back', 'Disc 1', 'Disc 2', 'Booklet', 'Lid']));
    // The button pressed goes away with the last further disc: the keys still work.
    await user.click(button('Take disc 1 out'));
    await waitFor(() => expect(parts()).toEqual(['Back', 'Disc', 'Booklet', 'Lid']));
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('group', { name: /opened/ })).toBeNull();
  });

  it('CH17: another case opened has its own discs, the first one picked; with twelve no more can be added', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    for (let n = 2; n <= 12; n++) {
      await user.click(screen.getByRole('button', { name: 'Add a disc' }));
      await waitFor(() => expect(status()).toHaveTextContent(`Disc ${n} is in the case.`));
    }
    await user.click(screen.getByRole('button', { name: 'Add a disc' }));
    await waitFor(() => expect(status()).toHaveTextContent('A case holds 12 discs at most.'));
    await user.keyboard('{ArrowRight}');
    expect(await screen.findByRole('group', { name: 'Razorblade Romance, opened' })).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Discs' })).toBeNull();
    await user.keyboard('{ArrowLeft}');
    expect(await screen.findByRole('button', { name: 'Disc 1' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('CH14: a picture of the back is shown whole and bright on the back only, and taken off again', async () => {
    const user = await choir();
    await user.click(caseOf('c1'));
    const back = () => document.querySelector('[data-part="Back"]')!;
    const elsewhere = () => document.querySelectorAll('.parts [data-part]:not([data-part="Back"]) img, [data-wheel] img').length;
    const before = elsewhere();
    expect(back().querySelector('.part__hub')).not.toBeNull();
    await user.upload(document.querySelector<HTMLInputElement>('input[data-photo="back"]')!, new File([new Uint8Array([4, 5, 6])], 'x', { type: 'image/png' }));
    await waitFor(() => expect(status()).toHaveTextContent('That is its back now.'));
    await waitFor(() => expect(back().querySelector('img.part__own')).not.toBeNull());
    expect(back().querySelector('.part__hub')).toBeNull(); // the paper is in front of the tray's middle
    expect(elsewhere()).toBe(before);
    await user.click(screen.getByRole('button', { name: 'Back to the plain back' }));
    await waitFor(() => expect(status()).toHaveTextContent('Back to the plain back.'));
    await waitFor(() => expect(back().querySelector('img.part__own')).toBeNull());
  });

  it('CH15: I don’t have it makes it faint and not counted; Found it brings it back; Give up its place takes it off', async () => {
    const onItemsChanged = vi.fn();
    for (const item of three) await db.items.add(item);
    const user = userEvent.setup();
    render(
      <DbContext.Provider value={db}>
        <LibraryRoom items={three} onOpen={vi.fn()} onClose={vi.fn()} onItemsChanged={onItemsChanged} />
      </DbContext.Provider>,
    );
    await user.click(within(await screen.findByRole('navigation', { name: 'Rooms' })).getByRole('button', { name: 'The Choir' }));
    await user.click(await screen.findByRole('region', { name: 'The Choir' }));
    await user.click(caseOf('c1'));
    await user.click(screen.getByRole('button', { name: 'I don’t have it, only keep its place' }));
    await waitFor(() => expect(status()).toHaveTextContent('Join Me keeps its place, marked as not yours.'));
    expect(screen.getByText(/^2 CDs on the wheel/)).toBeInTheDocument();
    expect((await db.items.get('c1'))?.status).toBe('Wishlist');
    expect(onItemsChanged).toHaveBeenCalled();
    expect(caseOf('c1')).toHaveClass('cd--faint');
    expect(caseOf('c1')).toHaveAccessibleName('Join Me, HIM, not yours yet. Open the case');
    expect(screen.queryByRole('button', { name: 'In the unpacking box' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Found it' }));
    await waitFor(() => expect(status()).toHaveTextContent('Join Me is yours again.'));
    expect((await db.items.get('c1'))?.status).toBe('Owned');
    await user.click(screen.getByRole('button', { name: 'I don’t have it, only keep its place' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Give up its place' })).toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Give up its place' }));
    await waitFor(() => expect(status()).toHaveTextContent('Its place is free.'));
    expect(screen.queryByRole('group', { name: /opened/ })).toBeNull();
    expect(caseOf('c1')).toBeNull();
  });
});
