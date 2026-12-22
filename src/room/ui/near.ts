// Which stretch of the wall is drawn (package P5b, spec L12, decision 134): what is in the window, half a window
// either side so that walking along never shows an empty shelf, rounded out to whole steps so that the drawing changes
// only now and then while walking. Everything else is still on the page as a button, only not drawn.

/** A stretch of the wall, in the room's own units. */
export interface Span {
  from: number;
  to: number;
}

/** Before the window is measured nothing is drawn; a window that cannot be measured (no layout) draws everything. */
export const NOWHERE: Span = { from: Infinity, to: -Infinity };
export const EVERYWHERE: Span = { from: -Infinity, to: Infinity };

/**
 * The drawn stretch changes in steps of this many units: about a bookcase. Every change costs the browser about the
 * same however small it is, so few larger ones walk more smoothly than many small ones (B-033, decision 192).
 */
export const STEP = 1000;
/** How much is drawn beyond each side of the window, in windows. */
const MARGIN = 0.5;

export interface View {
  /** How far the wall is walked along, and how wide the window is, in pixels on the screen. */
  scrollLeft: number;
  clientWidth: number;
  /** Pixels on the screen per unit of the room. */
  scale: number;
}

/** The stretch to draw for this view of the wall; everything when the window has no width yet (as in tests without layout). */
export function nearSpan({ scrollLeft, clientWidth, scale }: View): Span {
  if (!(clientWidth > 0 && scale > 0)) return EVERYWHERE;
  const [left, width] = [scrollLeft / scale, clientWidth / scale];
  return { from: Math.floor((left - width * MARGIN) / STEP) * STEP, to: Math.ceil((left + width * (1 + MARGIN)) / STEP) * STEP };
}

/** True when anything of the stretch from x, w wide, is in the span. */
export const isNear = (span: Span, x: number, w: number): boolean => x + w >= span.from && x <= span.to;

export const sameSpan = (a: Span, b: Span): boolean => a.from === b.from && a.to === b.to;

/** Something on the wall from x, w wide, told each time it comes near the window (true) or goes (false). */
export interface Watched {
  x: number;
  w: number;
  tell: (near: boolean) => void;
}

/**
 * Tells what stands on the wall when it comes near the window and when it goes, and only what that changes for: while
 * walking, the other thousands of books are not looked at again by React (B-033). Nothing is near until the first walk.
 */
export class NearWatch {
  #span = NOWHERE;
  readonly #watched = new Map<Watched, boolean>();

  /** Tells it at once where it stands, then only when that changes. Returns how to stop. */
  watch(thing: Watched): () => void {
    this.#look(thing);
    return () => void this.#watched.delete(thing);
  }

  walkTo(span: Span): void {
    if (sameSpan(this.#span, span)) return;
    this.#span = span;
    for (const [thing, was] of this.#watched) this.#look(thing, was);
  }

  #look(thing: Watched, was?: boolean): void {
    const now = isNear(this.#span, thing.x, thing.w);
    this.#watched.set(thing, now);
    if (now !== was) thing.tell(now);
  }
}
