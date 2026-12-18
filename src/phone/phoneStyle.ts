// The template, text size and picture size the phone is drawn with, as CSS variables on its root element.
// The template in use comes from this device's choice (phoneLook.ts); Crypt when that one is gone (spec T4).
import type { CSSProperties } from 'react';
import { resolveTemplate, shownLook, type BODY_FONTS, type HEADING_FONTS, type Template } from '../domain/template';
import { contrast, withAlpha } from '../looks/contrast';
import { BODY_FONT_CHOICES, HEADING_FONT_CHOICES } from '../looks/phoneFonts';
import type { PhoneLook } from '../looks/phoneLook';
import { derivePalette, fieldColor, READY_TEMPLATES, type Palette } from '../looks/phoneTheme';

const PICTURE_PX = { big: 64, small: 44, off: 0 } as const;
/** Large words and outlines can be told apart from the background from here up. */
const VISIBLE = 3;

export interface AppliedLook {
  palette: Palette;
  body: (typeof BODY_FONTS)[number];
  heading: (typeof HEADING_FONTS)[number];
  /** Hash of the background picture in the photo store. */
  picture?: string;
  dim: number;
}

export function appliedLook(choice: string, shown: readonly Template[]): AppliedLook {
  const found = resolveTemplate(choice, shown);
  if (found.kind === 'ready') return { palette: READY_TEMPLATES[found.id].palette, body: 'alegreya', heading: 'grenze', dim: 0 };
  const look = shownLook(found.template);
  return {
    palette: derivePalette(look),
    body: look.body as AppliedLook['body'],
    heading: look.heading as AppliedLook['heading'],
    picture: look.picture,
    dim: look.dim,
  };
}

/** The picture behind everything, with the background colour over it at the chosen strength. */
function backgroundImage(applied: AppliedLook, pictureUrl: string | undefined): string {
  if (!applied.picture || !pictureUrl) return 'none';
  const veil = withAlpha(applied.palette.bg, applied.dim / 100);
  return `linear-gradient(${veil}, ${veil}), url("${pictureUrl}")`;
}

export function lookStyle(look: PhoneLook, applied: AppliedLook, pictureUrl?: string): CSSProperties {
  const p = applied.palette;
  const body = BODY_FONT_CHOICES[applied.body].stack;
  return {
    '--ph-bg': p.bg,
    '--ph-card': p.card,
    '--ph-bar': p.bar,
    '--ph-ink': p.ink,
    '--ph-soft': p.soft,
    '--ph-line': p.line,
    '--ph-have': p.have,
    '--ph-on-have': p.haveInk,
    '--ph-miss': p.miss,
    '--ph-miss-bg': p.missBg,
    // The accent marks the current page and where the keyboard is: never let it vanish into the background.
    '--ph-accent': contrast(p.accent, p.bg) >= VISIBLE ? p.accent : p.ink,
    '--ph-field': fieldColor(p),
    '--ph-font-body': body,
    '--ph-font-head': HEADING_FONT_CHOICES[applied.heading].stack || body,
    '--ph-image': backgroundImage(applied, pictureUrl),
    '--ph-zoom': look.zoom / 100,
    '--ph-pic': `${PICTURE_PX[look.pictures]}px`,
  } as CSSProperties;
}
