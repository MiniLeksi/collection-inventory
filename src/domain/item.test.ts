import { describe, expect, it } from 'vitest';
import {
  createItem,
  createManga,
  displayTitle,
  emptyInput,
  formatPrice,
  inputFromItem,
  itemPatch,
  nextVolumeInput,
  parsePrice,
  statusLabel,
  subtitle,
  validateItem,
  type ItemInput,
} from './item';

const now = new Date('2026-12-15T10:00:00.000Z');
const input = (patch: Partial<ItemInput>): ItemInput => ({ ...emptyInput('Manga'), ...patch });

describe('validateItem: required fields per type (spec section 2, decision 3)', () => {
  it('accepts a complete manga', () => {
    expect(validateItem(input({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1' }))).toEqual({});
  });

  it.each([
    ['Manga', { name: 'Please enter a name.', creator: 'Please enter the author.' }],
    ['Book', { name: 'Please enter a name.', creator: 'Please enter the author.' }],
    ['CD', { name: 'Please enter a name.', creator: 'Please enter the artist.' }],
    ['Figure', { name: 'Please enter a name.' }],
    ['Funko Pop', { name: 'Please enter a name.' }],
  ] as const)('%s: says what is missing', (type, errors) => {
    expect(validateItem({ ...emptyInput(type), names: ['  '] })).toEqual(errors);
  });

  it('allows an empty volume, because one-shots have none (decision 21)', () => {
    expect(validateItem(input({ names: ['Goodbye, Eri'], creator: 'Tatsuki Fujimoto' }))).toEqual({});
  });

  it.each(['-3', '2.5', 'seven', '01'])('rejects the volume "%s"', (volume) => {
    expect(validateItem(input({ names: ['X'], creator: 'Y', volume }))).toEqual({ volume: 'Volume must be a whole number, 0 or more.' });
  });

  it.each(['0', '1', '120'])('accepts the volume "%s" (volume 0 exists, decision 66)', (volume) => {
    expect(validateItem(input({ names: ['X'], creator: 'Y', volume }))).toEqual({});
  });

  it.each(['20', '19999', 'soon'])('rejects the year "%s"', (year) => {
    expect(validateItem({ ...emptyInput('CD'), names: ['Stray Sheep'], creator: 'Kenshi Yonezu', year })).toEqual({
      year: 'Year must have 4 digits, like 2020.',
    });
  });

  it.each(['-1', 'cheap', '12,345'])('rejects the price "%s"', (price) => {
    expect(validateItem(input({ names: ['X'], creator: 'Y', price }))).toEqual({ price: 'Price must be a number, like 12 or 9,99.' });
  });
});

describe('parsePrice and formatPrice (decision 35)', () => {
  it.each([
    ['12', 12],
    ['9,99', 9.99],
    ['9.99', 9.99],
    [' 14,5 ', 14.5],
    ['0', 0],
  ])('reads "%s" as %s', (text, value) => {
    expect(parsePrice(text)).toBe(value);
  });

  it('shows euros with a comma and drops ",00"', () => {
    expect(formatPrice(12)).toBe('12 €');
    expect(formatPrice(9.99)).toBe('9,99 €');
    expect(formatPrice(14.5)).toBe('14,50 €');
  });
});

describe('createItem', () => {
  it('builds an item with trimmed text, only the fields its type has, and no empty fields', () => {
    const item = createItem(
      {
        ...emptyInput('Funko Pop'),
        names: [' Pochita ', '', ' Chainsaw Devil '],
        creator: 'ignored for Funko Pops',
        series: ' Chainsaw Man ',
        number: ' 1677 ',
        publisher: 'Funko',
        status: 'Wishlist',
        price: '15',
        photos: ['hash-1'],
      },
      now,
      'p1',
    );
    expect(item).toEqual({
      id: 'p1',
      type: 'Funko Pop',
      names: ['Pochita', 'Chainsaw Devil'],
      series: 'Chainsaw Man',
      number: '1677',
      publisher: 'Funko',
      status: 'Wishlist',
      price: 15,
      photos: ['hash-1'],
      createdAt: '2026-12-15T10:00:00.000Z',
      updatedAt: '2026-12-15T10:00:00.000Z',
    });
  });

  it('keeps the slice 1 shape for a plain manga (createManga still works)', () => {
    expect(createManga({ name: '  Jujutsu Kaisen ', author: ' Gege Akutami ', volume: ' 7 ' }, now, 'id-1')).toEqual({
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

  it('refuses input that does not validate, so bad data never reaches the database', () => {
    expect(() => createItem(input({ names: [''] }), now, 'x')).toThrow('Invalid item input');
  });
});

describe('editing', () => {
  const item = createItem(
    input({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1', edition: 'Limited', price: '9,99' }),
    now,
    'j1',
  );

  it('turns an item back into form text', () => {
    expect(inputFromItem(item)).toMatchObject({ names: ['Jujutsu Kaisen'], creator: 'Gege Akutami', volume: '1', edition: 'Limited', price: '9,99' });
  });

  it('itemPatch holds only what changed, so edits on two devices merge per field (ADR 0006)', () => {
    const edited = { ...inputFromItem(item), volume: '2', edition: '' };
    expect(itemPatch(item, edited)).toEqual({ volume: 2, edition: undefined });
  });

  it('itemPatch is empty when nothing changed', () => {
    expect(itemPatch(item, inputFromItem(item))).toEqual({});
  });
});

describe('nextVolumeInput (decision 38)', () => {
  it('keeps name, author and publisher, adds 1 to the volume, and clears the rest', () => {
    const saved = input({ names: ['Jujutsu Kaisen', 'JJK'], creator: 'Gege Akutami', publisher: 'Viz', volume: '7', price: '9', photos: ['h'] });
    expect(nextVolumeInput(saved)).toEqual({ ...emptyInput('Manga'), names: ['Jujutsu Kaisen', 'JJK'], creator: 'Gege Akutami', publisher: 'Viz', volume: '8' });
  });
});

describe('what the screens show', () => {
  it('displayTitle adds the volume for manga only', () => {
    expect(displayTitle(createManga({ name: 'Chainsaw Man', author: 'T', volume: '1' }, now, 'a'))).toBe('Chainsaw Man, vol. 1');
    expect(displayTitle(createManga({ name: 'Goodbye, Eri', author: 'T', volume: '' }, now, 'b'))).toBe('Goodbye, Eri');
    expect(displayTitle(createManga({ name: 'Jujutsu Kaisen', author: 'T', volume: '0' }, now, 'c'))).toBe('Jujutsu Kaisen, vol. 0');
    expect(createManga({ name: 'Jujutsu Kaisen', author: 'T', volume: '0' }, now, 'd').volume).toBe(0);
  });

  it('statusLabel gives the shop-check answer (F13)', () => {
    const base = createItem(input({ names: ['X'], creator: 'Y' }), now, 'x');
    expect(statusLabel(base)).toBe('Owned');
    expect(statusLabel({ ...base, status: 'Wishlist', price: 12 })).toBe('On wishlist · max 12 €');
    expect(statusLabel({ ...base, status: 'Wishlist' })).toBe('On wishlist');
  });

  it('subtitle shows edition, then creator or series', () => {
    const figure = createItem({ ...emptyInput('Figure'), names: ['Satoru Gojo'], series: 'Jujutsu Kaisen', edition: 'Limited' }, now, 'g');
    expect(subtitle(figure)).toBe('Limited edition · Jujutsu Kaisen');
  });
});
