import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast, mix } from './contrast';
import { COLOR_TOKENS, OUTLINE_PAIRS, STYLE_TOKENS, TEXT_PAIRS, THEME_LIST, THEMES, VEIL_OPACITY, type Theme } from './themes';

/** The page as it can look: the plain background, or a picture (worst cases pure black and pure white) under the veil. */
const pages = (t: Theme) => [
  { label: 'background', color: t.colors['c-bg'] },
  { label: 'black picture under the veil', color: mix(t.colors['c-bg'], '#000000', VEIL_OPACITY) },
  { label: 'white picture under the veil', color: mix(t.colors['c-bg'], '#ffffff', VEIL_OPACITY) },
];

function failures(t: Theme, pairs: typeof TEXT_PAIRS, min: number): string[] {
  const out: string[] = [];
  for (const [fg, bg] of pairs) {
    const backs = bg === 'page' ? pages(t) : [{ label: bg, color: t.colors[bg] }];
    for (const back of backs) {
      const ratio = contrast(t.colors[fg], back.color);
      if (ratio < min) out.push(`${fg} on ${back.label}: ${ratio.toFixed(2)}`);
    }
  }
  return out;
}

describe('themes (F9)', () => {
  it('has at least 5 themes, each setting every token', () => {
    expect(THEME_LIST.length).toBeGreaterThanOrEqual(5);
    for (const t of THEME_LIST) {
      expect(Object.keys(t.colors).sort()).toEqual([...COLOR_TOKENS].sort());
      expect(Object.keys(t.styles).sort()).toEqual([...STYLE_TOKENS].sort());
    }
  });

  it.each(THEME_LIST.map((t) => [t.name, t] as const))('%s: every text keeps at least 4.5:1 contrast, also over a background picture', (_, t) => {
    expect(failures(t, TEXT_PAIRS, 4.5)).toEqual([]);
    expect(failures(t, OUTLINE_PAIRS, 3)).toEqual([]);
  });

  it('Clean Shelf in themes.ts matches tokens.css, so the first paint is the same theme', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    const t = THEMES['clean-shelf'];
    for (const [token, value] of [...Object.entries(t.colors), ...Object.entries(t.styles)]) {
      const m = new RegExp(`--${token}:\\s*([^;]+);`).exec(css);
      expect(m?.[1]?.trim(), `--${token} in tokens.css`).toBe(value);
    }
  });
});
