// Edits to a template show at once and are saved when the owner pauses, so dragging a colour or a slider records one
// change and not hundreds (spec T1).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Template } from '../domain/template';
import { createDraftSaver } from './templateDrafts';

const template = (id: string, extra: Partial<Template> = {}): Template => ({
  id, name: id, createdAt: '2026-01-01T00:00:00Z', bg: '#000000', ink: '#ffffff', accent: '#ff0000', have: '#00ff00', miss: '#0000ff', body: 'alegreya', heading: 'grenze', dim: 70, ...extra,
});

describe('saving edits', () => {
  const save = vi.fn(async (_id: string, _patch: object) => {});
  const failed = vi.fn();
  const saver = () => createDraftSaver(save, failed, 400);
  beforeEach(() => {
    vi.useFakeTimers();
    save.mockClear();
    failed.mockClear();
  });
  afterEach(() => vi.useRealTimers());

  it('saves once, with everything changed, after a pause', async () => {
    const s = saver();
    for (let dim = 0; dim < 50; dim += 5) s.change('a', { dim });
    s.change('a', { ink: '#eeeeee' });
    await vi.advanceTimersByTimeAsync(399);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('a', { dim: 45, ink: '#eeeeee' });
  });
  it('keeps templates apart', async () => {
    const s = saver();
    s.change('a', { dim: 1 });
    s.change('b', { dim: 2 });
    await vi.advanceTimersByTimeAsync(400);
    expect(save.mock.calls).toEqual([['a', { dim: 1 }], ['b', { dim: 2 }]]);
  });
  it('saves at once when asked (closing the app), and not again later', async () => {
    const s = saver();
    s.change('a', { name: 'Night' });
    await s.flush();
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('saves nothing for a template that was deleted meanwhile', async () => {
    const s = saver();
    s.change('a', { dim: 3 });
    s.drop('a');
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).not.toHaveBeenCalled();
  });
  it('reports a save that failed, once', async () => {
    save.mockRejectedValueOnce(new Error('This template was deleted, maybe on another device.'));
    const s = saver();
    s.change('a', { dim: 3 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(failed).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(1);
  });
  it('shows what is not saved yet on top of what is stored, a removed picture included', () => {
    const s = saver();
    s.change('a', { ink: '#111111', picture: undefined });
    const [a, b] = s.overlay([template('a', { picture: 'x'.repeat(64) }), template('b')]);
    expect(a).toMatchObject({ ink: '#111111' });
    expect(a).not.toHaveProperty('picture');
    expect(b).toEqual(template('b'));
  });
});
