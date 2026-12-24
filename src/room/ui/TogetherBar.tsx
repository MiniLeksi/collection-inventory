// The bar above the room while several are being chosen (spec MT1 and MT2): how many, and what can be done with all of
// them without dragging. It takes the place of the chosen book's buttons, so the room does not move.
import { useState } from 'react';
import type { Board } from '../bookcase';
import type { useTogether } from './useTogether';

interface Props {
  together: ReturnType<typeof useTogether>;
  boards: readonly Board[];
  to: 'Crypt' | 'Library';
  onCarry: () => void;
}

function Shelves({ boards, put }: { boards: readonly Board[]; put: (board: string) => Promise<void> }) {
  const [board, setBoard] = useState('');
  return (
    <>
      <select className="field__input arrange__shelf" aria-label="Put them on" value={board} onChange={(e) => setBoard(e.currentTarget.value)}>
        <option value="">Put them on a shelf…</option>
        {boards.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </select>
      <button type="button" className="button button--secondary" disabled={!board} onClick={() => void put(board)}>
        Put them there
      </button>
    </>
  );
}

export function TogetherBar({ together, boards, to, onCarry }: Props) {
  const n = together.ids.size;
  if (!n) return <span className="muted">{`Press the ${to === 'Library' ? 'figures and Pops' : 'books'} you want to move together. Esc stops choosing.`}</span>;
  return (
    <>
      <span className="arrange__name" aria-live="polite">{`${n} chosen:`}</span>
      <Shelves boards={boards} put={together.put} />
      <button type="button" className="button button--secondary" onClick={() => void together.pack()}>
        In the unpacking box
      </button>
      <button type="button" className="button button--secondary" onClick={onCarry}>
        {`Take to the ${to}`}
      </button>
      <button type="button" className="button button--secondary" onClick={together.end}>
        Choose none
      </button>
    </>
  );
}
