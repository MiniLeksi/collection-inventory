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

/** The drawn stretch changes in steps of this many units: about half a bookcase. */
export const STEP = 500;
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
