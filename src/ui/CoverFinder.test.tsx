// "Find a picture" on the form (spec C6, decision 115): the states in plain words (loading, empty, error, partly failed),
// using a match, and the edge cases the screen must survive (a late old answer, a hostile title, closing mid-search).
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { COVER_PROBLEM_TEXT, CoverSearchError, type CoverCandidate, type CoverQuery, type CoverSource } from '../covers/coverTypes';
import { createFakeCoverSource, fakeCandidate } from '../covers/fakeCoverSource';
import { CoverFinder, coverQueryOf } from './CoverFinder';
import { CoverServicesContext, type CoverServices } from './CoverServices';
import { DbContext } from './DbContext';
import { emptyInput } from '../domain/item';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const book: CoverQuery = { type: 'Book', title: 'Velvet Raven', creator: 'Ada Quill' };
const picture = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/jpeg' });

function services(sources: CoverSource[], extra: Partial<CoverServices> = {}): CoverServices {
  return { sources, http: { requestBlob: vi.fn(async () => picture()) }, savePicture: vi.fn(async () => 'hash-1'), ...extra };
}

function renderFinder(sources: CoverSource[], props: { query?: CoverQuery; onFound?: (f: { hash: string; credit: string }) => void } = {}, extra: Partial<CoverServices> = {}) {
  const all = services(sources, extra);
  const onFound = props.onFound ?? vi.fn();
  const view = render(
    <DbContext.Provider value={db}>
      <CoverServicesContext.Provider value={all}>
        <CoverFinder query={props.query ?? book} onFound={onFound} />
      </CoverServicesContext.Provider>
    </DbContext.Provider>,
  );
  return { ...view, all, onFound };
}

const findButton = () => screen.getByRole('button', { name: /^(Find a picture|Search again|Try again)$/ });

