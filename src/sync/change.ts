// One recorded edit (ADR 0006). Every add, edit and delete is stored as a list of these,
// and these, not the items themselves, are what devices send each other.

export interface Change {
  /** Unique id of this change, so receiving it twice does no harm. */
  id: string;
  /** Which item it changes. */
  itemId: string;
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

/** The marker field for deletes. Setting it back to false (a newer change) restores the item: the future Undo. */
export const DELETED = '_deleted';
