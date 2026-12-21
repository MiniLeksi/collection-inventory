// Merging (ADR 0006): an item, an own template (decision 117) or a part of the rooms (ADR 0009) is rebuilt from all its changes. For each field
// the change with the latest stamp wins. These are pure functions: the same changes, in any order and even
// repeated, give the same result.
import type { Item } from '../domain/item';
import type { Template } from '../domain/template';
import type { RoomKind, RoomPart } from '../room/parts';
import { DELETED, isItemChange, TEMPLATE_ENTITY, type Change } from './change';

/** What is rebuilt: which changes count, and the fields without which it is not made yet. */
interface Kind {
  belongs: (change: Change) => boolean;
  required: readonly string[];
  /** False for a value of the wrong kind for its field, which is then passed over (B-039). Null clears a field. */
  sound?: (field: string, value: unknown) => boolean;
}

const isText = (v: unknown) => typeof v === 'string';
const isNumber = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
const isTexts = (v: unknown) => Array.isArray(v) && v.every(isText);
/**
 * The kind of value each item field must hold, or the app cannot show it: a damaged backup or change file once gave
 * names that were not a list and the app stayed blank (B-039). Type and status are any text, so a newer version's
 * new ones are kept; fields not listed are kept as they come, for a newer version.
 */
const ITEM_SHAPE: Record<string, (v: unknown) => boolean> = {
  type: isText,
  names: (v) => isTexts(v) && (v as string[]).length > 0,
  status: isText,
  ...Object.fromEntries(['creator', 'series', 'edition', 'publisher', 'genre', 'number', 'createdAt', 'updatedAt'].map((f) => [f, isText])),
  ...Object.fromEntries(['volume', 'year', 'price'].map((f) => [f, isNumber])),
  photos: isTexts,
  photoCredits: (v) => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.values(v).every(isText),
};

const ITEM: Kind = { belongs: isItemChange, required: ['type', 'names'], sound: (field, value) => !Object.hasOwn(ITEM_SHAPE, field) || ITEM_SHAPE[field]!(value) };
const TEMPLATE: Kind = { belongs: (change) => change.entity === TEMPLATE_ENTITY, required: ['createdAt'] };

/** For each field, the change with the latest stamp, among the changes of this id and kind. */
function latestPerField(id: string, changes: readonly Change[], kind: Kind): Map<string, Change> {
  const winners = new Map<string, Change>();
  for (const change of changes) {
    if (change.itemId !== id || !kind.belongs(change)) continue;
    if (change.value !== null && kind.sound && !kind.sound(change.field, change.value)) continue;
    const current = winners.get(change.field);
    if (!current || change.stamp > current.stamp) winners.set(change.field, change);
  }
  return winners;
}

/**
 * The fields as they stand after the changes, or null when deleted or not made yet (a required field has not
 * arrived). Fields cleared to null are left out; fields this version does not know are kept.
 */
function rebuild(id: string, changes: readonly Change[], kind: Kind): Record<string, unknown> | null {
  const winners = latestPerField(id, changes, kind);
  if (winners.get(DELETED)?.value === true) return null;
  if (kind.required.some((field) => !winners.has(field))) return null;

  const rebuilt: Record<string, unknown> = { id };
  for (const [field, change] of winners) {
    // "__proto__" would change what the object inherits instead of adding a detail (B-038).
    if (field === DELETED || field === '__proto__' || change.value === null || change.value === undefined) continue;
    rebuilt[field] = change.value;
  }
  return rebuilt;
}

/** The item as it stands after all its changes, or null if it is deleted or its creation hasn't arrived yet. */
export function materialize(itemId: string, changes: readonly Change[]): Item | null {
  return rebuild(itemId, changes, ITEM) as Item | null;
}

/** The own template after all its changes, or null if it is deleted or its making hasn't arrived yet. */
export function materializeTemplate(templateId: string, changes: readonly Change[]): Template | null {
  return rebuild(templateId, changes, TEMPLATE) as Template | null;
}

/** A part of the rooms after all its changes, or null if it was taken away (ADR 0009). Every detail is optional. */
export function materializeRoomPart(kind: RoomKind, partId: string, changes: readonly Change[]): RoomPart | null {
  const part = rebuild(partId, changes, { belongs: (change) => change.entity === kind, required: [] });
  return part ? ({ ...part, kind } as RoomPart) : null;
}
