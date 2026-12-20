// The Carpentry panel keeps the room's own dark look in every theme (design.md, package P7b, spec W13), so its text
// colours are checked here against the grounds they are written on: 4.5:1 or more (WCAG), also the ones axe cannot
// measure because the tile's ground is a glow.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { contrast } from '../../looks/contrast';

const tokens = readFileSync('src/styles/tokens.css', 'utf8');
const colour = (name: string) => {
  const found = new RegExp(`--${name}:\\s*(#[0-9a-f]{6});`, 'i').exec(tokens);
  if (!found) throw new Error(`No colour --${name} in tokens.css`);
  return found[1]!;
};

/** Each text colour with every ground it is written on. */
const PAIRS: ReadonlyArray<[string, readonly string[]]> = [
  ['room-panel-text', ['room-panel', 'room-row', 'room-off', 'room-tile', 'room-tile-glow', 'room-field']],
  ['room-panel-muted', ['room-panel', 'room-row']],
  ['room-panel', ['room-panel-text']], // the chosen one of a few: dark on bone
  ['room-wish-text', ['room-wish']],
];

describe('W13 the panel’s colours', () => {
  it.each(PAIRS)('--%s reads on its grounds', (text, grounds) => {
    for (const ground of grounds) expect({ ground, ratio: contrast(colour(text), colour(ground)) >= 4.5 }).toEqual({ ground, ratio: true });
  });
});
