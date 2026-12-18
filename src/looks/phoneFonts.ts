// The fonts a phone template can use (decision 103): the words on the buttons and the font stack behind each.
import type { BODY_FONTS, HEADING_FONTS } from '../domain/template';

export const BODY_FONT_CHOICES: Record<(typeof BODY_FONTS)[number], { name: string; stack: string }> = {
  alegreya: { name: 'Alegreya Sans', stack: "'Alegreya Sans', 'Segoe UI', sans-serif" },
  atkinson: { name: 'Atkinson', stack: "'Atkinson Hyperlegible', sans-serif" },
  literata: { name: 'Literata', stack: 'Literata, Georgia, serif' },
  system: { name: 'iPhone font', stack: '-apple-system, system-ui, sans-serif' },
};

export const HEADING_FONT_CHOICES: Record<(typeof HEADING_FONTS)[number], { name: string; stack: string }> = {
  grenze: { name: 'Grenze', stack: 'Grenze, Georgia, serif' },
  fell: { name: 'IM Fell', stack: "'IM Fell English', Georgia, serif" },
  cinzel: { name: 'Cinzel', stack: 'Cinzel, Georgia, serif' },
  same: { name: 'Same as text', stack: '' },
};
