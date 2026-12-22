// How a book or a bookcase knows it is near the window (spec L12, decision 134, B-033): it asks once where it stands,
// and is drawn again only when it comes near or goes, not each time the wall is walked along.
import { createContext, useContext, useLayoutEffect, useState } from 'react';
import { NearWatch } from './near';

export const NearContext = createContext(new NearWatch());

/** True while the stretch from x, w wide, is near the window. Known before the page is painted. */
export function useNear(x: number, w: number): boolean {
  const watch = useContext(NearContext);
  const [near, setNear] = useState(false);
  // Watched anew when it moves or its size changes: it is told at once where it stands now.
  useLayoutEffect(() => watch.watch({ x, w, tell: setNear }), [watch, x, w]);
  return near;
}
