// The grid of cover cards (spec F3). Each card answers the shop question at a glance: Owned, or On wishlist.
import { displayTitle, statusLabel, subtitle, type Item } from '../domain/item';
import { Cover } from './Cover';

interface Props {
  items: Item[];
  /** What screen readers call the list. */
  label?: string;
  selectedId?: string;
  onOpen: (item: Item) => void;
}

export function ItemGrid({ items, label = 'Your items', selectedId, onOpen }: Props) {
  return (
    <ul className="grid" aria-label={label}>
      {items.map((item) => (
        <li key={item.id}>
          <button type="button" className="card" aria-current={item.id === selectedId ? 'true' : undefined} onClick={() => onOpen(item)}>
            <Cover item={item} />
            <span className="card__body">
              <span className="card__title">{displayTitle(item)}</span>
              {subtitle(item) && <span className="card__sub">{subtitle(item)}</span>}
              <span className={`badge ${item.status === 'Wishlist' ? 'badge--wish' : ''}`}>{statusLabel(item)}</span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
