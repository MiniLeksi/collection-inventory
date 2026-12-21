// The Decorate panel beside the room (package P13b, spec DE9): hang a poster, web, spider or sticker, and change the
// chosen one (move, size, turn a web around, tilt a sticker, put it away).
import { useEffect, useRef } from 'react';
import { HANG, hangSize, isSticker, specOf, type HangKind, type Hanging } from '../hangings';
import { HangArt } from './HangArt';
import './decor.css';
import './wood.css';

export interface DecorMoves {
  onHang: (kind: HangKind) => void;
  onStep: (move: { id: string; dx: number; dy: number }) => void;
  onSize: (change: { id: string; percent: number }) => void;
  onTurn: (id: string) => void;
  onTilt: (change: { id: string; angle: number }) => void;
  onPutAway: (id: string) => void;
  onClose: () => void;
}

/** Everything there is to hang, except your own pictures (not built yet). */
const KINDS = (Object.keys(HANG) as HangKind[]).filter((k) => k !== 'mine');

const STEP = 6;
const ARROWS = [
  ['← Left', -STEP, 0],
  ['→ Right', STEP, 0],
  ['↑ Up', 0, -STEP],
  ['↓ Down', 0, STEP],
] as const;

function Button({ words, onPress }: { words: string; onPress: () => void }) {
  return (
    <button type="button" className="wood__btn" onClick={onPress}>
      {words}
    </button>
  );
}

/** What can be done to the chosen one. */
function Chosen({ h, moves }: { h: Hanging; moves: DecorMoves }) {
  const percent = Math.round(h.size * 100);
  const size = hangSize(h);
  return (
    <div className="wood__group" role="group" aria-label={specOf(h).name}>
      <h3 className="wood__heading">{specOf(h).name}</h3>
      <p className="wood__tip">
        {Math.round(size.w)} × {Math.round(size.h)}, {percent}%
      </p>
      <div className="decor__row">
        <Button words="Smaller" onPress={() => moves.onSize({ id: h.id, percent: percent - 10 })} />
        <Button words="Bigger" onPress={() => moves.onSize({ id: h.id, percent: percent + 10 })} />
        {h.kind === 'web' && <Button words="Turn it around" onPress={() => moves.onTurn(h.id)} />}
        {isSticker(h) && <Button words="Tilt left" onPress={() => moves.onTilt({ id: h.id, angle: (h.tilt ?? 0) - 15 })} />}
        {isSticker(h) && <Button words="Tilt right" onPress={() => moves.onTilt({ id: h.id, angle: (h.tilt ?? 0) + 15 })} />}
      </div>
      <div className="decor__row">
        {ARROWS.map(([words, dx, dy]) => (
          <Button key={words} words={words} onPress={() => moves.onStep({ id: h.id, dx, dy })} />
        ))}
      </div>
      <Button words="Put it away" onPress={() => moves.onPutAway(h.id)} />
    </div>
  );
}

export function DecorPanel({ chosen, moves }: { chosen: Hanging | null; moves: DecorMoves }) {
  const title = useRef<HTMLHeadingElement>(null);
  // Takes the focus on opening, unless a hanging already has it (chosen by a press).
  useEffect(() => {
    if (!(document.activeElement as HTMLElement | null)?.dataset?.hang) title.current?.focus();
  }, []);
  return (
    <aside className="wood" aria-label="Decorate" onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), moves.onClose())}>
      <div className="wood__head">
        <h2 className="wood__title" ref={title} tabIndex={-1}>
          Decorate
        </h2>
        <button type="button" className="wood__close" aria-label="Close" onClick={moves.onClose}>
          ✕
        </button>
      </div>
      {chosen ? <Chosen h={chosen} moves={moves} /> : <p className="wood__tip">Choose something below to hang it, or press one on the wall to change it.</p>}
      <div className="decor__kinds" role="group" aria-label="Hang up">
        {KINDS.map((k) => (
          <button key={k} type="button" className="wood__btn decor__kind" onClick={() => moves.onHang(k)}>
            <HangArt kind={k} />
            {HANG[k].name}
          </button>
        ))}
      </div>
    </aside>
  );
}
