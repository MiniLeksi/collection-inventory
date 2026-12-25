// While several are being chosen (spec MT1 and MT2): what can be done with all of them without dragging, in the list
// under "5 chosen" above the room, and what the line above the room says meanwhile.
import { useState } from 'react';
import type { Board } from '../bookcase';
import type { RoomName } from '../wall';
import type { useTogether } from './useTogether';

/** What to do next, in place of the count of things on the shelves. */
export function choosingWords(count: number, room: RoomName): string {
  if (!count) return `Press the ${room === 'crypt' ? 'figures and Pops' : 'books'} you want to move together. Esc stops choosing.`;
  return count === 1 ? '1 chosen. Press more of them.' : `${count} chosen. Drag one and all go along.`;
}

interface Props {
  together: ReturnType<typeof useTogether>;
  boards: readonly Board[];
  to: 'Crypt' | 'Library';
  onCarry: () => void;
  /** Opens the panel for the look of all of them (spec K13); missing when none of them has a look to change. */
  onLook?: () => void;
}

function Shelves({ boards, put }: { boards: readonly Board[]; put: (board: string) => Promise<void> }) {
  const [board, setBoard] = useState('');
  return (
    <>
      <select className="field__input this__shelf" aria-label="Put them on" value={board} onChange={(e) => setBoard(e.currentTarget.value)}>
        <option value="">Put them on a shelf…</option>
        {boards.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <button type="button" className="button this__item" disabled={!board} onClick={() => void put(board)}>
        Put them there
      </button>
    </>
  );
}

export function TogetherList({ together, boards, to, onCarry, onLook }: Props) {
  if (!together.ids.size) return <p className="this__hint">{`Press the ${to === 'Library' ? 'figures and Pops' : 'books'} you want first.`}</p>;
  return (
    <>
      {onLook && (
        <button type="button" className="button this__item" onClick={onLook}>
          {together.ids.size === 1 ? 'Change its look' : 'Change their look'}
        </button>
      )}
      <Shelves boards={boards} put={together.put} />
      <button type="button" className="button this__item" onClick={() => void together.pack()}>
        In the unpacking box
      </button>
      <button type="button" className="button this__item" onClick={onCarry}>
        {`Take to the ${to}`}
      </button>
      <button type="button" className="button this__item" onClick={together.end}>
        Choose none
      </button>
    </>
  );
}
