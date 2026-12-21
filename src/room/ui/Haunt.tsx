// What haunts the room (package P13b part 2): who looks out of the window or up from the tomb, the bats (hidden until
// one flies), and the dust or fog. None of it can be pressed or read out; the switches are in Decorate.
import { memo } from 'react';
import type { RoomName } from '../wall';
import { BARS, BAT, GUESTS } from './hauntSvg';
import './haunt.css';

/** Where the visitor's drawing sits: the window's own measures, moved with it. */
const GLASS_LEFT: Record<RoomName, number> = { lib: 260, crypt: 700 };

// Fixed markup from hauntSvg.ts, never anything the owner or a file typed.
const html = (__html: string) => ({ __html });

export const Glass = memo(function Glass({ room, bay, top }: { room: RoomName; bay: number; top: number }) {
  const { clip, guests } = GUESTS[room];
  const id = `haunt-${room}`;
  return (
    <svg aria-hidden="true" className="haunt__glass" style={{ left: bay + GLASS_LEFT[room], top }} width={968} height={848} viewBox="0 0 968 848">
      <clipPath id={id} dangerouslySetInnerHTML={html(clip)} />
      <g clipPath={`url(#${id})`}>
        {guests.map((g) => (
          <g key={g.name} data-guest={g.name} data-rise={g.rise ?? undefined} style={{ visibility: 'hidden' }} dangerouslySetInnerHTML={html(g.svg)} />
        ))}
      </g>
      {room === 'lib' && <g data-bars="" dangerouslySetInnerHTML={html(BARS)} />}
    </svg>
  );
});

export const Bats = memo(function Bats() {
  return [0, 1, 2].map((n) => <svg key={n} data-bat="" aria-hidden="true" className="haunt__bat" viewBox="0 0 80 40" width={80} height={40} style={{ visibility: 'hidden' }} dangerouslySetInnerHTML={html(BAT)} />);
});

/** The same few specks every time, so nothing is worked out again. */
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  left: `${((i * 61) % 97) + 1}%`,
  top: `${((i * 37) % 70) + 28}%`,
  width: 2 + (i % 3),
  height: 2 + (i % 3),
  animationDuration: `${11 + ((i * 7) % 9)}s`,
  animationDelay: `${-((i * 5) % 17)}s`,
}));

export const Dust = memo(function Dust({ room }: { room: RoomName }) {
  if (room === 'crypt') return <div aria-hidden="true" className="haunt__fog" />;
  return (
    <div aria-hidden="true" className="haunt__dust">
      {MOTES.map((style, i) => (
        <span key={i} className="haunt__mote" style={style} />
      ))}
    </div>
  );
});
