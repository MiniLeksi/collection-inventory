// The wheel's order as a list (package P11b, spec CH11 and CH12; the prototype's "The order"): numbered from the
// first; a row can be picked and moved with the buttons or the arrow keys, or dragged to another place.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import type { ChoirCd } from '../choir';

/** How far a press moves before it drags a row, in pixels. */
const DRAG_STARTS = 5;

export interface OrderProps {
  cds: readonly ChoirCd[];
  onStep: (id: string, d: 1 | -1) => void;
  onPlace: (id: string, at: number) => void;
  onShow: (id: string) => void;
  onClose: () => void;
}

/** The row under the pointer, by its place in the list. */
const rowAt = (x: number, y: number) => document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-row]')?.dataset.row;

/** A press on a row picks it; moved and let go on another row, it takes that place. */
function useRowDrag(onDrop: (id: string, at: number) => void) {
  const press = useRef<{ id: string; x: number; y: number; dragging: boolean } | null>(null);
  const [held, setHeld] = useState<string>();
  const end = () => {
    press.current = null;
    setHeld(undefined);
  };
  return {
    held,
    handlers: (id: string) => ({
      onPointerDown: (e: PointerEvent) => {
        if (e.button > 0) return;
        press.current = { id, x: e.clientX, y: e.clientY, dragging: false };
      },
      onPointerMove: (e: PointerEvent) => {
        const p = press.current;
        if (!p || p.dragging || Math.hypot(e.clientX - p.x, e.clientY - p.y) <= DRAG_STARTS) return;
        p.dragging = true;
        setHeld(p.id);
        e.currentTarget.setPointerCapture?.(e.pointerId);
      },
      onPointerUp: (e: PointerEvent) => {
        const p = press.current;
        if (p?.dragging) {
          const at = rowAt(e.clientX, e.clientY);
          if (at !== undefined) onDrop(p.id, Number(at));
        }
        end();
      },
      onPointerCancel: end,
    }),
  };
}

const UP_DOWN: Record<string, 1 | -1> = { ArrowUp: -1, ArrowDown: 1 };

interface RowsProps {
  cds: readonly ChoirCd[];
  sel: string | undefined;
  list: RefObject<HTMLOListElement | null>;
  drag: ReturnType<typeof useRowDrag>;
  onPick: (id: string) => void;
  onKey: (e: KeyboardEvent) => void;
}

/** The numbered rows, one a CD. */
function Rows({ cds, sel, list, drag, onPick, onKey }: RowsProps) {
  if (!cds.length) return <p className="muted">No CDs stand on the wheel yet.</p>;
  return (
    <ol ref={list} className="choir__rows" aria-label="All CDs in order" onKeyDown={onKey}>
      {cds.map((c, i) => (
        <li key={c.id} data-row={i}>
          <button type="button" className={`choir__row${c.missing ? ' choir__row--faint' : ''}`} data-cdrow={c.id} data-held={drag.held === c.id || undefined} aria-pressed={sel === c.id} onClick={() => onPick(c.id)} {...drag.handlers(c.id)}>
            <span className="choir__num">{i + 1}</span>
            <span>
              <b>{c.item.names[0]}</b>
              {c.item.creator && ` · ${c.item.creator}`}
              {c.missing && ' · not yours yet'}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function ChoirOrder({ cds, onStep, onPlace, onShow, onClose }: OrderProps) {
  const [picked, setPicked] = useState<string>();
  const list = useRef<HTMLOListElement>(null);
  const drag = useRowDrag(onPlace);
  const sel = cds.some((c) => c.id === picked) ? picked : undefined;
  // A row moved by keys or buttons keeps the focus and stays in view.
  useEffect(() => {
    if (sel) list.current?.querySelector<HTMLElement>(`[data-cdrow="${CSS.escape(sel)}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [cds, sel]);
  const onKey = (e: KeyboardEvent) => {
    const d = UP_DOWN[e.key];
    if (!d || !sel || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    onStep(sel, d);
  };
  return (
    <aside className="wood choir__box choir__order" aria-label="The order" tabIndex={-1}>
      <div className="choir__orderTop">
        <h2 className="choir__boxTitle">The order</h2>
        <button type="button" className="button button--secondary" onClick={onClose}>
          Close
        </button>
      </div>
      <Rows cds={cds} sel={sel} list={list} drag={drag} onPick={setPicked} onKey={onKey} />
      <div className="choir__buttons">
        <button type="button" className="button button--secondary" disabled={!sel} onClick={() => sel && onStep(sel, -1)}>
          One place earlier
        </button>
        <button type="button" className="button button--secondary" disabled={!sel} onClick={() => sel && onStep(sel, 1)}>
          One place later
        </button>
        <button type="button" className="button button--secondary" disabled={!sel} onClick={() => sel && onShow(sel)}>
          Show it on the wheel
        </button>
      </div>
    </aside>
  );
}
