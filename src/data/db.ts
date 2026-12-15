// The local database on each device (ADR 0004): IndexedDB, used through the Dexie library.
// Everything here stays on the device; sync to Dropbox comes in a later slice (ADR 0005).
import Dexie, { type EntityTable } from 'dexie';
import type { Item } from '../domain/item';

export const DEFAULT_DB_NAME = 'collection-inventory';

export class CollectionDb extends Dexie {
  items!: EntityTable<Item, 'id'>;

  /** Tests pass their own name, so each one gets a separate, empty database. */
  constructor(name: string = DEFAULT_DB_NAME) {
    super(name);
    // Version 1 of the storage layout. The listed fields are indexed for fast lookups;
    // all other fields are stored too, just not indexed. Changing this later needs a new version number.
    this.version(1).stores({ items: 'id, type, status, createdAt' });
  }
}
