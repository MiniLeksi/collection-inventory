// The Filter sheet (spec P10): tap an artist, album or series, or type to narrow the choices first.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Item } from '../domain/item';
import { choicesFor, type PageFilter } from './phoneFilter';
import type { Page } from './phoneModel';

const WHAT: Record<Page, string> = { books: 'books and manga', cds: 'CDs', figs: 'figures and Pops' };

interface Props {
  page: Page;
  items: readonly Item[];
  current: PageFilter | undefined;
  onPick: (filter: PageFilter) => void;
  onClose: () => void;
}

export function FilterSheet({ page, items, current, onPick, onClose }: Props) {
  const [typed, setTyped] = useState('');
  const lists = useMemo(() => choicesFor(items, page, typed), [items, page, typed]);
  // The focus comes into the sheet, on its title: not on the field, whose keyboard would cover the choices.
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => title.current?.focus(), []);
  return (
    <div className="ph-sheet" role="dialog" aria-modal="true" aria-label={`Filter ${WHAT[page]}`}>
      <div className="ph-sheet__body">
        <h2 ref={title} tabIndex={-1} className="ph-sheet__title">
          Filter {WHAT[page]}
        </h2>
        <input className="ph-field" type="search" aria-label="Type to narrow the choices" placeholder="Type to narrow" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
        {/* Only the choices scroll, so Close stays put with sixty artists. */}
        <div className="ph-choices">
          {lists.map((list) => (
            <section key={list.by} aria-label={list.title}>
              <h3 className="ph-choices__title">{list.title}</h3>
              {list.items.length === 0 && <p className="ph-line">Nothing by that name.</p>}
              <ul className="ph-rows">
                {list.items.map((choice) => (
                  <li key={choice.value}>
                    <button type="button" className="ph-choice" aria-pressed={current?.by === list.by && current.value === choice.value} onClick={() => onPick({ by: list.by, value: choice.value })}>
                      <span className="ph-choice__name">{choice.name}</span>
                      <span className="ph-choice__note">{choice.note}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        <button type="button" className="ph-btn ph-btn--main" onClick={onClose}>
          Close
        </button>
      </div>
    </div>
  );
}
