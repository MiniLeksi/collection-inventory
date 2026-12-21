// One recorded edit (ADR 0006). Every add, edit and delete is stored as a list of these,
// and these, not the items themselves, are what devices send each other.

export interface Change {
  /** Unique id of this change, so receiving it twice does no harm. */
  id: string;
  /** Which item it changes, or, for a template change, which template. */
  itemId: string;
  /**
   * What `itemId` names: left out for an item (every change made before templates, decision 117), "template", or a
   * kind of room part (room/parts.ts, ADR 0009). Older app versions don't know this field and keep it as it is; they
   * never build an item from these changes, because neither a template nor a room part has the two details an item
   * needs (`type`, `names`). A kind this version does not know (a newer app's) is stored and passed on, never shown.
   */
  entity?: string;
  /** Which field: an Item field name, or "_deleted" for the delete marker. */
  field: string;
  /** The new value; null clears the field. */
  value: unknown;
  /** Hybrid-clock stamp (clock.ts): the later stamp wins. */
  stamp: string;
  /** The device that made the change, and its running number there (1, 2, 3...). Used to send changes in order. */
  deviceId: string;
  seq: number;
}

/** Marks a change to an own template (decision 117). */
export const TEMPLATE_ENTITY = 'template' as const;

/** True for a change to an item: every change without an entity, as all changes were before templates. */
export const isItemChange = (change: Change) => change.entity === undefined;

/** The marker field for deletes. Setting it back to false (a newer change) restores the item: the future Undo. */
export const DELETED = '_deleted';

/** True for something read from a file that has the shape of a change; anything else in a damaged file is passed over. */
export function isChange(c: unknown): c is Change {
  const x = c as Change;
  return (
    typeof x === 'object' &&
    x !== null &&
    typeof x.id === 'string' &&
    typeof x.itemId === 'string' &&
    typeof x.field === 'string' &&
    typeof x.stamp === 'string' &&
    typeof x.deviceId === 'string' &&
    typeof x.seq === 'number'
  );
}
