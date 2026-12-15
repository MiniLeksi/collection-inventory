// Keeps the installed app up to date (bug B-005). The offline helper ("service worker") keeps a copy of the app
// on the device. When a new version is published, the helper downloads it in the background; it now takes over
// at once (skipWaiting + clientsClaim in vite.config.ts) and this file reloads the screen onto it. Before, the
// new version waited until every Shelf window and tab was closed, so an installed app could stay old for weeks.

/** The parts of the browser this needs; tests pass pretend ones. */
export interface UpdateEnv {
  serviceWorker?: Pick<ServiceWorkerContainer, 'controller' | 'register' | 'addEventListener'>;
  document: Pick<Document, 'visibilityState' | 'addEventListener' | 'querySelectorAll'>;
  reload: () => void;
  every: (fn: () => void, ms: number) => void;
}

/** How often an open window checks for a new version. */
export const CHECK_EVERY_MS = 60 * 60 * 1000;

/** True when nothing typed would be lost: no text field holds anything (the search box doesn't count). */
export function safeToReload(document: Pick<Document, 'querySelectorAll'>): boolean {
  const fields = document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=search]):not([type=radio]):not([type=checkbox]):not([type=file]), textarea');
  return [...fields].every((field) => field.value === '');
}

export function keepUpToDate(env: UpdateEnv): void {
  const sw = env.serviceWorker;
  if (!sw) return;
  // Which version runs this screen. On the very first visit there is none yet: when the first one takes over,
  // the screen already shows it, so there is nothing to reload. Every later takeover is a new version.
  let current = sw.controller;
  let pending = false;
  const reloadWhenSafe = () => {
    if (safeToReload(env.document)) env.reload();
    else pending = true; // the owner is typing: wait until they switch away from the app
  };
  sw.addEventListener('controllerchange', () => {
    const wasRunning = current !== null;
    current = sw.controller;
    if (wasRunning) reloadWhenSafe();
  });
  void sw
    .register('./sw.js', { scope: './' })
    .then((registration) => {
      const check = () => void registration.update().catch(() => {}); // offline: try again later
      env.every(check, CHECK_EVERY_MS);
      env.document.addEventListener('visibilitychange', () => {
        if (env.document.visibilityState === 'visible') check();
        else if (pending) env.reload();
      });
    })
    .catch(() => {}); // no offline copy (private window, blocked): the app still works online
}