describe('CoverFinder', () => {
  it('shows nothing but the button before I ask', () => {
    renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [] })]);
    expect(findButton()).toHaveTextContent('Find a picture');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows "looking" while it waits, then the matches with their credits', async () => {
    const user = userEvent.setup();
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1'), fakeCandidate('2')], held: true });
    renderFinder([source]);
    await user.click(findButton());
    expect(await screen.findByRole('status')).toHaveTextContent('Looking for pictures');

    source.release(0);
    const matches = await screen.findAllByRole('button', { name: /^Use /, hidden: false });
    expect(matches).toHaveLength(2);
    expect(matches[0]).toHaveTextContent('Match 1');
    expect(matches[0]).toHaveTextContent('Cover: Fake');
    expect(screen.queryByText('Looking for pictures…')).not.toBeInTheDocument();
  });

  it('asks the sources with the item the form describes', async () => {
    const user = userEvent.setup();
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [] });
    renderFinder([source]);
    await user.click(findButton());
    await waitFor(() => expect(source.questions).toHaveLength(1));
    expect(source.questions[0]?.query).toEqual(book);
  });

  it('says plainly when nothing was found, and what to do', async () => {
    const user = userEvent.setup();
    renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [] })]);
    await user.click(findButton());
    expect(await screen.findByText(/No pictures found for “Velvet Raven”/)).toBeInTheDocument();
    expect(screen.getByText(/add your own photo/i)).toBeInTheDocument();
  });

  it.each(['offline', 'busy', 'timeout', 'failed'] as const)('shows the plain message when every service fails: %s', async (problem) => {
    const user = userEvent.setup();
    renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: problem })]);
    await user.click(findButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(COVER_PROBLEM_TEXT[problem]);
    expect(findButton()).toHaveTextContent('Try again');
  });

  it('Try again asks again and can then succeed', async () => {
    const user = userEvent.setup();
    let online = false;
    const flaky: CoverSource = {
      name: 'Flaky',
      supports: () => true,
      search: async () => {
        if (!online) throw new CoverSearchError('offline');
        return [fakeCandidate('1')];
      },
    };
    renderFinder([flaky]);
    await user.click(findButton());
    await screen.findByRole('alert');
    online = true;
    await user.click(findButton());
    expect(await screen.findByRole('button', { name: /^Use Match 1/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('keeps the matches of the services that worked and notes the one that failed', async () => {
    const user = userEvent.setup();
    renderFinder([
      createFakeCoverSource({ name: 'Open Library', types: ['Book'], answer: [fakeCandidate('1')] }),
      createFakeCoverSource({ name: 'AniList', types: ['Book'], answer: 'busy' }),
    ]);
    await user.click(findButton());
    expect(await screen.findByRole('button', { name: /^Use Match 1/ })).toBeInTheDocument();
    expect(screen.getByText(`AniList: ${COVER_PROBLEM_TEXT.busy}`)).toBeInTheDocument();
  });

  it('asks for a name first when there is none, without asking any service', async () => {
    const user = userEvent.setup();
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [] });
    renderFinder([source], { query: { ...book, title: '   ' } });
    await user.click(findButton());
    expect(await screen.findByText(/Type a name first/)).toBeInTheDocument();
    expect(source.questions).toHaveLength(0);
  });

  it('says so when no service has pictures for this kind of item', async () => {
    const user = userEvent.setup();
    renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [] })], { query: { type: 'Figure', title: 'Pochita' } });
    await user.click(findButton());
    expect(await screen.findByText(/no free picture service/i)).toBeInTheDocument();
  });

  it('C3: an old answer that arrives late never replaces the newer search', async () => {
    const user = userEvent.setup();
    const waiting: ((answer: CoverCandidate[]) => void)[] = [];
    const slow: CoverSource = {
      name: 'Slow',
      supports: () => true,
      search: (_query, signal) => new Promise((resolve) => (waiting.push(resolve), void signal)),
    };
    renderFinder([slow]);
    await user.click(findButton());
    await waitFor(() => expect(waiting).toHaveLength(1));
    await user.click(findButton()); // search again before the first answer
    await waitFor(() => expect(waiting).toHaveLength(2));

    waiting[1]?.([fakeCandidate('new')]);
    expect(await screen.findByRole('button', { name: /^Use Match new/ })).toBeInTheDocument();
    waiting[0]?.([fakeCandidate('old')]); // the first one answers late
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('button', { name: /^Use Match old/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Use Match new/ })).toBeInTheDocument();
  });

  it('cancels the search when the form is closed', async () => {
    const user = userEvent.setup();
    const source = createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [], held: true });
    const { unmount } = renderFinder([source]);
    await user.click(findButton());
    await waitFor(() => expect(source.questions).toHaveLength(1));
    unmount();
    expect(source.questions[0]?.signal.aborted).toBe(true);
  });

  it('shows a title as text, never as HTML (C4)', async () => {
    const user = userEvent.setup();
    const hostile: CoverCandidate = { ...fakeCandidate('1'), label: '<img src=x onerror=alert(1)> Evil' };
    const { container } = renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [hostile] })]);
    await user.click(findButton());
    expect(await screen.findByText(/<img src=x onerror=alert\(1\)> Evil/)).toBeInTheDocument();
    expect(container.querySelectorAll('img[src="x"]')).toHaveLength(0);
  });

  it('shows the pictures without sending the page address (no referrer)', async () => {
    const user = userEvent.setup();
    const { container } = renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1')] })]);
    await user.click(findButton());
    await screen.findByRole('button', { name: /^Use Match 1/ });
    const image = container.querySelector('.match img');
    expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
    expect(image).toHaveAttribute('src', fakeCandidate('1').previewUrl);
  });

  describe('using a match (C5)', () => {
    it('downloads it, saves it and hands the hash and credit to the form', async () => {
      const user = userEvent.setup();
      const { onFound, all } = renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1')] })]);
      await user.click(findButton());
      await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
      await waitFor(() => expect(onFound).toHaveBeenCalledWith({ hash: 'hash-1', credit: 'Cover: Fake' }));
      expect(all.http.requestBlob).toHaveBeenCalledWith(expect.objectContaining({ url: fakeCandidate('1').pictureUrl }));
      expect(await screen.findByText(/Picture added/)).toBeInTheDocument();
    });

    it('shows "saving" on the match and blocks the others while it downloads', async () => {
      const user = userEvent.setup();
      let finish: (blob: Blob) => void = () => {};
      const requestBlob = vi.fn(() => new Promise<Blob>((resolve) => (finish = resolve)));
      renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1'), fakeCandidate('2')] })], {}, { http: { requestBlob } });
      await user.click(findButton());
      const first = await screen.findByRole('button', { name: /^Use Match 1/ });
      await user.click(first);
      expect(within(first).getByText('Saving…')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Use Match 2/ })).toBeDisabled();
      finish(picture());
      await waitFor(() => expect(screen.getByRole('button', { name: /^Use Match 2/ })).toBeEnabled());
    });

    it.each([
      ['a picture that is too big', new CoverSearchError('too-big'), COVER_PROBLEM_TEXT['too-big']],
      ['no internet', new CoverSearchError('offline'), COVER_PROBLEM_TEXT.offline],
    ])('says why in plain words when %s, and keeps the matches to pick another', async (_case, error, message) => {
      const user = userEvent.setup();
      const requestBlob = vi.fn(async () => {
        throw error;
      });
      const { onFound } = renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1'), fakeCandidate('2')] })], {}, { http: { requestBlob } });
      await user.click(findButton());
      await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(message);
      expect(onFound).not.toHaveBeenCalled();
      expect(screen.getByRole('button', { name: /^Use Match 2/ })).toBeEnabled();
    });

    it('says the device is full when there is no room, not that the picture is bad', async () => {
      const user = userEvent.setup();
      const savePicture = vi.fn(async () => {
        throw Object.assign(new Error('full'), { name: 'QuotaExceededError' });
      });
      renderFinder([createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1')] })], {}, { savePicture });
      await user.click(findButton());
      await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
      expect(await screen.findByRole('alert')).toHaveTextContent(COVER_PROBLEM_TEXT['no-room']);
    });

    it('does not hand over anything when it is closed during the download', async () => {
      const user = userEvent.setup();
      let finish: (blob: Blob) => void = () => {};
      const requestBlob = vi.fn(() => new Promise<Blob>((resolve) => (finish = resolve)));
      const { unmount, onFound, all } = renderFinder(
        [createFakeCoverSource({ name: 'Fake', types: ['Book'], answer: [fakeCandidate('1')] })],
        {},
        { http: { requestBlob } },
      );
      await user.click(findButton());
      await user.click(await screen.findByRole('button', { name: /^Use Match 1/ }));
      unmount();
      finish(picture());
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(onFound).not.toHaveBeenCalled();
      expect(all.savePicture).not.toHaveBeenCalled();
    });
  });
});

