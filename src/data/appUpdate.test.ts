// B-005: a new version must take over the open app by itself, without the owner closing every window.
import { describe, expect, it, vi } from 'vitest';
import { keepUpToDate, safeToReload, type UpdateEnv } from './appUpdate';

function setup({ hasController = true, typed = '' } = {}) {
  const swListeners: Record<string, () => void> = {};
  const docListeners: Record<string, () => void> = {};
  const registration = { update: vi.fn(async () => undefined) };
  const doc = document.implementation.createHTMLDocument();
  doc.body.innerHTML = `<input type="search" value="naruto"><input id="name" value="${typed}">`;
  const env = {
    serviceWorker: {
      controller: hasController ? ({} as ServiceWorker) : null,
      register: vi.fn(async () => registration as unknown as ServiceWorkerRegistration),
      addEventListener: (type: string, fn: () => void) => (swListeners[type] = fn),
    },
    document: {
      visibilityState: 'visible' as DocumentVisibilityState,
      addEventListener: (type: string, fn: () => void) => (docListeners[type] = fn),
      querySelectorAll: doc.querySelectorAll.bind(doc),
    },
    reload: vi.fn(),
    every: vi.fn(),
  };
  keepUpToDate(env as unknown as UpdateEnv);
  return { env, swListeners, docListeners, registration };
}

describe('keepUpToDate (B-005)', () => {
  it('reloads onto the new version as soon as it takes over', async () => {
    const { env, swListeners } = setup();
    await vi.waitFor(() => expect(env.serviceWorker.register).toHaveBeenCalledWith('./sw.js', { scope: './' }));
    swListeners.controllerchange!();
    expect(env.reload).toHaveBeenCalledTimes(1);
  });

  it('on the very first visit, does not reload when the first version takes over, but does for the next one', () => {
    const { env, swListeners } = setup({ hasController: false });
    (env.serviceWorker as { controller: unknown }).controller = { first: true };
    swListeners.controllerchange!();
    expect(env.reload).not.toHaveBeenCalled();
    (env.serviceWorker as { controller: unknown }).controller = { second: true };
    swListeners.controllerchange!();
    expect(env.reload).toHaveBeenCalledTimes(1);
  });

  it('waits while something is typed, and reloads when the owner switches away', async () => {
    const { env, swListeners, docListeners } = setup({ typed: 'Jujutsu' });
    swListeners.controllerchange!();
    expect(env.reload).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(docListeners.visibilitychange).toBeDefined());
    env.document.visibilityState = 'hidden';
    docListeners.visibilitychange!();
    expect(env.reload).toHaveBeenCalledTimes(1);
  });

  it('checks for a new version every hour and when the app comes back to the front', async () => {
    const { env, docListeners, registration } = setup();
    await vi.waitFor(() => expect(env.every).toHaveBeenCalledWith(expect.any(Function), 60 * 60 * 1000));
    docListeners.visibilitychange!();
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it('the search box does not count as typing', () => {
    const doc = document.implementation.createHTMLDocument();
    doc.body.innerHTML = '<input type="search" value="x"><input type="radio" value="Owned">';
    expect(safeToReload(doc)).toBe(true);
  });
});
