// The Choir's stage (split from ChoirRoom.tsx): the wheel, the open case over it, and its buttons (packages P11a and
// P11b, spec CH1 to CH17), as close as the owner has zoomed (spec Z6).
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { useRoomZoom } from '../../looks/roomZoom';
import { addDisc, foundIt, giveUpPlace, loseIt, offWheel, photographCd, takeDisc, turnOnWheel, type Choir, type ChoirCd } from '../choir';
import type { Done } from '../editing';
import type { Home } from '../home';
import { frontTwo, fromFront, spokeAt } from '../wheelTurn';
import { Parts, Spoke } from './ChoirArt';
import { ChoirCard, type CardActions } from './ChoirCard';
import { climbed, onBars, useKeepPlace } from './closer';
import type { useWheel } from './useWheel';

export type Wheel = ReturnType<typeof useWheel>;

/** The case that is open, and whether it is taken apart. */
export interface OpenedCase {
  sel: string | undefined;
  apart: boolean;
  setApart: (apart: boolean) => void;
  show: (id: string) => void;
  close: () => void;
}

/** A change of the wheel; then the wheel turns to `follow`, the CD it moved. True when something changed. */
export type Change = (act: (home: Home) => Done, follow?: string, items?: readonly string[]) => Promise<boolean>;

/** The size of the stage, as it is drawn; the wheel is sized from it. */
function useSize() {
  const ref = useRef<HTMLElement>(null);
  const [size, setSize] = useState({ w: 1000, h: 420 });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(([e]) => e && setSize({ w: Math.round(e.contentRect.width), h: Math.round(e.contentRect.height) }));
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return { ref, size };
}

/** The middle of the wheel, from the top of the stage (of 1). */
const WHEEL_AT = 0.44;

/** The wheel's sizes for a stage of this size, as the CSS variables choir.css uses. */
function geometry({ w, h }: { w: number; h: number }): CSSProperties {
  const d = Math.round(Math.min(w * 0.36, h * 0.52, 430));
  const D = Math.round(Math.min(w * 0.235, h * 0.42, 330));
  return { '--d': `${d}px`, '--h': `${Math.round(d * 0.8)}px`, '--hub': `${(d * 0.09).toFixed(1)}px`, '--D': `${D}px`, '--cy': `${Math.round(h * WHEEL_AT)}px` } as CSSProperties;
}

/** The wheel: the pole and a case on each spoke; below it, once it stands still, the names of the two in front. */
function WheelArt({ choir, wheel, opened, called, onOpen }: { choir: Choir; wheel: Wheel; opened: boolean; called: ReadonlySet<string>; onOpen: (id: string) => void }) {
  const N = choir.wheel.length;
  const onFocus = useCallback((id: string) => wheel.turnTo(id), [wheel]);
  const two = frontTwo(
    choir.wheel.map((c) => c.id),
    wheel.at,
  );
  return (
    <>
      <div className="choir__wheel" data-wheel="">
        <div className="choir__hub">
          <div className="choir__pole" aria-hidden="true" />
          {choir.wheel.map((c, i) => {
            const s = spokeAt(fromFront(i, wheel.at, N), N);
            return <Spoke key={c.id} item={c.item} cover={c.cover} disc={c.discs[0]} angle={s.angle} near={s.near && !opened} dark={s.dark} faint={c.missing} called={called.has(c.id)} onOpen={onOpen} onFocus={onFocus} />;
          })}
        </div>
      </div>
      {!opened && wheel.still && (
        <div className="choir__caps" data-caps="">
          {two.map((id) => {
            const { item, missing } = choir.wheel.find((c) => c.id === id)!;
            return (
              <p key={id} className="choir__cap">
                <b>{item.names[0]}</b>
                {item.creator && <span>{item.creator}</span>}
                {missing && <span>not yours yet</span>}
              </p>
            );
          })}
        </div>
      )}
    </>
  );
}

/** The disc of the open case the buttons are about. */
function usePicked(cd: ChoirCd | undefined) {
  const [pick, setPick] = useState({ id: cd?.id, n: 1 });
  if (pick.id !== cd?.id) setPick({ id: cd?.id, n: 1 }); // another case starts at its first disc
  // After a disc is gone (taken out, or by an Undo) the last one is the nearest.
  const picked = cd && pick.id === cd.id ? Math.min(pick.n, cd.discs.length) : 1;
  return { picked, onPick: (n: number) => setPick({ id: cd?.id, n }) };
}

