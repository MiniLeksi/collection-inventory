// Is this the phone's layout? Narrow windows get the phone's four pages, wide ones the laptop's app (plan P2).
// It follows the window live, so turning a tablet or resizing a window switches without a reload.
import { useSyncExternalStore } from 'react';

/** Under 700 px wide: a phone, held upright. */
export const PHONE_QUERY = '(max-width: 700px)';

const media = () => window.matchMedia?.(PHONE_QUERY);

function subscribe(onChange: () => void): () => void {
  const m = media();
  m?.addEventListener?.('change', onChange);
  return () => m?.removeEventListener?.('change', onChange);
}

export function usePhoneLayout(): boolean {
  return useSyncExternalStore(subscribe, () => media()?.matches ?? false, () => false);
}
