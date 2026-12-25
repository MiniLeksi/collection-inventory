// What the phone's first page says before anything is typed (spec P1): how much is on this phone, so an empty phone is
// never mistaken for a full one that only waits for a search.
import { describe, expect, it } from 'vitest';
import type { SyncStatus } from '../sync/controller';
import { startWords } from './phoneStart';

const idle: SyncStatus = { kind: 'idle', lastSyncedAt: '2026-12-25T10:00:00.000Z' };

describe('startWords', () => {
  it('says how many things are here and where to look through them', () => {
    expect(startWords(312, idle)).toEqual(['Type a title, author, artist, character or anime. Typos are fine.', '312 things are on this phone. To look through them, press Books, CDs or Figures at the bottom.']);
    expect(startWords(1, idle)[1]).toBe('1 thing is on this phone. To look through it, press Books, CDs or Figures at the bottom.');
  });
  it('an empty phone says why, for each way sync can be', () => {
    expect(startWords(0, { kind: 'off' })).toEqual(['Nothing is on this phone yet.', 'Open Settings and connect Dropbox. Your things then come from the laptop.']);
    expect(startWords(0, { kind: 'syncing' })).toEqual(['Nothing is on this phone yet.', 'Your things are on their way from Dropbox…']);
    expect(startWords(0, { kind: 'offline' })[1]).toBe('There is no internet now. Your things come as soon as there is.');
    expect(startWords(0, { kind: 'error', message: 'x', needsConnect: false })[1]).toBe('Dropbox has a problem: x');
    expect(startWords(0, idle)[1]).toBe('Dropbox works, but it holds nothing for this phone. On the laptop, open Nevermore, look in Settings that Dropbox is connected with the same account, and wait until it says Synced.');
  });
});
