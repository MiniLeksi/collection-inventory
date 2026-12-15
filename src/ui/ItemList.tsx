// The list of items with a Delete button on each (spec F1 and F3, slice 1).
import { displayTitle, type Item } from '../domain/item';

interface Props {
  items: Item[];
  onDelete: (item: Item) => void;
}

export function ItemList({ items, onDelete }: Props) {
  return (
    <ul className="items" aria-label="Your items">
      {items.map((item) => {
        const title = displayTitle(item);
        return (
          <li key={item.id} className="item">
            {/* A drawn cover until photos arrive in slice 4; hidden from screen readers because the title says it all. */}
            <div className="item__cover" aria-hidden="true">
              {item.volume ? String(item.volume).padStart(2, '0') : (item.names[0] ?? '?').charAt(0)}
            </div>
            <div className="item__text">
              <span className="item__title">{title}</span>
              {item.creator && <span className="item__creator">{item.creator}</span>}
              <span className="badge">{item.status}</span>
            </div>
            <button className="button button--danger" type="button" aria-label={`Delete ${title}`} onClick={() => onDelete(item)}>
              Delete
            </button>
          </li>
        );
      })}
    </ul>
  );
}
