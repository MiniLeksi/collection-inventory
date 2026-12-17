// The colours, text size and picture size the phone is drawn with, as CSS variables on its root element.
// Colours are Crypt's until the template screens arrive (package P3b); size and pictures come from the saved choice.
import type { CSSProperties } from 'react';
import { FALLBACK_COLORS } from '../domain/template';
import type { PhoneLook } from '../looks/phoneLook';

const PICTURE_PX = { big: 64, small: 44, off: 0 } as const;

export function lookStyle(look: PhoneLook): CSSProperties {
  return {
    '--ph-bg': FALLBACK_COLORS.bg,
    '--ph-ink': FALLBACK_COLORS.ink,
    '--ph-accent': FALLBACK_COLORS.accent,
    '--ph-have': FALLBACK_COLORS.have,
    '--ph-miss': FALLBACK_COLORS.miss,
    '--ph-zoom': look.zoom / 100,
    '--ph-pic': `${PICTURE_PX[look.pictures]}px`,
  } as CSSProperties;
}
