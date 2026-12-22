// The haunting's switches and its clock (package P13b part 2, spec HA1 to HA8): one thing at a time, every so often,
// never while the page is hidden or something is being carried.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { loadHaunting, NOISES, PARTS, saveHaunting, turnsFor, type Haunting, type HauntPart, type Turn } from '../haunting';
import type { RoomName } from '../wall';
import { isTall, screenPer } from './closer';
import { clearHaunt, flyBats, showGuest, viewOf } from './hauntShow';
import { playSound, quietSound, soundReady, wakeSound, type SoundName } from './sound';

/** The first thing happens after a few seconds, then one every quarter to half a minute (the design's numbers). */
export const FIRST_AFTER: [number, number] = [3500, 6000];
export const NEXT_AFTER: [number, number] = [13000, 32000];

const rnd = ([a, b]: [number, number]) => a + Math.random() * (b - a);
const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)]!;

/** Whether this computer asks for less movement. */
export const wantsStill = (): boolean => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

interface Deps {
  root: RefObject<HTMLDivElement | null>;
  room: RoomName;
  /** The window's (or tomb's) place along the wall. */
  look: number;
  dragging: () => boolean;
}

/** Makes one thing of this kind happen now. */
export function haunt(stage: HTMLElement, kind: Turn, { on, room }: { on: Haunting; room: RoomName }): void {
  if (kind === 'bats') flyBats(stage, on.sound);
  else if (kind === 'guest') showGuest(stage, { sound: on.sound, crypt: room === 'crypt' });
  else playSound(pick(NOISES[room]) as SoundName);
}

function inView(stage: HTMLElement, x: number): boolean {
  const view = viewOf(stage);
  return x > view.x0 + 40 && x < view.x1 - 40;
}

/** One turn of the clock: something happens, or nothing while the owner is busy. */
function turnNow({ root, room, look, dragging }: Deps, on: Haunting): void {
  const stage = root.current?.querySelector<HTMLElement>('.room');
  if (!stage || document.hidden || dragging()) return;
  const turns = turnsFor(on, { inView: inView(stage, look), soundReady: soundReady(), still: wantsStill() });
  if (turns.length) haunt(stage, pick(turns), { on, room });
}

const stageOf = (root: RefObject<HTMLDivElement | null>) => root.current?.querySelector<HTMLElement>('.room');

/** The clock, and the first click that lets the browser make sound; all of it stops with the room. */
function useClock(latest: RefObject<{ deps: Deps; on: Haunting }>) {
  useEffect(() => {
    let timer = 0;
    const tick = (wait: number) => {
      timer = window.setTimeout(() => {
        turnNow(latest.current.deps, latest.current.on);
        tick(rnd(NEXT_AFTER));
      }, wait);
    };
    tick(rnd(FIRST_AFTER));
    const allow = () => latest.current.on.sound && wakeSound();
    window.addEventListener('pointerdown', allow, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointerdown', allow, true);
      quietSound();
    };
  }, [latest]);
}

/** What a new set of switches stops or allows. */
function apply(stage: HTMLElement | null | undefined, before: Haunting, next: Haunting): void {
  if (stage && !next.bats) clearHaunt(stage, 'bats');
  if (stage && !next.guest) clearHaunt(stage, 'guest');
  if (!next.sound) quietSound();
  else if (!before.sound) wakeSound();
}

/** Scrolls the window into view when a visitor is asked for, then lets them come. */
function showNow({ deps, on }: { deps: Deps; on: Haunting }, kind: 'bats' | 'guest'): void {
  const stage = stageOf(deps.root);
  if (!stage) return;
  if (kind === 'guest') stage.scrollTo?.({ left: deps.look * (Number(stage.dataset.scale) || 1) - stage.clientWidth / 2 });
  if (kind === 'guest' && isTall(stage)) lookAt(stage, stage.querySelector('[data-guest]'));
  haunt(stage, kind, { on, room: deps.room });
}

/** Looking close, the window may be above or below what is seen (spec Z4). */
function lookAt(stage: HTMLElement, thing: Element | null): void {
  if (!thing) return;
  const [r, s] = [thing.getBoundingClientRect(), stage.getBoundingClientRect()];
  stage.scrollTop += (r.top + r.height / 2 - s.top - s.height / 2) / screenPer(stage);
}

export function useHaunting(deps: Deps) {
  const [on, setOn] = useState(() => loadHaunting(localStorage));
  // The clock reads the newest values without starting again at every redraw.
  const latest = useRef({ deps, on });
  useEffect(() => {
    latest.current = { deps, on };
  });
  useClock(latest);
  const change = useCallback((next: Haunting) => {
    apply(stageOf(latest.current.deps.root), latest.current.on, next);
    saveHaunting(localStorage, next);
    latest.current = { ...latest.current, on: next };
    setOn(next);
  }, []);
  const toggle = (part: HauntPart) => change({ ...latest.current.on, [part]: !latest.current.on[part] });
  /** Everything off at once, or everything on again when it all is off. */
  const calm = () => {
    const any = PARTS.some((k) => latest.current.on[k]);
    change(Object.fromEntries(PARTS.map((k) => [k, !any])) as unknown as Haunting);
  };
  return { on, toggle, calm, now: (kind: 'bats' | 'guest') => showNow(latest.current, kind) };
}

export type HauntingNow = ReturnType<typeof useHaunting>;
