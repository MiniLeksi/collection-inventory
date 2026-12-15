// The item details (design.md, Item screen): cover, more photos, every field, and the actions
// Edit, Delete and, for wishlist items, Mark as bought (F13).
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { displayTitle, FIELDS, formatPrice, parsePrice, statusLabel, subtitle, type Item } from '../domain/item';
import { Cover, PhotoThumb } from './Cover';

interface Props {
  item: Item;
  /** True right after Mark as bought: shows the "price paid" question (decision 37). */
  justBought: boolean;
  onClose: () => void;
  onEdit: () => void;
  onDelete: () => void;
  onMarkBought: () => void;
  onSavePrice: (price: number | undefined) => Promise<void>;
  /** The series this item belongs to, with the missing volumes for manga (F7, F15). */
  series?: { name: string; missing: string };
  onOpenSeries?: () => void;
}

/** Label and value for every filled-in field, in a fixed order. */
function rows(item: Item): [string, string][] {
  const f = FIELDS[item.type];
  const all: [string, string | number | undefined][] = [
    [f.creator ?? 'Creator', item.creator],
    ['Also called', item.names.slice(1).join(', ') || undefined],
    ['Series', item.series],
    ['Volume', item.volume],
    ['Number', item.number],
    ['Edition', item.edition],
    [f.publisherLabel, item.publisher],
    ['Genre', item.genre],
    ['Year', item.year],
    [item.status === 'Wishlist' ? "Most I'd pay" : 'Paid', item.price === undefined ? undefined : formatPrice(item.price)],
  ];
  return all.filter((r): r is [string, string | number] => r[1] !== undefined && r[1] !== '').map(([k, v]) => [k, String(v)]);
}

export function ItemDetail({ item, justBought, onClose, onEdit, onDelete, onMarkBought, onSavePrice, series, onOpenSeries }: Props) {
  const id = useId();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [price, setPrice] = useState('');
  const [priceError, setPriceError] = useState<string | null>(null);

  // Move keyboard and screen-reader focus to the details when they open.
  useEffect(() => headingRef.current?.focus(), [item.id]);
  useEffect(() => setPrice(item.price === undefined ? '' : String(item.price).replace('.', ',')), [item.id, justBought, item.price]);

  async function savePrice(event: FormEvent) {
    event.preventDefault();
    const value = price.trim() ? parsePrice(price) : undefined;
    if (Number.isNaN(value)) {
      setPriceError('Price must be a number, like 12 or 9,99.');
      return;
    }
    setPriceError(null);
    await onSavePrice(value);
  }

  const title = displayTitle(item);
  const more = item.photos?.slice(1) ?? [];

  return (
    <section className="sheet" aria-labelledby={`${id}-title`}>
      <div className="sheet__top">
        <span className="eyebrow">{item.type}</span>
        <button type="button" className="icon-button" aria-label="Close details" onClick={onClose}>
          ×
        </button>
      </div>
      <Cover item={item} large />
      {more.length > 0 && (
        <ul className="strip" aria-label="More photos">
          {more.map((hash, i) => (
            <li key={hash}>
              <PhotoThumb hash={hash} alt={`Photo ${i + 2} of ${title}`} />
            </li>
          ))}
        </ul>
      )}
      <div>
        <h2 className="sheet__title" id={`${id}-title`} ref={headingRef} tabIndex={-1}>
          {title}
        </h2>
        {subtitle(item) && <p className="muted sheet__sub">{subtitle(item)}</p>}
      </div>
      <span className={`badge ${item.status === 'Wishlist' ? 'badge--wish' : ''}`}>{statusLabel(item)}</span>
      {series && (
        <div className="detail-series">
          <button type="button" className="chip" onClick={onOpenSeries}>
            Open series: {series.name}
          </button>
          {item.type === 'Manga' && series.missing && <p className="notice notice--warn notice__title">{series.missing}</p>}
        </div>
      )}
      <dl className="facts">
        {rows(item).map(([k, v]) => (
          <div key={k} className="facts__row">
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      {justBought && (
        <form className="notice notice--ok" onSubmit={savePrice} noValidate>
          <p className="notice__title" role="status">
            Moved to Owned. Nice find!
          </p>
          <label className="field__label" htmlFor={`${id}-paid`}>
            Price paid <span className="field__hint">(optional, €)</span>
          </label>
          <div className="inline-row">
            <input
              id={`${id}-paid`}
              className="field__input"
              inputMode="decimal"
              value={price}
              aria-invalid={priceError ? true : undefined}
              aria-describedby={priceError ? `${id}-paid-error` : undefined}
              onChange={(e) => setPrice(e.target.value)}
            />
            <button type="submit" className="button button--secondary">
              Save price
            </button>
          </div>
          {priceError && (
            <p className="field__error" id={`${id}-paid-error`}>
              {priceError}
            </p>
          )}
        </form>
      )}

      <div className="actions">
        {item.status === 'Wishlist' && (
          <button type="button" className="button button--primary button--block" onClick={onMarkBought}>
            Mark as bought
          </button>
        )}
        <button type="button" className="button button--secondary" onClick={onEdit}>
          Edit
        </button>
        <button type="button" className="button button--danger" onClick={onDelete}>
          Delete
        </button>
      </div>
    </section>
  );
}
