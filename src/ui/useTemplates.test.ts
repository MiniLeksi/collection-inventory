// The templates as a screen uses them, against a real (in-memory) database: the order of edits and pictures, and
// the words for what goes wrong (spec P6, T2, T4).
import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollectionDb } from '../data/db';
import { addTemplate, listTemplates, removeTemplate } from '../data/templatesRepo';
import type { TemplateLook } from '../domain/template';
import { useTemplates } from './useTemplates';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const look: TemplateLook = { bg: '#140e09', ink: '#f0e2c8', accent: '#f2b65e', have: '#e3c48f', miss: '#f2b49a', body: 'alegreya', heading: 'grenze', dim: 70 };
const picture = () => new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
const stored = async () => (await listTemplates(db)).shown[0]!;

async function screen() {
  const onSaved = vi.fn();
  const hook = renderHook(() => useTemplates(db, 1, onSaved));
  await waitFor(() => expect(hook.result.current.shown.length).toBeGreaterThanOrEqual(0));
  return { ...hook, onSaved };
}

async function withOne(extra: Partial<TemplateLook> = {}) {
  await addTemplate(db, { ...look, ...extra });
  const s = await screen();
  await waitFor(() => expect(s.result.current.shown).toHaveLength(1));
  return s;
}

describe('editing own templates', () => {
  it('shows an edit at once, saves it after a pause, and asks for a sync', async () => {
    const { result, onSaved } = await withOne();
    act(() => result.current.change(result.current.shown[0]!.id, { bg: '#102030' }));
    expect(result.current.shown[0]!.bg).toBe('#102030');
    await waitFor(async () => expect((await stored()).bg).toBe('#102030'), { timeout: 2000 });
    expect(onSaved).toHaveBeenCalled();
  });
  it('saves what is typed when the screen goes away', async () => {
    const { result, unmount } = await withOne();
    act(() => result.current.change(result.current.shown[0]!.id, { name: 'Night' }));
    unmount();
    await waitFor(async () => expect((await stored()).name).toBe('Night'));
  });
  it('keeps a new picture picked right after removing the old one', async () => {
    const { result } = await withOne({ picture: 'a'.repeat(64) });
    const id = result.current.shown[0]!.id;
    act(() => result.current.change(id, { picture: undefined }));
    await act(() => result.current.setPicture(result.current.shown[0]!, picture()));
    await new Promise((done) => setTimeout(done, 700)); // past the pause, so a late "remove" would have struck
    expect((await stored()).picture).toMatch(/^[0-9a-f]{64}$/);
    expect((await stored()).picture).not.toBe('a'.repeat(64));
  });
  it('refuses a seventh in words', async () => {
    for (let n = 0; n < 6; n++) await addTemplate(db, look);
    const { result } = await screen();
    await act(async () => void (await result.current.make(look)));
    expect(result.current.message).toBe('You can keep 6 templates. Delete one first.');
  });
  it('says so when the edited template was deleted on another device', async () => {
    const { result } = await withOne();
    const id = result.current.shown[0]!.id;
    await removeTemplate(db, id);
    act(() => result.current.change(id, { dim: 10 }));
    await waitFor(() => expect(result.current.message).toBe('This template was deleted, maybe on another device.'), { timeout: 2000 });
    await waitFor(() => expect(result.current.shown).toEqual([]));
  });
});
