// Adding photos in the form (spec F2): pick several files, take one with the phone camera (the iPhone picker
// offers it), or drop files on the laptop. The first photo is the cover.
import { useId, useState, type DragEvent } from 'react';
import { PhotoError, savePhoto, shrinkImage } from '../data/photos';
import { PhotoThumb } from './Cover';
import { useDb } from './DbContext';

interface Props {
  photos: string[];
  onAdd: (hashes: string[]) => void;
  onRemove: (index: number) => void;
  onMakeCover: (index: number) => void;
}

export function PhotoPicker({ photos, onAdd, onRemove, onMakeCover }: Props) {
  const db = useDb();
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  async function addFiles(files: File[]) {
    const images = files.filter((f) => f.type.startsWith('image/') || f.type === '');
    if (images.length === 0) return;
    setBusy(true);
    setError(null);
    const hashes: string[] = [];
    for (const file of images) {
      try {
        hashes.push(await savePhoto(db, await shrinkImage(file)));
      } catch (e) {
        setError(e instanceof PhotoError ? e.message : 'A photo could not be saved. Please try again.');
      }
    }
    setBusy(false);
    if (hashes.length) onAdd(hashes);
  }

  function drop(event: DragEvent) {
    event.preventDefault();
    setDragging(false);
    void addFiles([...event.dataTransfer.files]);
  }

  return (
    <fieldset className="photos">
      <legend className="field__label">
        Photos <span className="field__hint">(optional, the first is the cover)</span>
      </legend>
      {photos.length > 0 && (
        <ul className="photos__list">
          {photos.map((hash, i) => (
            <li key={hash} className="photos__item">
              <PhotoThumb hash={hash} alt={`Photo ${i + 1}`} />
              {i === 0 ? (
                <span className="photos__tag">Cover</span>
              ) : (
                <button type="button" className="link-button" aria-label={`Make photo ${i + 1} the cover`} onClick={() => onMakeCover(i)}>
                  Make cover
                </button>
              )}
              <button type="button" className="link-button link-button--danger" aria-label={`Remove photo ${i + 1}`} onClick={() => onRemove(i)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div
        className={`dropzone ${dragging ? 'dropzone--over' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={drop}
      >
        {/* The input comes first so the CSS can show its keyboard focus on the label that looks like a button. */}
        <input
          id={`${id}-file`}
          className="visually-hidden"
          type="file"
          accept="image/*"
          multiple
          onChange={(e) => {
            void addFiles([...(e.target.files ?? [])]);
            e.target.value = ''; // so picking the same file again still works
          }}
        />
        <label className="button button--secondary" htmlFor={`${id}-file`}>
          Add photos
        </label>
        <span className="muted dropzone__hint">or drop pictures here</span>
      </div>
      {busy && (
        <p className="muted" role="status">
          Adding photos…
        </p>
      )}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}
