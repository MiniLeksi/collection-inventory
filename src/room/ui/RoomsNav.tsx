// The rooms, first on the top line (packages P11a and P12, spec CH1 and SU1; the prototype's "Rooms"): the Library,
// the Crypt, the Choir and the Summoning. The door still joins the Library and the Crypt; the others have no door.
import type { RoomName } from '../wall';

/** Where the owner can be: one of the two rooms, the Choir or the Summoning. */
export type Place = RoomName | 'choir' | 'hall';

// "The" in front, so no button here has the same name as the Library tab on the left.
const NAMES: Record<Place, string> = { lib: 'The Library', crypt: 'The Crypt', choir: 'The Choir', hall: 'The Summoning' };
const PLACES: readonly Place[] = ['lib', 'crypt', 'choir', 'hall'];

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
