// The "add a manga" form (spec F1, slice 1). Later slices add the other item types and photos.
import { useId, useState, type FormEvent } from 'react';
import { validateManga, type MangaErrors, type MangaInput } from '../domain/item';

const EMPTY: MangaInput = { name: '', author: '', volume: '' };
const isEmpty = (v: MangaInput) => !v.name && !v.author && !v.volume;

interface Props {
  /** Saves the manga. Resolves to true when it was saved, so the form knows whether to clear itself. */
  onAdd: (input: MangaInput) => Promise<boolean>;
}

export function AddMangaForm({ onAdd }: Props) {
  const [values, setValues] = useState<MangaInput>(EMPTY);
  const [errors, setErrors] = useState<MangaErrors>({});
  const [saving, setSaving] = useState(false);
  const idBase = useId();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const found = validateManga(values);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    // Clear at once, so the next manga can be typed while this one saves (bug B-001: clearing only
    // after the save finished wiped anything typed in the meantime).
    const submitted = values;
    setValues(EMPTY);
    setSaving(true);
    const saved = await onAdd(submitted);
    setSaving(false);
    // On failure, put the typed text back so nothing has to be entered again (design.md section 3),
    // unless the owner has already started typing something new.
    if (!saved) setValues((current) => (isEmpty(current) ? submitted : current));
  }

  // One labelled input with its own error line, linked for screen readers through aria-describedby.
  function field(key: keyof MangaInput, label: string, hint?: string, inputMode?: 'numeric') {
    const id = `${idBase}-${key}`;
    const errorId = `${id}-error`;
    return (
      <div className="field">
        <label className="field__label" htmlFor={id}>
          {label}
          {hint && <span className="field__hint"> {hint}</span>}
        </label>
        <input
          id={id}
          className="field__input"
          inputMode={inputMode}
          value={values[key]}
          aria-invalid={errors[key] ? true : undefined}
          aria-describedby={errors[key] ? errorId : undefined}
          onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value }))}
        />
        {errors[key] && (
          <p className="field__error" id={errorId}>
            {errors[key]}
          </p>
        )}
      </div>
    );
  }

  return (
    <form className="panel" onSubmit={handleSubmit} noValidate aria-labelledby={`${idBase}-title`}>
      <h2 className="section-title" id={`${idBase}-title`}>
        Add a manga
      </h2>
      {field('name', 'Name')}
      {field('author', 'Author')}
      {field('volume', 'Volume', '(optional)', 'numeric')}
      <button className="button button--primary button--block" type="submit" disabled={saving}>
        Add manga
      </button>
    </form>
  );
}
