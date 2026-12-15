import { describe, expect, it } from 'vitest';
import { createManga, displayTitle, validateManga } from './item';

describe('validateManga', () => {
  it('accepts a name and an author', () => {
    expect(validateManga({ name: 'Jujutsu Kaisen', author: 'Gege Akutami', volume: '1' })).toEqual({});
  });

  it('requires a name and an author (spec section 2: both mandatory for manga)', () => {
    expect(validateManga({ name: '  ', author: '', volume: '' })).toEqual({
      name: 'Please enter a name.',
      author: 'Please enter the author.',
    });
  });

  it('allows an empty volume, because one-shots have none (decision 21)', () => {
    expect(validateManga({ name: 'Goodbye, Eri', author: 'Tatsuki Fujimoto', volume: '' })).toEqual({});
  });

  it.each(['0', '-3', '2.5', 'seven'])('rejects the volume "%s"', (volume) => {
    expect(validateManga({ name: 'X', author: 'Y', volume })).toEqual({
      volume: 'Volume must be a whole number, 1 or more.',
    });
  });
});

describe('createManga', () => {
  const now = new Date('2026-12-15T10:00:00.000Z');

  it('builds an owned manga item with trimmed text', () => {
    const item = createManga({ name: '  Jujutsu Kaisen ', author: ' Gege Akutami ', volume: ' 7 ' }, now, 'id-1');
    expect(item).toEqual({
      id: 'id-1',
      type: 'Manga',
      names: ['Jujutsu Kaisen'],
      creator: 'Gege Akutami',
      volume: 7,
      status: 'Owned',
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    });
  });

  it('leaves the volume out when it is empty', () => {
    const item = createManga({ name: 'Goodbye, Eri', author: 'Tatsuki Fujimoto', volume: '' }, now, 'id-2');
    expect(item.volume).toBeUndefined();
  });

  it('refuses input that does not validate, so bad data never reaches the database', () => {
    expect(() => createManga({ name: '', author: 'Y', volume: '' }, now, 'id-3')).toThrow('Invalid manga');
  });
});

describe('displayTitle', () => {
  it('adds the volume for manga', () => {
    const item = createManga({ name: 'Chainsaw Man', author: 'Tatsuki Fujimoto', volume: '1' }, new Date(), 'a');
    expect(displayTitle(item)).toBe('Chainsaw Man, vol. 1');
  });

  it('shows just the name when there is no volume', () => {
    const item = createManga({ name: 'Goodbye, Eri', author: 'Tatsuki Fujimoto', volume: '' }, new Date(), 'b');
    expect(displayTitle(item)).toBe('Goodbye, Eri');
  });
});
