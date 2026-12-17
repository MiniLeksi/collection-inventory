// The add / edit form on its own: B-001 regression tests (docs/project/bugs.md), type-specific fields,
// the duplicate warning (F14), "Save and add next volume" (decision 38) and photos (F2).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { createFakeCoverSource, fakeCandidate } from '../covers/fakeCoverSource';
import { createItem, emptyInput, type Item, type ItemInput } from '../domain/item';
import { CoverServicesContext } from './CoverServices';
import { DbContext } from './DbContext';
import { ItemForm } from './ItemForm';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

/** A save we finish by hand, so the test controls exactly when "saving" ends. */
function pendingSave() {
  let finish: (saved: boolean) => void = () => {};
  const onSave = vi.fn((_: ItemInput) => new Promise<boolean>((resolve) => (finish = resolve)));
  return { onSave, finish: (saved: boolean) => finish(saved) };
}

function renderForm(props: Partial<Parameters<typeof ItemForm>[0]> = {}) {
  return render(
    <DbContext.Provider value={db}>
      <ItemForm mode="add" initial={emptyInput('Manga')} items={[]} onSave={async () => true} onClose={() => {}} onOpenItem={() => {}} {...props} />
    </DbContext.Provider>,
  );
}

async function fillManga(user: ReturnType<typeof userEvent.setup>, name: string, volume = '1') {
  await user.type(screen.getByLabelText('Name'), name);
  await user.type(screen.getByLabelText('Author'), 'Gege Akutami');
  await user.type(screen.getByLabelText(/^Volume/), volume);
}

