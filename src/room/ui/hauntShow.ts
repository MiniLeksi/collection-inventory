// Making a bat cross the room, or someone look out (package P13b part 2): the browser moves the few pieces itself, so
// the room is never redrawn. Carried over from the approved design.
import { playSound } from './sound';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** The stretch of the room in the window, in room units; y0 is its top, below the wall's own when looking close. */
export interface View {
  x0: number;
  x1: number;
  y0: number;
  height: number;
}

export function viewOf(room: HTMLElement): View {
  const scale = Number(room.dataset.scale) || 1;
  return { x0: room.scrollLeft / scale, x1: (room.scrollLeft + room.clientWidth) / scale, y0: room.scrollTop / scale, height: room.clientHeight / scale };
}

function batPath(view: View, { i, right, y0 }: { i: number; right: boolean; y0: number }): Keyframe[] {
  const size = rnd(0.55, 1.15);
  const hop = rnd(26, 60);
  const lift = rnd(-0.25, 0.15) * view.height;
  return Array.from({ length: 17 }, (_, k) => {
    const q = k / 16;
    const x = view.x0 + (right ? q : 1 - q) * (view.x1 - view.x0 + 260) - 130;
    const y = y0 + i * 46 + lift * q + Math.sin(q * 9 + i * 2) * hop;
    return { transform: `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) rotate(${(Math.cos(q * 9 + i * 2) * 10).toFixed(1)}deg) scale(${size.toFixed(2)})` };
  });
}

/** One to three bats across what is seen. False while some are still flying, or where nothing can move. */
export function flyBats(room: HTMLElement, sound: boolean): boolean {
  const bats = [...room.querySelectorAll<SVGElement>('[data-bat]')];
  if (!bats[0]?.animate || bats[0].style.visibility === 'visible') return false;
  const view = viewOf(room);
  const right = Math.random() < 0.5;
  const y0 = view.y0 + rnd(0.1, 0.4) * view.height;
  bats.slice(0, 1 + Math.floor(Math.random() * bats.length)).forEach((bat, i) => {
    bat.style.visibility = 'visible';
    const flight = bat.animate(batPath(view, { i, right, y0 }), { duration: rnd(4200, 6400), delay: i * rnd(160, 420), fill: 'both' });
    const wings = [...bat.querySelectorAll<SVGElement>('[data-wing]')].map((wing) => {
      wing.style.transformOrigin = '40px 20px';
      return wing.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(-.35)' }, { transform: 'scaleY(1)' }], { duration: rnd(210, 270), iterations: Infinity });
    });
    flight.onfinish = () => {
      bat.style.visibility = 'hidden';
      flight.cancel();
      for (const w of wings) w.cancel();
    };
  });
  if (sound) playSound('flap');
  return true;
}

/** Who is looking out now, if anyone, so only one does at a time. */
const busy = (room: HTMLElement) => [...room.querySelectorAll<SVGElement>('[data-guest]')].some((g) => g.style.visibility === 'visible');

const EYES: Keyframe[] = [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }];

function peering(rise: number): Keyframe[] {
  const down = `translate(0px,${rise}px)`;
  const up = 'translate(0px,0px)';
  return [{ transform: down }, { transform: up, offset: 0.22, easing: 'ease-in-out' }, { transform: 'translate(5px,2px)', offset: 0.55 }, { transform: up, offset: 0.82, easing: 'ease-in' }, { transform: down }];
}

/** Knocking on the glass, while someone stands behind it. */
function knock(room: HTMLElement, guest: Element, sound: boolean): void {
  const tap = (el: Element | null, move: string) =>
    el?.animate?.([{ transform: 'translate(0,0)' }, { transform: move, offset: 0.2 }, { transform: 'translate(0,0)', offset: 0.6 }, { transform: 'translate(0,0)' }], { duration: 340, iterations: 3 });
  tap(guest.querySelector('[data-knuckle]'), 'translate(5px,-9px)');
  tap(room.querySelector('[data-bars]'), 'translate(1.5px,1px)');
  if (sound) playSound('knock');
}

/** Their eyes look to one side and back, in jumps. */
function glance(guest: Element, long: number): void {
  guest.querySelector('[data-pupils]')?.animate?.([{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,0)', offset: 0.5 }, { transform: 'translate(3px,1px)', offset: 0.68 }, { transform: 'translate(0,0)', offset: 0.8 }], { duration: long, easing: 'steps(3)' });
}

/** Someone comes to the window (or up in the tomb) and goes again. */
export function showGuest(room: HTMLElement, { sound, crypt }: { sound: boolean; crypt: boolean }): boolean {
  const guests = [...room.querySelectorAll<SVGElement>('[data-guest]')];
  if (!guests[0]?.animate || busy(room)) return false;
  const guest = pick(guests);
  const eyes = guest.dataset.guest === 'eyes';
  const long = eyes ? 5200 : 7600;
  guest.style.visibility = 'visible';
  const show = guest.animate(eyes ? EYES : peering(Number(guest.dataset.rise ?? 230)), { duration: long, easing: 'ease-out', fill: 'both' });
  glance(guest, long);
  if (crypt && sound) playSound('scrape');
  const tapping = eyes ? undefined : setTimeout(() => knock(room, guest, sound), long * 0.28);
  show.onfinish = () => {
    clearTimeout(tapping);
    guest.style.visibility = 'hidden';
    show.cancel();
  };
  return true;
}

/** Everything of one kind stops and is hidden (its switch was turned off). */
export function clearHaunt(room: HTMLElement, kind: 'bats' | 'guest'): void {
  for (const el of room.querySelectorAll<SVGElement>(kind === 'bats' ? '[data-bat]' : '[data-guest]')) {
    for (const a of el.getAnimations?.({ subtree: true }) ?? []) a.cancel();
    el.style.visibility = 'hidden';
  }
}
