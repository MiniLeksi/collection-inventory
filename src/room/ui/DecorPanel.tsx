// The Decorate panel beside the room (package P13b, spec DE9): hang a poster, web, spider or sticker, change the
// chosen one (move, size, turn a web around, tilt a sticker, put it away), and switch the haunting on and off (HA3).
import { useEffect, useRef } from 'react';
import { HANG, hangSize, isSticker, specOf, type HangKind, type Hanging } from '../hangings';
import { PART_NAMES, PARTS } from '../haunting';
import { DECORATION_KINDS, DECORATIONS, FLAMES, type DecorationKind } from '../decorations';
import type { LibraryDecoration } from '../library';
import { moveIt, type BookKit } from '../bookPanel';
import type { Act, Said } from '../editing';
import { Move } from './BookControls';
import { DecoArt } from './Decorations';
import { OwnPictures, type PictureMoves } from './OwnPictures';
import type { OwnPicture } from '../ownPictures';
import type { RoomName } from '../wall';
import { wantsStill, type HauntingNow } from './useHaunting';
import { HangArt } from './HangArt';
import './decor.css';
import './wood.css';

export interface DecorMoves extends PictureMoves {
  onHang: (kind: HangKind) => void;
  onStep: (move: { id: string; dx: number; dy: number }) => void;
  onSize: (change: { id: string; percent: number }) => void;
  onTurn: (id: string) => void;
  onTilt: (change: { id: string; angle: number }) => void;
  onPutAway: (id: string) => void;
  /** The same for the decorations on the shelves (spec DD1 to DD4). */
  onAdd: (kind: DecorationKind) => void;
  onSlide: (move: { id: string; d: 1 | -1 }) => void;
  onFlame: (flame: { id: string; lit: boolean }) => void;
  onRemove: (id: string) => void;
  /** To another shelf (spec DD8). */
  onMove: (to: () => Act) => Promise<Said>;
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

/** What can be done to the chosen decoration. */
function Standing({ d, boards, moves }: Pick<Props, 'moves' | 'boards'> & { d: LibraryDecoration }) {
  return (
    <div className="wood__group" role="group" aria-label={d.name}>
      <h3 className="wood__heading">{d.name}</h3>
      <p className="wood__tip">On: {d.board}</p>
      <p className="wood__tip">Drag it anywhere in the room.</p>
      <div className="decor__row">
        <Button words="← Left" onPress={() => moves.onSlide({ id: d.id, d: -1 })} />
        <Button words="→ Right" onPress={() => moves.onSlide({ id: d.id, d: 1 })} />
        {FLAMES.has(d.kind) && <Button words={d.lit ? 'Blow it out' : 'Light it'} onPress={() => moves.onFlame({ id: d.id, lit: !d.lit })} />}
      </div>
      <Move key={d.id} c={moveIt(d, boards)} run={moves.onMove} />
      <Button words="Put it away" onPress={() => moves.onRemove(d.id)} />
    </div>
  );
}

/** The switches, and a way to make bats or a visitor come at once. */
function Haunted({ haunting, room }: { haunting: HauntingNow; room: RoomName }) {
  const { on, toggle, calm, now } = haunting;
  const any = PARTS.some((k) => on[k]);
  return (
    <div className="wood__group" role="group" aria-label="The haunting">
      <h3 className="wood__heading">The haunting</h3>
      {wantsStill() && <p className="wood__tip">Your computer asks for less movement, so nothing moves here.</p>}
      <div className="decor__row">
        {PARTS.map((k) => (
          <button key={k} type="button" className="wood__btn" aria-pressed={on[k]} onClick={() => toggle(k)}>
            {PART_NAMES[room][k]}
          </button>
        ))}
      </div>
      <div className="decor__row">
        <Button words={any ? 'Calm the room' : 'Wake the room'} onPress={calm} />
        {on.bats && !wantsStill() && <Button words="Bats now" onPress={() => now('bats')} />}
        {on.guest && !wantsStill() && <Button words="A visitor now" onPress={() => now('guest')} />}
      </div>
    </div>
  );
}

interface Props {
  chosen: Hanging | null;
  /** The chosen decoration, when it is one of those on the shelves. */
  standing: LibraryDecoration | null;
  pictures: readonly OwnPicture[];
  /** Every shelf of the room, to move a decoration to. */
  boards: BookKit['boards'];
  moves: DecorMoves;
  haunting: HauntingNow;
  room: RoomName;
}

export function DecorPanel({ chosen, standing, pictures, boards, moves, haunting, room }: Props) {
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
      {chosen && <Chosen h={chosen} moves={moves} />}
      {standing && <Standing d={standing} boards={boards} moves={moves} />}
      {!chosen && !standing && <p className="wood__tip">Choose something below, or press one in the room to change it.</p>}
      <div className="decor__kinds" role="group" aria-label="Hang up">
        {KINDS.map((k) => (
          <button key={k} type="button" className="wood__btn decor__kind" onClick={() => moves.onHang(k)}>
            <HangArt kind={k} />
            {HANG[k].name}
          </button>
        ))}
      </div>
      <OwnPictures chosen={chosen} pictures={pictures} moves={moves} />
      <div className="decor__kinds" role="group" aria-label="Put on a shelf">
        {DECORATION_KINDS.map((k) => (
          <button key={k} type="button" className="wood__btn decor__kind" onClick={() => moves.onAdd(k)}>
            <DecoArt kind={k} />
            {DECORATIONS[k].name}
          </button>
        ))}
      </div>
      <Haunted haunting={haunting} room={room} />
    </aside>
  );
}
