// The phone templates' colours (spec P6, decisions 103 and 117). The expected values were computed from the approved
// prototype's own code (prototypes/round-4/phlook.js), not from this app's.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BUILT_IN_TEMPLATES, FALLBACK_COLORS, TEMPLATE_COLORS, type TemplateColor } from '../domain/template';
import { contrast } from './contrast';
import { derivePalette, fieldColor, fixedInk, hardToRead, READY_TEMPLATES } from './phoneTheme';

const hex = fc.integer({ min: 0, max: 0xffffff }).map((n) => `#${n.toString(16).padStart(6, '0')}`);
const five = fc.record<Record<TemplateColor, string>>({ bg: hex, ink: hex, accent: hex, have: hex, miss: hex });

describe('the eight ready templates', () => {
  it('are the eight of the design, in order, by name', () => {
    expect(BUILT_IN_TEMPLATES.map((id) => READY_TEMPLATES[id].name)).toEqual(['Crypt', 'Candle', 'Moonlight', 'Absinthe', 'Oxblood', 'Ash', 'Velvet', 'Parchment']);
  });
  it('keep the hand-picked colours of Crypt', () => {
    expect(READY_TEMPLATES.crypt.palette).toEqual({ bg: '#0f0d10', card: '#1c171a', bar: '#151114', ink: '#e4dac6', soft: '#b3a796', line: '#2f292c', have: '#d8cdb8', haveInk: '#141113', miss: '#f0b9a8', missBg: '#4a1a1e', accent: '#f0c987' });
  });
  it('work the rest of Parchment out as the prototype does', () => {
    expect(READY_TEMPLATES.parchment.palette).toEqual({ bg: '#efe6d4', card: '#e1d8c7', bar: '#e8dfcd', ink: '#231b14', soft: '#60584e', line: '#cec6b5', have: '#3a2c20', haveInk: '#efe6d4', miss: '#8e2a1e', missBg: '#cda494', accent: '#7a4a12' });
  });
  it('work Absinthe out as the prototype does', () => {
    expect(READY_TEMPLATES.absinthe.palette).toMatchObject({ card: '#1b211c', bar: '#131915', soft: '#8b9186', line: '#2e342e', missBg: '#594b43' });
  });
  it.each(BUILT_IN_TEMPLATES)('%s is readable: text 7 to 1, soft text, marks and accent 4.5 to 1 (decision 103)', (id) => {
    const p = READY_TEMPLATES[id].palette;
    expect(contrast(p.ink, p.bg)).toBeGreaterThanOrEqual(7);
    for (const color of [p.soft, p.have, p.miss, p.accent]) expect(contrast(color, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.soft, p.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.haveInk, p.have)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.ink, p.missBg)).toBeGreaterThanOrEqual(4.5);
  });
  it('Crypt is the fallback the domain rules show', () => {
    const p = READY_TEMPLATES.crypt.palette;
    expect(TEMPLATE_COLORS.map((key) => p[key])).toEqual(TEMPLATE_COLORS.map((key) => FALLBACK_COLORS[key]));
  });
});

describe('a template of my own', () => {
  it('keeps my five colours and works out the rest (promise)', async () => {
    await fc.assert(
      fc.property(five, (colors) => {
        const p = derivePalette(colors);
        expect(TEMPLATE_COLORS.map((key) => p[key])).toEqual(TEMPLATE_COLORS.map((key) => colors[key]));
        for (const value of Object.values(p)) expect(value).toMatch(/^#[0-9a-f]{6}$/);
      }),
    );
  });
  it('never makes the soft text harder to read than the text itself needs (promise)', async () => {
    await fc.assert(
      fc.property(five, (colors) => {
        const p = derivePalette(colors);
        if (p.soft !== p.ink) expect(Math.min(contrast(p.soft, p.bg), contrast(p.soft, p.card))).toBeGreaterThanOrEqual(4.5);
      }),
    );
  });
  it('puts the mark’s own words in whichever of background or text reads better on it', () => {
    expect(derivePalette({ ...FALLBACK_COLORS, have: '#101010' }).haveInk).toBe(FALLBACK_COLORS.ink);
    expect(derivePalette(FALLBACK_COLORS).haveInk).toBe(FALLBACK_COLORS.bg);
  });
});

describe('the readability warning', () => {
  it('warns under 4.5 to 1 and not above', () => {
    expect(hardToRead('#777777', '#000000')).toBe(false); // 4.69
    expect(hardToRead('#6f6f6f', '#000000')).toBe(true); // 4.17
  });
  it('“Fix the text” gives a readable colour on every background, mid-grey too (promise)', async () => {
    await fc.assert(
      fc.property(hex, (bg) => {
        expect(contrast(fixedInk(bg), bg)).toBeGreaterThanOrEqual(4.5);
      }),
      { numRuns: 500 },
    );
    expect(contrast(fixedInk('#777777'), '#777777')).toBeGreaterThanOrEqual(4.5); // the prototype's two inks both fail here
  });
  it('keeps to the soft white and near-black of the design where they read well', () => {
    expect(fixedInk('#000000')).toBe('#f2ece2');
    expect(fixedInk('#ffffff')).toBe('#16110d');
  });
});

describe('the colour of the typing fields', () => {
  it('goes darker on a dark background and towards the text on a light one', () => {
    expect(fieldColor(READY_TEMPLATES.crypt.palette)).toBe('#080708');
    expect(fieldColor(READY_TEMPLATES.parchment.palette)).toBe('#dfd6c5');
  });
});
