// B-051: things show before their photos are here, so a picture has to appear by itself once it has come.
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { savePhoto } from '../data/photos';
import { DbContext } from './DbContext';
import { usePhotoUrl } from './photoUrl';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: () => 'blob:made', revokeObjectURL: () => undefined }));
});
afterEach(async () => {
  vi.unstubAllGlobals();
  await db.delete();
});

const Picture = ({ hash }: { hash: string }) => <p>{usePhotoUrl(hash) ?? 'no picture'}</p>;
const show = (hash: string) => render(<DbContext.Provider value={db}><Picture hash={hash} /></DbContext.Provider>);
const photo = { type: 'image/jpeg', data: new Uint8Array([4, 2]).buffer };

it('shows a picture that comes after the thing it belongs to', async () => {
  const other = new CollectionDb(`test-${crypto.randomUUID()}`);
  const hash = await savePhoto(other, photo);
  await other.delete();
  show(hash);
  await new Promise((r) => setTimeout(r, 60));
  expect(screen.getByText('no picture')).toBeInTheDocument();
  await savePhoto(db, photo);
  expect(await screen.findByText('blob:made')).toBeInTheDocument();
});

it('shows one that is here already', async () => {
  show(await savePhoto(db, photo));
  expect(await screen.findByText('blob:made')).toBeInTheDocument();
});
