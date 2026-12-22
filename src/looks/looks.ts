// The look settings of this device (F8–F12, decision 50): theme, font, zoom, effects, and whether a background
// picture is set. They are kept in the browser's small "localStorage" so they can be applied before the first
// paint (no flash of the wrong theme). The picture itself is bigger, so it lives in the database (background.ts).
import { withAlpha } from './contrast';
import { THEMES, VEIL_OPACITY, type ThemeId } from './themes';

export type FontId = 'theme' | 'atkinson' | 'bricolage' | 'nunito' | 'rubik' | 'garamond' | 'comic' | 'system';

export interface FontChoice {
  id: FontId;
  name: string;
  note: string;
  /** The CSS font list, or undefined for "use the theme's own fonts". */
  stack?: string;
}

const SANS = "'Segoe UI', system-ui, sans-serif";

/** The fonts the owner can pick (F11, decision 53). All of them ship with the app. */
export const FONTS: FontChoice[] = [
  { id: 'theme', name: "Theme's own", note: 'Each theme picks its fonts' },
  { id: 'atkinson', name: 'Atkinson Hyperlegible', note: 'Easiest to read', stack: `'Atkinson Hyperlegible', ${SANS}` },
  { id: 'bricolage', name: 'Bricolage Grotesque', note: 'Modern', stack: `'Bricolage Grotesque Variable', ${SANS}` },
  { id: 'nunito', name: 'Nunito', note: 'Round and friendly', stack: `'Nunito Variable', ${SANS}` },
  { id: 'rubik', name: 'Rubik', note: 'Soft and bold', stack: `'Rubik Variable', ${SANS}` },
  { id: 'garamond', name: 'EB Garamond', note: 'Like a printed book', stack: "'EB Garamond Variable', Georgia, serif" },
  { id: 'comic', name: 'Comic Neue', note: 'Playful', stack: `'Comic Neue', ${SANS}` },
  { id: 'system', name: "This device's font", note: 'Segoe UI on Windows, San Francisco on iPhone', stack: `system-ui, -apple-system, ${SANS}` },
];

export interface Looks {
  theme: ThemeId;
  font: FontId;
  /** 0.5 to 2 (50 % to 200 %). */
  zoom: number;
  effects: boolean;
  /** True when a background picture is set; the picture is in the database. */
  background: boolean;
}

export const DEFAULT_LOOKS: Looks = { theme: 'clean-shelf', font: 'theme', zoom: 1, effects: true, background: false };

export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 2;
const ZOOM_STEP = 0.1;

/** One zoom step in (+1) or out (−1), or back to 100 % (0). Always a whole number of percent, 50 % to 200 %. */
export function stepZoom(zoom: number, direction: 1 | -1 | 0): number {
  if (direction === 0) return 1;
  const next = Math.round((zoom + direction * ZOOM_STEP) * 10) / 10;
  return Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, next));
}

/** What a key asks of the zoom: Ctrl + in, Ctrl − out, Ctrl 0 back to 100 %; null for any other key. */
export function zoomKey(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'altKey'>): 1 | -1 | 0 | null {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return null;
  if (e.key === '0') return 0;
  if (e.key === '+' || e.key === '=') return 1;
  return e.key === '-' || e.key === '_' ? -1 : null;
}

export const zoomPercent = (zoom: number) => `${Math.round(zoom * 100)} %`;

const KEY = 'shelf-looks';

/** Reads the saved looks; anything missing or damaged falls back to the default, one setting at a time. */
export function loadLooks(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): Looks {
  let raw: Partial<Looks> = {};
  try {
    raw = JSON.parse(storage?.getItem(KEY) ?? '{}') ?? {};
  } catch {
    raw = {};
  }
  const zoom = typeof raw.zoom === 'number' && Number.isFinite(raw.zoom) ? Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(raw.zoom * 10) / 10)) : DEFAULT_LOOKS.zoom;
  return {
    theme: typeof raw.theme === 'string' && raw.theme in THEMES ? raw.theme : DEFAULT_LOOKS.theme,
    font: FONTS.some((f) => f.id === raw.font) ? (raw.font as FontId) : DEFAULT_LOOKS.font,
    zoom,
    effects: typeof raw.effects === 'boolean' ? raw.effects : DEFAULT_LOOKS.effects,
    background: raw.background === true,
  };
}

export function saveLooks(looks: Looks, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(KEY, JSON.stringify(looks));
  } catch {
    // Storage full or blocked (private browsing): the looks still apply until the app closes.
  }
}

/**
 * Puts the looks on the page: the theme's tokens, the font, the zoom, the effects switch, and the colour of the
 * browser's window bar (decision 56). Everything else follows, because components use tokens only.
 */
export function applyLooks(looks: Looks, root: HTMLElement = document.documentElement): void {
  const theme = THEMES[looks.theme];
  for (const [token, value] of [...Object.entries(theme.colors), ...Object.entries(theme.styles)]) root.style.setProperty(`--${token}`, value);
  root.style.setProperty('--c-veil', withAlpha(theme.colors['c-bg'], VEIL_OPACITY));
  root.style.setProperty('--ring', `0 0 0 4px ${withAlpha(theme.colors['c-focus'], 0.2)}`);

  const font = FONTS.find((f) => f.id === looks.font)?.stack;
  if (font) for (const token of ['font-heading', 'font-display', 'font-body']) root.style.setProperty(`--${token}`, font);

  root.style.setProperty('zoom', String(looks.zoom));
  root.style.setProperty('--zoom', String(looks.zoom)); // so screen-height sizes still fit (app.css)
  root.dataset.theme = looks.theme;
  root.dataset.effects = looks.effects ? 'on' : 'off';
  root.style.colorScheme = isDark(looks.theme) ? 'dark' : 'light';

  const doc = root.ownerDocument;
  let meta = doc.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = doc.createElement('meta');
    meta.name = 'theme-color';
    doc.head.append(meta);
  }
  meta.content = theme.colors['c-bg'];
}

/** Dark themes tell the browser, so its own scroll bars and form controls turn dark too. */
export const isDark = (id: ThemeId) => id === 'gothic' || id === 'midnight' || id === 'nightshade';