describe('ItemForm', () => {
  it('B-001: keeps what I type for the next item while the previous one is still saving', async () => {
    const user = userEvent.setup();
    const save = pendingSave();
    renderForm({ onSave: save.onSave });

    await fillManga(user, 'Jujutsu Kaisen');
    await user.click(screen.getByRole('button', { name: 'Add manga' }));
    // The form is ready for the next one at once...
    expect(screen.getByLabelText('Name')).toHaveValue('');
    await user.type(screen.getByLabelText('Name'), 'Chainsaw Man');
    // ...and finishing the first save must not wipe it.
    save.finish(true);
    expect(await screen.findByText('Added “Jujutsu Kaisen, vol. 1”.')).toBeInTheDocument();
    expect(screen.getByLabelText('Name')).toHaveValue('Chainsaw Man');
  });

  it('puts the typed values back when saving fails, so nothing has to be typed again', async () => {
    const user = userEvent.setup();
    const save = pendingSave();
    renderForm({ onSave: save.onSave });

    await fillManga(user, 'Jujutsu Kaisen');
    await user.click(screen.getByRole('button', { name: 'Add manga' }));
    save.finish(false);

    expect(await screen.findByDisplayValue('Jujutsu Kaisen')).toBeInTheDocument();
    expect(screen.getByLabelText('Author')).toHaveValue('Gege Akutami');
  });

  it('shows only the fields of the chosen type (spec section 2)', async () => {
    const user = userEvent.setup();
    renderForm();
    expect(screen.getByLabelText('Author')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Series/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'CD' }));
    expect(screen.getByLabelText('Artist')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Volume/)).not.toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: 'Funko Pop' }));
    expect(screen.queryByLabelText('Artist')).not.toBeInTheDocument();
    expect(screen.getByLabelText(/^Series/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Number/)).toBeInTheDocument();
    expect(screen.getByLabelText(/^Manufacturer/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add Funko Pop' })).toBeInTheDocument();
  });

  it('asks for the artist of a CD', async () => {
    const user = userEvent.setup();
    renderForm({ initial: emptyInput('CD') });
    await user.type(screen.getByLabelText('Name'), 'Stray Sheep');
    await user.click(screen.getByRole('button', { name: 'Add CD' }));
    expect(screen.getByText('Please enter the artist.')).toBeInTheDocument();
  });

  it('saves alternative names', async () => {
    const user = userEvent.setup();
    const onSave = vi.fn(async (_: ItemInput) => true);
    renderForm({ onSave });
    await fillManga(user, 'Jujutsu Kaisen');
    await user.click(screen.getByRole('button', { name: '+ Alternative name' }));
    await user.type(screen.getByLabelText('Alternative name 1'), 'JJK');
    await user.click(screen.getByRole('button', { name: 'Add manga' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ names: ['Jujutsu Kaisen', 'JJK'] }));
  });

  it('labels the price by status: what I paid, or the most I would pay', async () => {
    const user = userEvent.setup();
    renderForm();
    expect(screen.getByLabelText(/^Price paid/)).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Wishlist' }));
    expect(screen.getByLabelText(/^Most I'd pay/)).toBeInTheDocument();
  });

  it('decision 38: "Save and add next volume" keeps the series and author and counts up', async () => {
    const user = userEvent.setup();
    renderForm();
    await fillManga(user, 'Jujutsu Kaisen', '7');
    await user.click(screen.getByRole('button', { name: 'Save and add next volume' }));
    expect(screen.getByLabelText('Name')).toHaveValue('Jujutsu Kaisen');
    expect(screen.getByLabelText('Author')).toHaveValue('Gege Akutami');
    expect(screen.getByLabelText(/^Volume/)).toHaveValue('8');
  });

  describe('duplicate warning (F14)', () => {
    const owned: Item = createItem({ ...emptyInput('Manga'), names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '7' }, new Date(), 'jjk7');

    it('given I own Jujutsu Kaisen vol. 7, when I type "Jujutsu Kaizen" vol. 7, then it warns and I can still save', async () => {
      const user = userEvent.setup();
      const onSave = vi.fn(async (_: ItemInput) => true);
      const onOpenItem = vi.fn();
      renderForm({ items: [owned], onSave, onOpenItem });

      await fillManga(user, 'Jujutsu Kaizen', '7');
      const warning = screen.getByText('You may already own this').closest('.notice') as HTMLElement;
      expect(within(warning).getByText(/Jujutsu Kaisen, vol\. 7 · Owned/)).toBeInTheDocument();

      await user.click(within(warning).getByRole('button', { name: 'Open Jujutsu Kaisen, vol. 7' }));
      expect(onOpenItem).toHaveBeenCalledWith('jjk7');

      await user.click(screen.getByRole('button', { name: 'Add manga' }));
      expect(onSave).toHaveBeenCalledOnce();
    });

    it('does not warn for a different volume', async () => {
      const user = userEvent.setup();
      renderForm({ items: [owned] });
      await fillManga(user, 'Jujutsu Kaisen', '8');
      expect(screen.queryByText('You may already own this')).not.toBeInTheDocument();
    });
  });

  describe('photos (F2)', () => {
    const image = (name: string, byte: number) => new File([new Uint8Array([byte, byte, byte])], name, { type: 'image/png' });

    it('given 3 pictures, all show, the first is the cover, and removing one leaves the other 2', async () => {
      const user = userEvent.setup();
      const onSave = vi.fn(async (_: ItemInput) => true);
      renderForm({ onSave });

      await user.upload(screen.getByLabelText('Add photos'), [image('a.png', 1), image('b.png', 2), image('c.png', 3)]);
      await waitFor(() => expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(3));
      expect(screen.getByText('Cover')).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: 'Remove photo 2' }));
      expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(2);

      await fillManga(user, 'Jujutsu Kaisen');
      await user.click(screen.getByRole('button', { name: 'Add manga' }));
      const saved = onSave.mock.calls[0]![0];
      expect(saved.photos).toHaveLength(2);
      expect(await db.photos.count()).toBe(3);
    });

    it('"Make cover" moves a photo to the front', async () => {
      const user = userEvent.setup();
      const onSave = vi.fn(async (_: ItemInput) => true);
      renderForm({ onSave });
      await user.upload(screen.getByLabelText('Add photos'), [image('a.png', 1), image('b.png', 2)]);
      await waitFor(() => expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(2));
      await user.click(screen.getByRole('button', { name: 'Make photo 2 the cover' }));
      await fillManga(user, 'X');
      await user.click(screen.getByRole('button', { name: 'Add manga' }));
      const [first, second] = onSave.mock.calls[0]![0].photos;
      const firstRow = await db.photos.get(first!);
      expect([...new Uint8Array(firstRow!.data)]).toEqual([2, 2, 2]);
      expect(second).toBeDefined();
    });
  });
});

