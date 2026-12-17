// The add and edit form (design.md, Add / Edit screen). Pick a type first, then only that type's fields
// appear (spec section 2). While typing, a likely duplicate is shown inline, but saving is never blocked (F14).
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  addFoundPhoto,
  displayTitle,
  emptyInput,
  FIELDS,
  ITEM_TYPES,
  nextVolumeInput,
  statusLabel,
  validateItem,
  type InputErrors,
  type Item,
  type ItemInput,
  type ItemType,
} from '../domain/item';
import { findDuplicates } from '../domain/search';
import { CoverFinder, coverQueryOf, hasPictureService, NoPictureService } from './CoverFinder';
import { PhotoPicker } from './PhotoPicker';

interface Props {
  mode: 'add' | 'edit';
  initial: ItemInput;
  /** All items: for the duplicate warning and the series suggestions. */
  items: Item[];
  /** The item being edited, so it doesn't warn about itself. */
  editingId?: string;
  /** Saves; resolves to true when saved, so the form knows whether to keep or restore what was typed. */
  onSave: (input: ItemInput) => Promise<boolean>;
  onClose: () => void;
  onOpenItem: (id: string) => void;
}

type TextKey = 'creator' | 'volume' | 'series' | 'edition' | 'publisher' | 'genre' | 'year' | 'number' | 'price';

const same = (a: ItemInput, b: ItemInput) => JSON.stringify(a) === JSON.stringify(b);
const titleOf = (input: ItemInput) => {
  const name = input.names[0]?.trim() ?? '';
  return input.type === 'Manga' && input.volume.trim() ? `${name}, vol. ${input.volume.trim()}` : name;
};
const addLabel = (type: ItemType) => `Add ${type === 'Manga' ? 'manga' : type}`;

