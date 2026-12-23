// Whether the unpacking box shows its things one by one or each series as one stack (spec U9): kept on this device.
import { useState } from 'react';

const KEY = 'shelf-box-whole';

function saved(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false; // private browsing keeps nothing: one by one until it is chosen again
  }
}

export function useWholeSeries() {
  const [whole, setWhole] = useState(saved);
  const choose = (next: boolean) => {
    setWhole(next);
    try {
      localStorage.setItem(KEY, next ? 'on' : 'off');
    } catch {
      // Not kept after closing; it still holds now.
    }
  };
  return { whole, choose };
}