describe('Find a picture on the form (spec C6)', () => {
  function renderWithCovers(initial: ItemInput, onSave = vi.fn(async (_: ItemInput) => true)) {
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book', 'Manga', 'CD'], answer: [fakeCandidate('1'), fakeCandidate('2')] });
    const services = { sources: [source], http: { requestBlob: vi.fn(async () => new Blob([new Uint8Array([1])], { type: 'image/jpeg' })) }, savePicture: vi.fn(async () => 'hash-1') };
    render(
      <DbContext.Provider value={db}>
        <CoverServicesContext.Provider value={services}>
          <ItemForm mode="add" initial={initial} items={[]} onSave={onSave} onClose={() => {}} onOpenItem={() => {}} />
        </CoverServicesContext.Provider>
      </DbContext.Provider>,
    );
    return { source, onSave };
  }

  it.each(['Book', 'Manga', 'CD'] as const)('offers it on a %s', (type) => {
    renderWithCovers(emptyInput(type));
    expect(screen.getByRole('button', { name: 'Find a picture' })).toBeInTheDocument();
  });

  it.each(['Figure', 'Funko Pop'] as const)('does not offer it on a %s, and says to use an own photo', (type) => {
    renderWithCovers(emptyInput(type));
    expect(screen.queryByRole('button', { name: 'Find a picture' })).not.toBeInTheDocument();
    expect(screen.getByText(/no free picture service/i)).toBeInTheDocument();
  });

  it('looks up what is typed without saving the form', async () => {
    const user = userEvent.setup();
    const { source, onSave } = renderWithCovers(emptyInput('Book'));
    await user.type(screen.getByLabelText('Name'), 'Velvet Raven');
    await user.type(screen.getByLabelText('Author'), 'Ada Quill');
    await user.click(screen.getByRole('button', { name: 'Find a picture' }));
    await screen.findByRole('button', { name: /^Use Match 1/ });
    expect(source.questions[0]?.query).toEqual({ type: 'Book', title: 'Velvet Raven', creator: 'Ada Quill' });
    expect(onSave).not.toHaveBeenCalled();
  });

  it('a used match becomes a photo, and saving keeps its credit', async () => {
    const user = userEvent.setup();
    const { onSave } = renderWithCovers(emptyInput('Book'));
    await user.type(screen.getByLabelText('Name'), 'Velvet Raven');
    await user.type(screen.getByLabelText('Author'), 'Ada Quill');
    await user.click(screen.getByRole('button', { name: 'Find a picture' }));
    await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
    await waitFor(() => expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: 'Add Book' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ photos: ['hash-1'], photoCredits: { 'hash-1': 'Cover: Fake' } }));
  });

  it('picking the same picture twice keeps one photo', async () => {
    const user = userEvent.setup();
    renderWithCovers(emptyInput('Book'));
    await user.type(screen.getByLabelText('Name'), 'Velvet Raven');
    await user.click(screen.getByRole('button', { name: 'Find a picture' }));
    await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
    await waitFor(() => expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(1));
    await user.click(screen.getByRole('button', { name: /^Use Match 2/ })); // saves to the same hash in this fake
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(screen.getAllByRole('img', { name: /^Photo \d$/ })).toHaveLength(1);
  });

  it('forgets the matches when the type changes, so a book cover is never offered for a CD', async () => {
    const user = userEvent.setup();
    renderWithCovers(emptyInput('Book'));
    await user.type(screen.getByLabelText('Name'), 'Velvet Raven');
    await user.click(screen.getByRole('button', { name: 'Find a picture' }));
    await screen.findByRole('button', { name: /^Use Match 1/ });
    await user.click(screen.getByRole('radio', { name: 'CD' }));
    expect(screen.queryByRole('button', { name: /^Use Match 1/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Find a picture' })).toBeInTheDocument();
  });
});