describe('coverQueryOf', () => {
  it('takes the first name, the author or artist and the volume of a manga', () => {
    const input = { ...emptyInput('Manga'), names: ['  Berserk ', 'ベルセルク'], creator: ' Kentaro Miura ', volume: '3' };
    expect(coverQueryOf(input)).toEqual({ type: 'Manga', title: 'Berserk', creator: 'Kentaro Miura', volume: 3 });
  });

  it('keeps volume 0 and leaves out a volume that is not a whole number', () => {
    expect(coverQueryOf({ ...emptyInput('Manga'), names: ['A'], volume: '0' }).volume).toBe(0);
    expect(coverQueryOf({ ...emptyInput('Manga'), names: ['A'], volume: '2.5' })).not.toHaveProperty('volume');
    expect(coverQueryOf({ ...emptyInput('Manga'), names: ['A'], volume: 'abc' })).not.toHaveProperty('volume');
    expect(coverQueryOf({ ...emptyInput('Manga'), names: ['A'], volume: '' })).not.toHaveProperty('volume');
  });

  it('leaves out an empty creator, and the volume of anything but a manga', () => {
    const query = coverQueryOf({ ...emptyInput('Book'), names: ['Dune'], creator: '  ', volume: '4' });
    expect(query).toEqual({ type: 'Book', title: 'Dune' });
  });

  it('gives an empty title when no name is typed yet', () => {
    expect(coverQueryOf({ ...emptyInput('CD'), names: [] }).title).toBe('');
  });
});
