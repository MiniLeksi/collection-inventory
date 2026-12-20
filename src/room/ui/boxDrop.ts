// Where on the open unpacking box a carried thing is (package P9, spec U4 and U5; the prototype's trayPut): let go on a
// thing, it goes before that one; let go anywhere else on the panel, to the end.
import type { Point } from './gesture';

export interface OverBox {
  /** The thing it would go before; null for the end. */
  before: string | null;
}

const within = (el: Element, at: Point) => {
  const r = el.getBoundingClientRect();
  return r.width > 0 && at.x >= r.left && at.x <= r.right && at.y >= r.top && at.y <= r.bottom;
};

/** The place in the box under the pointer, or null when the pointer is not over the open box. Not before `carried` itself. */
export function overBoxAt(root: HTMLElement | null, at: Point, carried: string): OverBox | null {
  const panel = root?.querySelector('.boxpanel');
  if (!panel || !within(panel, at)) return null;
  const on = [...panel.querySelectorAll<HTMLElement>('[data-box]')].find((el) => within(el, at));
  return { before: on && on.dataset.box !== carried ? on.dataset.box! : null };
}
