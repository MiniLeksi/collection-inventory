// The order of the Library's stops on the page, which is the order Tab goes (package P7a, spec W1 and L6): each
// bookcase's name plate just before that bookcase's books, each wall shelf before what stands on it, all in reading
// order along the wall. Pure, so the order is tested without a screen.
import type { Bookcase } from '../bookcase';
import type { LibraryThing } from '../library';
import type { WallShelf } from '../wall';

export type Stop = { kind: 'thing'; thing: LibraryThing } | { kind: 'bookcase'; bookcase: Bookcase } | { kind: 'shelf'; shelf: WallShelf };

type Marker = { at: number; stop: Stop };

/** Every book, plate and wall shelf in reading order. Things come in reading order already (room/library.ts). */
export function inReadingOrder({ things, bookcases, shelves }: { things: readonly LibraryThing[]; bookcases: readonly Bookcase[]; shelves: readonly WallShelf[] }): Stop[] {
  const markers: Marker[] = [
    ...bookcases.map((bookcase): Marker => ({ at: bookcase.x, stop: { kind: 'bookcase', bookcase } })),
    ...shelves.map((shelf): Marker => ({ at: shelf.x, stop: { kind: 'shelf', shelf } })),
  ].sort((a, b) => a.at - b.at);
  const out: Stop[] = [];
  let next = 0;
  for (const thing of things) {
    while (next < markers.length && markers[next]!.at <= thing.column) out.push(markers[next++]!.stop);
    out.push({ kind: 'thing', thing });
  }
  return [...out, ...markers.slice(next).map((m) => m.stop)];
}
