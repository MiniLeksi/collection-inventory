// The phone's look choice (spec T3, decision 117): which template is in use, the text size and the picture size.
// It belongs to this device only (decision 105): kept in the browser's localStorage, never in the change log, so it
// never syncs. Its own key, so the laptop's looks ("shelf-looks", looks.ts) are never touched.

export type PictureSize = 'big' | 'small' | 'off';

export interface PhoneLook {
  /** A ready template's name or an own template's id; resolved, with Crypt as the fallback, in domain/template.ts. */
  template: string;
  /** Text size in %, 80 to 160 in steps of 5. */
  zoom: number;
  pictures: PictureSize;
}

/** A new `shelf-` key; every `shelf-` key is an inside name that must never change (handoff, section 6). */
export const PHONE_LOOK_KEY = 'shelf-phone-look';
export const DEFAULT_PHONE_LOOK: PhoneLook = { template: 'crypt', zoom: 100, pictures: 'big' };

const PICTURE_SIZES: readonly PictureSize[] = ['big', 'small', 'off'];
const ZOOM_MIN = 80;
const ZOOM_MAX = 160;
const ZOOM_STEP = 5;
const MAX_TEMPLATE_ID = 100; // ids are UUIDs (36 letters); anything much longer is damage

function readZoom(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return DEFAULT_PHONE_LOOK.zoom;
  const zoom = Math.round(value / ZOOM_STEP) * ZOOM_STEP;
  return zoom >= ZOOM_MIN && zoom <= ZOOM_MAX ? zoom : DEFAULT_PHONE_LOOK.zoom;
}

function readRaw(storage: Pick<Storage, 'getItem'> | undefined): Record<string, unknown> {
  try {
    const raw: unknown = JSON.parse(storage?.getItem(PHONE_LOOK_KEY) ?? '{}');
    return typeof raw === 'object' && raw !== null && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Reads the choice; anything missing or damaged falls back to the default, one setting at a time. */
export function loadPhoneLook(storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): PhoneLook {
  const raw = readRaw(storage);
  const template = typeof raw.template === 'string' && raw.template && raw.template.length <= MAX_TEMPLATE_ID ? raw.template : DEFAULT_PHONE_LOOK.template;
  const pictures = PICTURE_SIZES.includes(raw.pictures as PictureSize) ? (raw.pictures as PictureSize) : DEFAULT_PHONE_LOOK.pictures;
  return { template, zoom: readZoom(raw.zoom), pictures };
}

export function savePhoneLook(look: PhoneLook, storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(PHONE_LOOK_KEY, JSON.stringify(look));
  } catch {
    // Storage full or blocked (private browsing): the choice still applies until the app closes.
  }
}