export function ItemForm({ mode, initial, items, editingId, onSave, onClose, onOpenItem }: Props) {
  const [values, setValues] = useState<ItemInput>(initial);
  const [errors, setErrors] = useState<InputErrors>({});
  const [saving, setSaving] = useState(false);
  const [lastAdded, setLastAdded] = useState<string | null>(null);
  const idBase = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const fields = FIELDS[values.type];

  useEffect(() => nameRef.current?.focus(), []);

  const duplicates = useMemo(() => findDuplicates(items, values, editingId), [items, values, editingId]);
  const seriesNames = useMemo(() => [...new Set(items.map((i) => i.series).filter((s): s is string => !!s))].sort(), [items]);

  const set = (patch: Partial<ItemInput>) => setValues((v) => ({ ...v, ...patch }));

  async function submit(next: boolean) {
    const found = validateItem(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    const submitted = values;
    let cleared: ItemInput | null = null;
    if (mode === 'add') {
      // Clear at once, so the next item can be typed while this one saves (bug B-001).
      cleared = next ? nextVolumeInput(submitted) : { ...emptyInput(submitted.type), status: submitted.status };
      setValues(cleared);
      setLastAdded(null);
      nameRef.current?.focus();
    }
    setSaving(true);
    const saved = await onSave(submitted);
    setSaving(false);
    if (saved && mode === 'add') setLastAdded(titleOf(submitted));
    // On failure, put the typed text back (design.md section 3), unless something new was typed meanwhile.
    if (!saved && cleared) {
      const untouched = cleared;
      setValues((current) => (same(current, untouched) ? submitted : current));
    }
  }

  // One labelled input with its own error line, linked for screen readers through aria-describedby.
  function field(key: TextKey, label: string, options: { optional?: boolean; hint?: string; inputMode?: 'numeric' | 'decimal'; list?: string } = {}) {
    const id = `${idBase}-${key}`;
    const errorKey = key as keyof InputErrors;
    const error = errors[errorKey];
    const hint = options.hint ?? (options.optional ? '(optional)' : undefined);
    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {label}
          {hint && <span className="field__hint"> {hint}</span>}
        </label>
        <input
          id={id}
          className="field__input"
          inputMode={options.inputMode}
          list={options.list}
          value={values[key]}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(e) => set({ [key]: e.target.value })}
        />
        {error && (
          <p className="field__error" id={`${id}-error`}>
            {error}
          </p>
        )}
      </div>
    );
  }

  const has = (f: string) => (fields.optional as string[]).includes(f);
  const nameError = errors.name;
  const allWishlist = duplicates.every((d) => d.status === 'Wishlist');

  return (
    <form
      className="sheet form"
      noValidate
      aria-labelledby={`${idBase}-title`}
      onSubmit={(e: FormEvent) => {
        e.preventDefault();
        void submit(false);
      }}
    >
      <div className="sheet__top">
        <h2 className="sheet__title" id={`${idBase}-title`}>
          {mode === 'add' ? 'Add an item' : `Edit ${displayTitle({ ...initialItemShape(initial) })}`}
        </h2>
        <button type="button" className="icon-button" aria-label="Close form" onClick={onClose}>
          ×
        </button>
      </div>

      {mode === 'add' ? (
        <fieldset className="choice">
          <legend className="field__label">Type</legend>
          <div className="choice__options">
            {ITEM_TYPES.map((type) => (
              <label key={type} className="choice__option">
                <input type="radio" name={`${idBase}-type`} value={type} checked={values.type === type} onChange={() => set({ type })} />
                <span>{type}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : (
        <p className="eyebrow">{values.type}</p>
      )}

      <div className="field">
        <label className="field__label" htmlFor={`${idBase}-name`}>
          Name
        </label>
        <input
          id={`${idBase}-name`}
          ref={nameRef}
          className="field__input"
          value={values.names[0] ?? ''}
          aria-invalid={nameError ? true : undefined}
          aria-describedby={nameError ? `${idBase}-name-error` : undefined}
          onChange={(e) => set({ names: [e.target.value, ...values.names.slice(1)] })}
        />
        {nameError && (
          <p className="field__error" id={`${idBase}-name-error`}>
            {nameError}
          </p>
        )}
      </div>
      {values.names.slice(1).map((alt, i) => {
        const n = i + 1;
        const id = `${idBase}-alt-${n}`;
        return (
          <div className="field" key={n}>
            <label className="field__label" htmlFor={id}>
              Alternative name {n}
            </label>
            <div className="inline-row">
              <input
                id={id}
                className="field__input"
                value={alt}
                onChange={(e) => set({ names: values.names.map((v, j) => (j === n ? e.target.value : v)) })}
              />
              <button type="button" className="link-button link-button--danger" aria-label={`Remove alternative name ${n}`} onClick={() => set({ names: values.names.filter((_, j) => j !== n) })}>
                Remove
              </button>
            </div>
          </div>
        );
      })}
      <button type="button" className="link-button form__add-name" onClick={() => set({ names: [...values.names, ''] })}>
        + Alternative name
      </button>

      <div className="dupes" aria-live="polite">
        {duplicates.length > 0 && (
          <div className="notice notice--warn">
            <p className="notice__title">{allWishlist ? 'This may already be on your wishlist' : 'You may already own this'}</p>
            <ul className="dupes__list">
              {duplicates.slice(0, 3).map((d) => (
                <li key={d.id}>
                  <span>
                    {displayTitle(d)}
                    {d.edition ? ` (${d.edition} edition)` : ''} · {statusLabel(d)}
                  </span>
                  <button type="button" className="link-button" aria-label={`Open ${displayTitle(d)}`} onClick={() => onOpenItem(d.id)}>
                    Open
                  </button>
                </li>
              ))}
            </ul>
            <p className="notice__hint">You can still save it.</p>
          </div>
        )}
      </div>

      {fields.creator && field('creator', fields.creator)}
      {has('volume') && field('volume', 'Volume', { optional: true, inputMode: 'numeric' })}
      {has('series') && field('series', 'Series', { optional: true, list: `${idBase}-series` })}
      {has('number') && field('number', 'Number', { optional: true })}
      {field('edition', 'Edition', { hint: '(optional, for example Limited)' })}
      {has('publisher') && field('publisher', fields.publisherLabel, { optional: true })}
      {has('genre') && field('genre', 'Genre', { optional: true })}
      {has('year') && field('year', 'Year', { optional: true, inputMode: 'numeric' })}
      <datalist id={`${idBase}-series`}>
        {seriesNames.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <fieldset className="choice">
        <legend className="field__label">Status</legend>
        <div className="choice__options">
          {(['Owned', 'Wishlist'] as const).map((status) => (
            <label key={status} className="choice__option">
              <input type="radio" name={`${idBase}-status`} value={status} checked={values.status === status} onChange={() => set({ status })} />
              <span>{status}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {field('price', values.status === 'Wishlist' ? "Most I'd pay" : 'Price paid', { hint: '(optional, €)', inputMode: 'decimal' })}

      <PhotoPicker
        photos={values.photos}
        onAdd={(hashes) => setValues((v) => ({ ...v, photos: [...v.photos, ...hashes.filter((h) => !v.photos.includes(h))] }))}
        onRemove={(index) => setValues((v) => ({ ...v, photos: v.photos.filter((_, i) => i !== index) }))}
        onMakeCover={(index) => setValues((v) => ({ ...v, photos: [v.photos[index]!, ...v.photos.filter((_, i) => i !== index)] }))}
      />

      {hasPictureService(values.type) ? (
        <CoverFinder key={values.type} query={coverQueryOf(values)} onFound={(found) => setValues((v) => addFoundPhoto(v, found))} />
      ) : (
        <NoPictureService />
      )}

      {lastAdded && (
        <p className="notice notice--ok" role="status">
          Added “{lastAdded}”.
        </p>
      )}

      <div className="actions">
        {mode === 'add' ? (
          <>
            <button className="button button--primary button--block" type="submit" disabled={saving}>
              {addLabel(values.type)}
            </button>
            {values.type === 'Manga' && (
              <button className="button button--secondary button--block" type="button" disabled={saving} onClick={() => void submit(true)}>
                Save and add next volume
              </button>
            )}
          </>
        ) : (
          <>
            <button className="button button--primary" type="submit" disabled={saving}>
              Save changes
            </button>
            <button className="button button--secondary" type="button" onClick={onClose}>
              Cancel
            </button>
          </>
        )}
      </div>
    </form>
  );
}

/** Just enough of an Item to build the "Edit …" title from the form's starting values. */
function initialItemShape(input: ItemInput): Item {
  const volume = input.volume.trim() ? Number(input.volume) : undefined;
  return { id: '', type: input.type, names: input.names, status: input.status, createdAt: '', updatedAt: '', ...(volume !== undefined ? { volume } : {}) };
}
