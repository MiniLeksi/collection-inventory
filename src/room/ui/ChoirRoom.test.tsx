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
