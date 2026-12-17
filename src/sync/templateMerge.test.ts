// Rebuilding an own template from its changes (spec T1, T6, T7; decision 117), and the promise that a template's
// changes never turn into an item, also with the item rule that older app versions run.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DELETED, TEMPLATE_ENTITY, type Change } from './change';
import { materialize, materializeTemplate } from './merge';

let n = 0;
/** A template change with a readable stamp: `at` orders them, `dev` breaks ties. */
function tc(field: string, value: unknown, at: number, where: { dev?: string; id?: string } = {}): Change {
  const { dev = 'A', id = 't1' } = where;
  n += 1;
  return { id: `c${n}`, itemId: id, entity: TEMPLATE_ENTITY, field, value, stamp: `${String(at).padStart(15, '0')}:00000:${dev}`, deviceId: dev, seq: n };
}

const made = (at = 1, dev = 'A') => [
  tc('name', 'Shop at night', at, { dev }),
  tc('bg', '#102030', at, { dev }),
  tc('ink', '#f0f0f0', at, { dev }),
  tc('accent', '#c0a060', at, { dev }),
  tc('have', '#d0d0d0', at, { dev }),
  tc('miss', '#e0a0a0', at, { dev }),
  tc('body', 'atkinson', at, { dev }),
  tc('heading', 'cinzel', at, { dev }),
  tc('dim', 70, at, { dev }),
  tc('createdAt', '2026-12-17T10:00:00.000Z', at, { dev }),
];

describe('materializeTemplate', () => {
  it('rebuilds the template that was made', () => {
    expect(materializeTemplate('t1', made())).toEqual({
      id: 't1',
      name: 'Shop at night',
      bg: '#102030',
      ink: '#f0f0f0',
      accent: '#c0a060',
      have: '#d0d0d0',
      miss: '#e0a0a0',
      body: 'atkinson',
      heading: 'cinzel',
      dim: 70,
      createdAt: '2026-12-17T10:00:00.000Z',
    });
  });

  it('T1: keeps both edits of different colours, and the later edit of the same colour', () => {
    const changes = [...made(), tc('accent', '#aa0000', 5, { dev: 'B' }), tc('name', 'Laptop name', 6, { dev: 'A' }), tc('bg', '#111111', 7, { dev: 'A' }), tc('bg', '#222222', 8, { dev: 'B' })];
    expect(materializeTemplate('t1', changes)).toMatchObject({ accent: '#aa0000', name: 'Laptop name', bg: '#222222' });
  });

  it('is gone after its delete marker, and back after a newer "not deleted"', () => {
    expect(materializeTemplate('t1', [...made(), tc(DELETED, true, 5)])).toBeNull();
    expect(materializeTemplate('t1', [...made(), tc(DELETED, true, 5), tc(DELETED, false, 6)])).not.toBeNull();
  });

  it('waits for its making to arrive: an edit alone is not a template', () => {
    expect(materializeTemplate('t1', [tc('accent', '#aa0000', 5, { dev: 'B' })])).toBeNull();
  });

  it('takes the picture away when it is cleared', () => {
    const picture = 'a'.repeat(64);
    expect(materializeTemplate('t1', [...made(), tc('picture', picture, 2)])).toMatchObject({ picture });
    expect(materializeTemplate('t1', [...made(), tc('picture', picture, 2), tc('picture', null, 3)])).not.toHaveProperty('picture');
  });

  it('T6: keeps a detail a newer version added, so syncing through this version never loses it', () => {
    expect(materializeTemplate('t1', [...made(), tc('glow', 'soft', 2)])).toMatchObject({ glow: 'soft' });
  });

  it('ignores item changes and other templates', () => {
    const itemChange: Change = { id: 'x', itemId: 't1', field: 'name', value: 'Not mine', stamp: '000000000000099:00000:A', deviceId: 'A', seq: 99 };
    expect(materializeTemplate('t1', [...made(), itemChange, ...made(9, 'B').map((c) => ({ ...c, itemId: 't2' }))])).toMatchObject({ name: 'Shop at night' });
  });

  it('gives the same template whatever the order, and when changes arrive twice (promise)', async () => {
    const pool = [...made(), tc('accent', '#aa0000', 5, { dev: 'B' }), tc('bg', '#111111', 7, { dev: 'A' }), tc('bg', '#222222', 7, { dev: 'B' }), tc(DELETED, true, 8, { dev: 'A' }), tc(DELETED, false, 9, { dev: 'B' })];
    const expected = materializeTemplate('t1', pool);
    await fc.assert(
      fc.asyncProperty(fc.shuffledSubarray(pool, { minLength: pool.length, maxLength: pool.length }), fc.array(fc.constantFrom(...pool), { maxLength: 6 }), async (order, repeats) => {
        expect(materializeTemplate('t1', [...order, ...repeats])).toEqual(expected);
      }),
      { numRuns: 300 },
    );
  });
});

describe('T7: a template never becomes an item', () => {
  it('the item rule (the same as older app versions run) makes nothing of a template', () => {
    expect(materialize('t1', made())).toBeNull();
  });

  it('the item rule ignores template changes, even ones named like item details', () => {
    const itemMade: Change[] = [
      { id: 'i-a', itemId: 'i1', field: 'type', value: 'Book', stamp: '000000000000001:00000:A', deviceId: 'A', seq: 1 },
      { id: 'i-b', itemId: 'i1', field: 'names', value: ['Dune'], stamp: '000000000000001:00000:A', deviceId: 'A', seq: 2 },
    ];
    const odd = tc('names', ['Hijacked'], 5, { dev: 'B', id: 'i1' });
    expect(materialize('i1', [...itemMade, odd])).toEqual({ id: 'i1', type: 'Book', names: ['Dune'] });
  });

  it('a template never uses the two details that make an item, so older versions can never show one', () => {
    expect(made().map((c) => c.field)).not.toContain('type');
    expect(made().map((c) => c.field)).not.toContain('names');
  });
});
