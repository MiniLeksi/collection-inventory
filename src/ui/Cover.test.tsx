// B-004: a long list must not read every photo at once; a cover's photo loads when its card comes near the screen.
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { savePhoto } from '../data/photos';
import { createItem, emptyInput } from '../domain/item';
import { Cover } from './Cover';
import { DbContext } from './DbContext';

let db: CollectionDb;
let observers: { callback: IntersectionObserverCallback; target?: Element }[];
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        observers.push({ callback });
      }
      observe(target: Element) {
        observers[observers.length - 1]!.target = target;
      }
      disconnect() {}
    },
  );
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

describe('Cover (B-004)', () => {
  it('shows the drawn cover until the card comes near the screen, then loads the photo', async () => {
    const hash = await savePhoto(db, { type: 'image/jpeg', data: new Uint8Array([1, 2, 3]).buffer });
    const item = createItem({ ...emptyInput('Funko Pop'), names: ['Pochita'], photos: [hash] }, new Date(), 'p1');
    const load = vi.spyOn(db.photos, 'get');
    const { container } = render(
      <DbContext.Provider value={db}>
        <Cover item={item} />
      </DbContext.Provider>,
    );
    await new Promise((r) => setTimeout(r, 50));
    expect(load).not.toHaveBeenCalled();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText('POP')).toBeInTheDocument();

    const { callback, target } = observers[0]!;
    callback([{ isIntersecting: true, target } as IntersectionObserverEntry], {} as IntersectionObserver);
    await vi.waitFor(() => expect(container.querySelector('img.cover--photo')).not.toBeNull());
  });

  it('loads the big cover in the details at once', async () => {
    const hash = await savePhoto(db, { type: 'image/jpeg', data: new Uint8Array([4]).buffer });
    const item = createItem({ ...emptyInput('Funko Pop'), names: ['Pochita'], photos: [hash] }, new Date(), 'p1');
    const { container } = render(
      <DbContext.Provider value={db}>
        <Cover item={item} large />
      </DbContext.Provider>,
    );
    await vi.waitFor(() => expect(container.querySelector('img.cover--photo')).not.toBeNull());
  });
});

describe('Cover: volume 0 (decision 66)', () => {
  it('a drawn manga cover shows 00 for volume 0, not 1', () => {
    const item = createItem({ ...emptyInput('Manga'), names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '0' }, new Date(), 'v0');
    render(
      <DbContext.Provider value={db}>
        <Cover item={item} />
      </DbContext.Provider>,
    );
    expect(screen.getByText('00')).toBeInTheDocument();
  });
});
