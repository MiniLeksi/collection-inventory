// What the room screens share about the collection: the items with the room's own changes to them, and telling the
// app when the room wrote to it.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Item } from '../../domain/item';
import { withOwn } from '../ownItems';
import type { RoomView } from '../session';

/** The same function on every draw, calling the latest one given: so a book is not drawn again just because its parent was. */
export function useSteady<T extends unknown[]>(f: (...args: T) => void): (...args: T) => void {
  const latest = useRef(f);
  useEffect(() => {
    latest.current = f;
  });
  return useCallback((...args: T) => latest.current(...args), []);
}

/** The collection as the room shows it, and telling the app when the room deleted from it, brought something back or changed what is owned. */
export function useCollection(items: readonly Item[], view: RoomView, onItemsChanged?: () => void): readonly Item[] {
  const own = view.kind === 'open' ? view.own : undefined;
  const changed = useSteady(() => onItemsChanged?.());
  useEffect(() => {
    if (own) changed();
  }, [own, changed]);
  return useMemo(() => withOwn(items, own), [items, own]);
}
