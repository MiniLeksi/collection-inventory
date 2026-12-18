// The rules of own templates (spec T2, T3, T4, T6; decision 117), with no database: the limit of six, the choice that
// falls back, checking an edit, and showing a template made by a newer or damaged app without losing what it stored.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import {
  BUILT_IN_TEMPLATES,
  checkTemplatePatch,
  DEFAULT_TEMPLATE,
  newTemplateName,
  OWN_TEMPLATE_LIMIT,
  resolveTemplate,
  shownLook,
  splitByLimit,
  TemplateError,
  type Template,
} from './template';

const template = (id: string, createdAt: string, extra: Partial<Template> = {}): Template => ({
  id,
  name: `Look ${id}`,
  bg: '#102030',
  ink: '#f0f0f0',
  accent: '#c0a060',
  have: '#d0d0d0',
  miss: '#e0a0a0',
  body: 'atkinson',
  heading: 'cinzel',
  dim: 70,
  createdAt,
  ...extra,
});

const day = (n: number) => `2026-12-${String(n).padStart(2, '0')}T10:00:00.000Z`;

describe('T2 six own templates at most', () => {
  it('is six', () => {
    expect(OWN_TEMPLATE_LIMIT).toBe(6);
  });

  it('shows all of them when there are six or fewer, oldest first', () => {
    const all = [template('b', day(3)), template('a', day(1)), template('c', day(2))];
    const { shown, waiting } = splitByLimit(all);
    expect(shown.map((t) => t.id)).toEqual(['a', 'c', 'b']);
    expect(waiting).toEqual([]);
  });

  it('after a merge of seven, shows the six oldest and keeps the seventh waiting, never deleted', () => {
    const all = [1, 2, 3, 4, 5, 6, 7].map((n) => template(`t${n}`, day(8 - n))); // t7 is the oldest
    const { shown, waiting } = splitByLimit(all);
    expect(shown.map((t) => t.id)).toEqual(['t7', 't6', 't5', 't4', 't3', 't2']);
    expect(waiting.map((t) => t.id)).toEqual(['t1']);
  });

  it('breaks a tie of the same time by id, so every device shows the same six', () => {
    const all = ['g', 'f', 'e', 'd', 'c', 'b', 'a'].map((id) => template(id, day(1)));
    expect(splitByLimit(all).shown.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
    expect(splitByLimit([...all].reverse()).shown.map((t) => t.id)).toEqual(['a', 'b', 'c', 'd', 'e', 'f']);
  });

  it('given any templates in any order, every device shows the same ones and loses none (promise)', async () => {
    const templates = fc.uniqueArray(
      fc.record({ id: fc.string({ minLength: 1, maxLength: 6 }), at: fc.integer({ min: 1, max: 28 }) }).map(({ id, at }) => template(id, day(at))),
      { selector: (t) => t.id, maxLength: 12 },
    );
    await fc.assert(
      fc.asyncProperty(
        templates.chain((all) => fc.tuple(fc.constant(all), fc.shuffledSubarray(all, { minLength: all.length, maxLength: all.length }))),
        async ([all, shuffled]) => {
        const one = splitByLimit(all);
        const other = splitByLimit(shuffled);
        expect(other.shown.map((t) => t.id)).toEqual(one.shown.map((t) => t.id));
        expect(one.shown.length).toBe(Math.min(all.length, OWN_TEMPLATE_LIMIT));
        expect([...one.shown, ...one.waiting].map((t) => t.id).sort()).toEqual(all.map((t) => t.id).sort());
        },
      ),
      { numRuns: 300 },
    );
  });

  it('names a new template after how many there are', () => {
    expect(newTemplateName(0)).toBe('My look 1');
    expect(newTemplateName(5)).toBe('My look 6');
    expect(newTemplateName(2, ['My look 2', 'My look 3'])).toBe('My look 4');
  });
});

describe('T3 and T4 the choice falls back', () => {
  const shown = [template('mine', day(1))];

  it('finds a ready template', () => {
    expect(BUILT_IN_TEMPLATES).toHaveLength(8);
    expect(resolveTemplate('parchment', shown)).toEqual({ kind: 'ready', id: 'parchment' });
  });

  it('finds an own template', () => {
    expect(resolveTemplate('mine', shown)).toEqual({ kind: 'own', template: shown[0] });
  });

  it.each([
    ['deleted on another device', 'gone'],
    ['nonsense', 'pink'],
    ['empty', ''],
    ['a name of the object prototype', '__proto__'],
    ['a name of the object prototype', 'toString'],
  ])('falls back to Crypt when the choice is %s', (_case, id) => {
    expect(DEFAULT_TEMPLATE).toBe('crypt');
    expect(resolveTemplate(id, shown)).toEqual({ kind: 'ready', id: 'crypt' });
  });

  it('falls back when the chosen own template is waiting over the limit (only the shown ones count)', () => {
    expect(resolveTemplate('waiting-one', shown)).toEqual({ kind: 'ready', id: 'crypt' });
  });
});

describe('T6 checking an edit', () => {
  it('keeps a good edit, with colours in lower case', () => {
    expect(checkTemplatePatch({ bg: '#A0B0C0', body: 'literata', heading: 'same', dim: 40 })).toEqual({ bg: '#a0b0c0', body: 'literata', heading: 'same', dim: 40 });
  });

  it.each(['blue', '#fff', '#12345g', '', '#1234567', ' #123456'])('refuses the colour "%s" in plain words', (colour) => {
    expect(() => checkTemplatePatch({ ink: colour })).toThrow(TemplateError);
    expect(() => checkTemplatePatch({ ink: colour })).toThrow('Pick a colour from the colour picker.');
  });

  it.each([
    ['body', 'comic-sans'],
    ['heading', 'papyrus'],
  ] as const)('refuses an unknown %s font', (key, font) => {
    expect(() => checkTemplatePatch({ [key]: font })).toThrow(TemplateError);
  });

  it.each([
    ['  Shop at night  ', 'Shop at night'],
    ['', 'My look'],
    ['   ', 'My look'],
    ['x'.repeat(40), 'x'.repeat(30)],
    ['🦇'.repeat(31), '🦇'.repeat(30)],
  ])('tidies the name "%s"', (name, expected) => {
    expect(checkTemplatePatch({ name })).toEqual({ name: expected });
  });

  it.each([
    [-5, 0],
    [0, 0],
    [44.6, 45],
    [90, 90],
    [120, 90],
    [Number.NaN, 0],
  ])('keeps the darkening %s as %s', (dim, expected) => {
    expect(checkTemplatePatch({ dim })).toEqual({ dim: expected });
  });

  it('can take the picture away', () => {
    expect(checkTemplatePatch({ picture: undefined })).toEqual({ picture: undefined });
  });

  it('refuses a picture that is not a photo hash', () => {
    expect(() => checkTemplatePatch({ picture: '../../etc' })).toThrow(TemplateError);
  });
});

describe('T6 showing a template a newer or damaged app made', () => {
  it('shows a known template as it is', () => {
    const own = template('a', day(1), { picture: 'f'.repeat(64) });
    expect(shownLook(own)).toEqual({
      name: 'Look a',
      bg: '#102030',
      ink: '#f0f0f0',
      accent: '#c0a060',
      have: '#d0d0d0',
      miss: '#e0a0a0',
      body: 'atkinson',
      heading: 'cinzel',
      picture: 'f'.repeat(64),
      dim: 70,
    });
  });

  it('uses the standard font and Crypt colour for what it does not know, without changing the template', () => {
    const odd = template('a', day(1), { body: 'future-font', heading: 42 as unknown as string, bg: 'blue', dim: 500, name: '' });
    const before = structuredClone(odd);
    const look = shownLook(odd);
    expect(look.body).toBe('alegreya');
    expect(look.heading).toBe('grenze');
    expect(look.bg).toBe('#0f0d10');
    expect(look.dim).toBe(90);
    expect(look.name).toBe('My look');
    expect(odd).toEqual(before);
  });

  it('never crashes on anything stored (promise)', async () => {
    await fc.assert(
      fc.asyncProperty(fc.dictionary(fc.string(), fc.anything()), async (raw) => {
        const look = shownLook({ ...raw, id: 'x', createdAt: day(1) } as unknown as Template);
        expect(look.bg).toMatch(/^#[0-9a-f]{6}$/);
        expect(look.dim).toBeGreaterThanOrEqual(0);
        expect(look.dim).toBeLessThanOrEqual(90);
        expect(typeof look.name).toBe('string');
      }),
      { numRuns: 500 },
    );
  });
});
