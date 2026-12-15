// Screen tests for build slice 1 (spec F1, minimum): add, list and delete a manga.
// They use the app the way the owner does: typing into labelled fields and pressing buttons.
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { CollectionDb } from './data/db';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

async function addManga(user: ReturnType<typeof userEvent.setup>, name: string, author: string, volume: string) {
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Author'), author);
  if (volume) await user.type(screen.getByLabelText(/Volume/), volume);
  await user.click(screen.getByRole('button', { name: 'Add manga' }));
}

describe('App, slice 1', () => {
  it('shows the empty state when the collection has nothing in it', async () => {
    render(<App db={db} />);
    expect(await screen.findByText('Your shelf is empty.')).toBeInTheDocument();
  });

  it('F1: given an empty collection, when I add a manga, then it appears in the list', async () => {
    const user = userEvent.setup();
    render(<App db={db} />);
    await screen.findByText('Your shelf is empty.');

    await addManga(user, 'Jujutsu Kaisen', 'Gege Akutami', '1');

    const list = await screen.findByRole('list', { name: 'Your items' });
    expect(within(list).getByText('Jujutsu Kaisen, vol. 1')).toBeInTheDocument();
    expect(within(list).getByText('Gege Akutami')).toBeInTheDocument();
    expect(screen.queryByText('Your shelf is empty.')).not.toBeInTheDocument();
    // The form clears itself, ready for the next volume.
    expect(screen.getByLabelText('Name')).toHaveValue('');
  });

  it('shows what is missing instead of saving an incomplete manga', async () => {
    const user = userEvent.setup();
    render(<App db={db} />);
    await screen.findByText('Your shelf is empty.');

    await user.click(screen.getByRole('button', { name: 'Add manga' }));

    expect(screen.getByText('Please enter a name.')).toBeInTheDocument();
    expect(screen.getByText('Please enter the author.')).toBeInTheDocument();
    expect(screen.getByText('Your shelf is empty.')).toBeInTheDocument();
  });

  it('F1: when I delete an item and confirm, then it is gone', async () => {
    const user = userEvent.setup();
    const confirm = vi.fn(() => true);
    render(<App db={db} confirm={confirm} />);
    await screen.findByText('Your shelf is empty.');
    await addManga(user, 'Chainsaw Man', 'Tatsuki Fujimoto', '1');

    await user.click(await screen.findByRole('button', { name: 'Delete Chainsaw Man, vol. 1' }));

    expect(confirm).toHaveBeenCalledWith('Delete "Chainsaw Man, vol. 1"?');
    expect(await screen.findByText('Your shelf is empty.')).toBeInTheDocument();
  });

  it('keeps the item when I cancel the delete', async () => {
    const user = userEvent.setup();
    render(<App db={db} confirm={() => false} />);
    await screen.findByText('Your shelf is empty.');
    await addManga(user, 'Chainsaw Man', 'Tatsuki Fujimoto', '1');

    await user.click(await screen.findByRole('button', { name: 'Delete Chainsaw Man, vol. 1' }));

    expect(screen.getByText('Chainsaw Man, vol. 1')).toBeInTheDocument();
  });

  it('still shows saved items after the app is closed and opened again', async () => {
    const user = userEvent.setup();
    const first = render(<App db={db} />);
    await screen.findByText('Your shelf is empty.');
    await addManga(user, 'Jujutsu Kaisen', 'Gege Akutami', '2');
    await screen.findByText('Jujutsu Kaisen, vol. 2');
    first.unmount();

    render(<App db={new CollectionDb(db.name)} />);
    expect(await screen.findByText('Jujutsu Kaisen, vol. 2')).toBeInTheDocument();
  });

  it('shows an error with a Retry button when the collection cannot be read', async () => {
    const broken = new CollectionDb(`test-${crypto.randomUUID()}`);
    vi.spyOn(broken.items, 'toArray').mockRejectedValueOnce(new Error('disk full'));
    const user = userEvent.setup();
    render(<App db={broken} />);

    expect(await screen.findByRole('alert')).toHaveTextContent('Your collection could not be loaded.');
    await user.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByText('Your shelf is empty.')).toBeInTheDocument());
    await broken.delete();
  });
});
