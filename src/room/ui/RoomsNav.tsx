// The rooms, first on the top line (package P11a, spec CH1; the prototype's "Rooms"): the Library, the Crypt and the
// Choir. The door still joins the Library and the Crypt; the Choir has no door, so this is the way there and back.
import type { RoomName } from '../wall';

/** Where the owner can be: one of the two rooms, or the Choir. */
export type Place = RoomName | 'choir';

// "The" in front, so no button here has the same name as the Library tab on the left.
const NAMES: Record<Place, string> = { lib: 'The Library', crypt: 'The Crypt', choir: 'The Choir' };
const PLACES: readonly Place[] = ['lib', 'crypt', 'choir'];

export function RoomsNav({ here, onGo }: { here: Place; onGo: (place: Place) => void }) {
  return (
    <nav className="rooms" aria-label="Rooms">
      {PLACES.map((p) => (
        <button key={p} type="button" className="rooms__room" aria-current={p === here ? 'page' : undefined} onClick={() => p !== here && onGo(p)}>
          {NAMES[p]}
        </button>
      ))}
    </nav>
  );
}
