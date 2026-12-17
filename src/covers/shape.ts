// Reading answers from the internet without trusting them (spec C4, principles section 5).
// Each reader returns a safe value or null; nothing here throws, whatever it is given.

/** The longest name sent to a service; longer ones are cut (a 200-letter title still searches). */
export const MAX_QUERY_LETTERS = 100;
/** The longest label kept from an answer. */
export const MAX_LABEL_LETTERS = 200;

/** The value as a plain object, or null. */
export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

/** The value as a list, or an empty list. */
export function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

/** Cuts text to `max` letters, counting an emoji or a Japanese letter as one. */
export function cutLetters(text: string, max: number): string {
  const letters = [...text];
  return letters.length > max ? letters.slice(0, max).join('') : text;
}

const FIRST_PRINTABLE_CODE = 32;
const DELETE_CODE = 127;

/** Invisible control characters (line breaks, tabs, bells) have no place in a label. */
function isControl(letter: string): boolean {
  const code = letter.charCodeAt(0);
  return code < FIRST_PRINTABLE_CODE || code === DELETE_CODE;
}

/** The value as trimmed text without control characters, cut to `max` letters; null when it is not text or is empty. */
export function asText(value: unknown, max: number = MAX_LABEL_LETTERS): string | null {
  if (typeof value !== 'string') return null;
  const clean = [...value].map((letter) => (isControl(letter) ? ' ' : letter)).join('').trim();
  return clean ? cutLetters(clean, max) : null;
}

/** The first text in a list (for example the first author), or null. */
export function firstText(value: unknown): string | null {
  for (const entry of asArray(value)) {
    const text = asText(entry);
    if (text) return text;
  }
  return null;
}

/** The value when it is a whole number above 0 (an id or a cover number), else null. */
export function asPositiveWholeNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

/** "Title · Author", leaving out what is missing, cut to the label limit. */
export function labelOf(...parts: (string | null | undefined)[]): string {
  return cutLetters(parts.filter(Boolean).join(' · '), MAX_LABEL_LETTERS);
}

/** The list with only the first entry for each key, in order. */
export function uniqueBy<T>(list: readonly T[], keyOf: (entry: T) => string): T[] {
  const seen = new Set<string>();
  return list.filter((entry) => {
    const key = keyOf(entry);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