/** What can be done with an open case (decisions 88 and 89); it lies on the stage itself, so it stays in reach zoomed in. */
function OpenCase({ cd, ...actions }: { cd: ChoirCd } & CardActions) {
  return (
    <div className="choir__open" role="group" aria-label={`${cd.item.names[0] ?? ''}, opened`}>
      <ChoirCard key={cd.id} cd={cd} {...actions} />
    </div>
  );
}

/**
 * What stands on the stage, as big as the stage at 100 %, and drawn bigger or smaller around its middle (spec Z6).
 * Zoomed in, it scrolls: with its bars, or up and down with Shift and the wheel.
 */
function useScene(opened: string | undefined, { w, h }: { w: number; h: number }) {
  const zoom = useRoomZoom();
  const scene = useRef<HTMLDivElement>(null);
  useKeepPlace(scene, zoom);
  const centre = useCallback(() => {
    const el = scene.current;
    if (!el) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    el.scrollTop = (el.scrollHeight - el.clientHeight) * WHEEL_AT;
  }, []);
  useLayoutEffect(centre, [opened, w, h, centre]); // on coming in, when the window changes, and as a case opens or closes
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const climb = (e: WheelEvent) => climbed(el, e) && e.stopPropagation(); // or it turns the wheel
    el.addEventListener('wheel', climb, { passive: false });
    return () => el.removeEventListener('wheel', climb);
  }, []);
  return { scene, zoom, centre };
}

/** What the buttons of the open case do. */
function actionsOf(opened: OpenedCase, change: Change): Omit<CardActions, 'picked' | 'onPick'> {
  const sel = opened.sel ?? '';
  const owning = (act: (id: string) => (home: Home) => Done) => () => void change(act(sel), sel, [sel]);
  const leaving = (act: (id: string) => (home: Home) => Done) => () => void change(act(sel)).then((went) => went && opened.close());
  return {
    apart: opened.apart,
    onApart: () => opened.setApart(!opened.apart),
    onMove: (d) => void change(turnOnWheel({ id: sel, d }), sel),
    onPhoto: (photo) => void change(photographCd({ id: sel, ...photo })),
    onAddDisc: () => change(addDisc(sel)),
    onTakeDisc: (n) => void change(takeDisc({ id: sel, n })),
    onLose: owning(loseIt),
    onFound: owning(foundIt),
    onFree: leaving(giveUpPlace),
    onBox: leaving(offWheel),
    onClose: opened.close,
  };
}

/** The stage: the wheel, the open case over it, and its buttons. */
export function ChoirStage({ choir, wheel, opened, change, called }: { choir: Choir; wheel: Wheel; opened: OpenedCase; change: Change; called: ReadonlySet<string> }) {
  const { ref, size } = useSize();
  const { scene, zoom, centre } = useScene(opened.sel, size);
  const onOpen = useCallback((id: string) => !wheel.wasDragged() && (wheel.turnTo(id), opened.show(id)), [wheel, opened]);
  const shown = opened.sel ? choir.wheel.find((c) => c.id === opened.sel) : undefined;
  const { picked, onPick } = usePicked(shown);
  return (
    <section ref={ref} className={`choir__stage${shown ? ' choir__stage--open' : ''}`} aria-label="The Choir" style={geometry(size)} {...wheel.handlers}>
      {/* The browser brings a case reached by Tab into view where it stands now; the wheel then turns it to the middle. */}
      <div ref={scene} className="choir__scene" onFocus={(e) => e.target.matches(':focus-visible') && requestAnimationFrame(centre)} onPointerDown={(e) => onBars(e.currentTarget, e) && e.stopPropagation()}>
        <div className="choir__sized" style={{ width: size.w, height: size.h, zoom }}>
          <WheelArt choir={choir} wheel={wheel} opened={!!shown} called={called} onOpen={onOpen} />
          {shown && (
            <div className="choir__open">
              <Parts item={shown.item} cover={shown.cover} discs={shown.discs} back={shown.back} picked={picked} apart={opened.apart} />
            </div>
          )}
        </div>
      </div>
      {shown && (
        <OpenCase cd={shown} picked={picked} onPick={onPick} {...actionsOf(opened, change)} />
      )}
    </section>
  );
}
