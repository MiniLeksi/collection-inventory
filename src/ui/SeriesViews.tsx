// The Series screens (design.md section 1): the list of every series, and one series' page showing its manga
// in volume order with the missing volumes (F15), then its figures and Funko Pops (F7, superselection).
import { missingText, missingVolumes, type Series } from '../domain/series';
import type { Item } from '../domain/item';
import { ItemGrid } from './ItemGrid';

/** "6 manga · 1 figure · 2 Funko Pops" */
export function seriesCounts(s: Series): string {
  const part = (n: number, one: string, many: string) => (n ? `${n} ${n === 1 ? one : many}` : '');
  return [part(s.manga.length, 'manga', 'manga'), part(s.figures.length, 'figure', 'figures'), part(s.funko.length, 'Funko Pop', 'Funko Pops')].filter(Boolean).join(' · ');
}

export function SeriesList({ series, onOpen }: { series: Series[]; onOpen: (key: string) => void }) {
  if (series.length === 0)
    return (
      <div className="state">
        <p className="state__title">No series yet.</p>
        <p>Manga, figures and Funko Pops with the same series name show up here together.</p>
      </div>
    );
  return (
    <ul className="series-list" aria-label="All series">
      {series.map((s) => {
        const missing = missingText(missingVolumes(s.manga));
        return (
          <li key={s.key}>
            <button type="button" className="series-row" onClick={() => onOpen(s.key)}>
              <span className="series-row__name">{s.name}</span>
              <span className="muted">{seriesCounts(s)}</span>
              {missing && <span className="badge badge--wish">{missing}</span>}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

interface PageProps {
  series: Series;
  selectedId?: string;
  onOpenItem: (item: Item) => void;
}

export function SeriesPage({ series, selectedId, onOpenItem }: PageProps) {
  const missing = missingText(missingVolumes(series.manga));
  const sections: [string, Item[]][] = [
    ['Manga', series.manga],
    ['Figures', series.figures],
    ['Funko Pops', series.funko],
  ];
  return (
    <div className="series-page">
      {sections
        .filter(([, items]) => items.length > 0)
        .map(([title, items]) => (
          <section key={title} className="series-page__section" aria-label={`${title} in ${series.name}`}>
            <h3 className="section-title">{title}</h3>
            {title === 'Manga' && missing && <p className="notice notice--warn notice__title">{missing}</p>}
            <ItemGrid items={items} label={`${title} in ${series.name}`} selectedId={selectedId} onOpen={onOpenItem} />
          </section>
        ))}
    </div>
  );
}
