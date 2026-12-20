// "Try the new rooms" (spec L1, decision 132): kept on this device only, like the other look settings. Off at first.
import { PHONE_QUERY } from '../phone/usePhoneLayout';

const KEY = 'shelf-rooms';

export function loadTryRooms(): boolean {
  try {
    return localStorage.getItem(KEY) === 'on';
  } catch {
    return false; // storage turned off in the browser: the rooms stay off
  }
}

/** Does this device show the rooms right now? The switch is on and it is not the phone's layout (spec L1, RD8). */
export function showsRooms(): boolean {
  return loadTryRooms() && !window.matchMedia?.(PHONE_QUERY)?.matches;
}

export function saveTryRooms(on: boolean): void {
  try {
    if (on) localStorage.setItem(KEY, 'on');
    else localStorage.removeItem(KEY);
  } catch {
    // storage turned off in the browser: the switch works until the app is closed
  }
}
