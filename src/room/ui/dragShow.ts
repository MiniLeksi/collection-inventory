// What a drag shows while a book is carried (package P6 stage 2, spec M9 and M10): the book (with what lies on it)
// under the pointer, and the outline where it would land, or the unpacking box lit up. Kept apart from the room's
// state, in a small store, so that following the pointer redraws only the drag, never the 2,000 books (decision 140).
import type { LibraryDecoration, LibraryThing } from '../library';
import type { Box } from '../things';
import type { OverBox } from './boxDrop';

/** What can be carried: a thing of the collection or a decoration (spec DD7). */
export type Drawable = LibraryThing | LibraryDecoration;

export interface DragShow {
  /** The carried things as they were drawn when picked up, the first one the book held. */
  things: readonly Drawable[];
  /** How many volumes a carried series has (spec U10): more than are drawn. */
  count?: number;
  /** Where the held book's top left corner is now, in room units. */
  at: { x: number; y: number };
  /** Where it would land (it, then what lies on it), or null when it cannot land there. */
  outline: readonly Box[] | null;
  /** Over the unpacking box: letting go puts it in. */
  toBox: boolean;
  /** Over the open box's panel: letting go puts it at that place there (package P9). */
  over: OverBox | null;
  /** Where the pointer is on the screen while it is outside the room: the drawing follows it there. */
  pointer: { x: number; y: number } | null;
}

/** One value that changes, and who wants to know. */
export class DragStore {
  private value: DragShow | null = null;
  private readonly listeners = new Set<() => void>();

  get current(): DragShow | null {
    return this.value;
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  set(value: DragShow | null): void {
    if (value === this.value) return;
    this.value = value;
    for (const listener of this.listeners) listener();
  }
}
