// Own templates: looks for the phone that the owner makes, kept in sync between devices (spec T1 to T8, decisions 105
// and 117). A template stores its values as given, so a value a newer app version wrote survives a trip through this
// one; `shownLook` turns whatever is stored into something safe to show. Screens (P3b) draw it; this has no React.

/** At most this many own templates are shown, also after two devices merge theirs (T2). */
export const OWN_TEMPLATE_LIMIT = 6;

/** The eight ready templates that come with the app; their colours live with the phone's screens (P3b). */
export const BUILT_IN_TEMPLATES = ['crypt', 'candle', 'moon', 'absinthe', 'oxblood', 'ash', 'velvet', 'parchment'] as const;
export type BuiltInTemplate = (typeof BUILT_IN_TEMPLATES)[number];
export const DEFAULT_TEMPLATE: BuiltInTemplate = 'crypt';

export const BODY_FONTS = ['alegreya', 'atkinson', 'literata', 'system'] as const;
export const HEADING_FONTS = ['grenze', 'fell', 'cinzel', 'same'] as const;

/** The five colours everything else is worked out from: background, text, accent, the Have mark, the Missing mark. */
export const TEMPLATE_COLORS = ['bg', 'ink', 'accent', 'have', 'miss'] as const;
export type TemplateColor = (typeof TEMPLATE_COLORS)[number];

/** Crypt's colours: what a damaged or unknown colour is shown as. */
export const FALLBACK_COLORS: Record<TemplateColor, string> = { bg: '#0f0d10', ink: '#e4dac6', accent: '#f0c987', have: '#d8cdb8', miss: '#f0b9a8' };
const MAX_NAME_LETTERS = 30;
const MAX_DIM = 90;
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const PHOTO_HASH = /^[0-9a-f]{64}$/;

/** What a template looks like, without who it is. */
export interface TemplateLook extends Record<TemplateColor, string> {
  body: string;
  heading: string;
  /** Hash of the background picture in the photo store, if it has one. */
  picture?: string;
  /** How much the background picture is darkened, 0 to 90 (%). */
  dim: number;
}

export interface Template extends TemplateLook {
  id: string;
  name: string;
  /** ISO 8601. Orders the templates: the oldest six are the ones shown (T2). */
  createdAt: string;
}

/** A change a screen asks for. Any detail left out stays as it is; `picture: undefined` takes the picture away. */
export type TemplatePatch = Partial<Omit<Template, 'id' | 'createdAt'>>;

/** Something a template can't be; the message is shown to the owner as it is. */
export class TemplateError extends Error {
  override name = 'TemplateError';
}

/** "My look N", N one more than how many there are, or higher still when that name is taken. */
export function newTemplateName(count: number, taken: readonly string[] = []): string {
  let n = count + 1;
  while (taken.includes(`My look ${n}`)) n++;
  return `My look ${n}`;
}

function cutName(name: string): string {
  const letters = [...name.trim()];
  return letters.length ? letters.slice(0, MAX_NAME_LETTERS).join('') : 'My look';
}

function clampDim(value: unknown): number {
  const dim = Math.round(Number(value));
  return Number.isFinite(dim) ? Math.min(MAX_DIM, Math.max(0, dim)) : 0;
}

const isOneOf = (list: readonly string[], value: unknown): value is string => typeof value === 'string' && list.includes(value);

function checkColor(value: unknown): string {
  if (typeof value !== 'string' || !HEX_COLOR.test(value)) throw new TemplateError('Pick a colour from the colour picker.');
  return value.toLowerCase();
}

const checkFont = (fonts: readonly string[]) => (value: unknown) => {
  if (!isOneOf(fonts, value)) throw new TemplateError('Pick one of the fonts shown.');
  return value;
};

function checkPicture(value: unknown): unknown {
  if (value !== undefined && (typeof value !== 'string' || !PHOTO_HASH.test(value))) throw new TemplateError('That picture could not be used. Try another one.');
  return value;
}

/** How each detail of an edit is checked and tidied. Each throws a TemplateError for a value a screen should never send. */
const CHECKS: Record<keyof TemplatePatch, (value: unknown) => unknown> = {
  ...(Object.fromEntries(TEMPLATE_COLORS.map((key) => [key, checkColor])) as Record<TemplateColor, (value: unknown) => string>),
  body: checkFont(BODY_FONTS),
  heading: checkFont(HEADING_FONTS),
  name: (value) => cutName(String(value ?? '')),
  dim: clampDim,
  picture: checkPicture,
};

function checkDetail(key: string, value: unknown): unknown {
  const check = Object.hasOwn(CHECKS, key) ? CHECKS[key as keyof TemplatePatch] : undefined;
  return check ? check(value) : value;
}

/** An edit from a screen, checked and tidied: colours in lower case, a name of at most 30 letters, darkening 0 to 90. */
export function checkTemplatePatch(patch: TemplatePatch): TemplatePatch {
  const checked: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(patch)) checked[key] = checkDetail(key, value);
  return checked as TemplatePatch;
}

/** Oldest first; the same time is ordered by id, so every device sorts the same way. */
function byAge(a: Template, b: Template): number {
  if (a.createdAt !== b.createdAt) return String(a.createdAt) < String(b.createdAt) ? -1 : 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The six oldest are shown; any more (two devices made them before syncing) wait, kept but unused, until one of the
 * six is deleted. Nothing is deleted to keep the limit: two devices doing that at once would fight (T2).
 */
export function splitByLimit(all: readonly Template[]): { shown: Template[]; waiting: Template[] } {
  const sorted = [...all].sort(byAge);
  return { shown: sorted.slice(0, OWN_TEMPLATE_LIMIT), waiting: sorted.slice(OWN_TEMPLATE_LIMIT) };
}

export type ResolvedTemplate = { kind: 'ready'; id: BuiltInTemplate } | { kind: 'own'; template: Template };

/** The template a device's choice points to; Crypt when it is gone, waiting or nonsense (T3, T4). */
export function resolveTemplate(choice: string, shown: readonly Template[]): ResolvedTemplate {
  if (isOneOf(BUILT_IN_TEMPLATES, choice)) return { kind: 'ready', id: choice as BuiltInTemplate };
  const own = shown.find((template) => template.id === choice);
  return own ? { kind: 'own', template: own } : { kind: 'ready', id: DEFAULT_TEMPLATE };
}

/** What a stored template is shown as. Unknown fonts and damaged values get the standard ones; the template is not changed (T6). */
export function shownLook(template: Template): TemplateLook & { name: string } {
  const color = (key: TemplateColor) => {
    const value = template[key];
    return typeof value === 'string' && HEX_COLOR.test(value) ? value.toLowerCase() : FALLBACK_COLORS[key];
  };
  const picture = typeof template.picture === 'string' && PHOTO_HASH.test(template.picture) ? template.picture : undefined;
  return {
    name: cutName(typeof template.name === 'string' ? template.name : ''),
    bg: color('bg'),
    ink: color('ink'),
    accent: color('accent'),
    have: color('have'),
    miss: color('miss'),
    body: isOneOf(BODY_FONTS, template.body) ? template.body : BODY_FONTS[0],
    heading: isOneOf(HEADING_FONTS, template.heading) ? template.heading : HEADING_FONTS[0],
    ...(picture ? { picture } : {}),
    dim: clampDim(template.dim),
  };
}
