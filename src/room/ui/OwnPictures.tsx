// Your own pictures in Decorate (package P13b part 4, spec DP1 to DP6): files to hang or stick, and the list of what
// was added before, to hang again or forget.
import { useRef, useState } from 'react';
import { PhotoError, savePhoto } from '../../data/photos';
import { useDb } from '../../ui/DbContext';
import { usePhotoUrl } from '../../ui/photoUrl';
import { isSticker, isWeb, type Hanging } from '../hangings';
import type { OwnPicture, PictureUse } from '../ownPictures';
import type { Added } from '../pictureActs';
import { readPicture } from './readPicture';

export interface PictureMoves {
  /** A picture just read: hung new (no `id`), or put on the one with this id. */
  onOwn: (picture: Omit<Added, 'added'> & { id?: string }) => void;
  onHangOwn: (picture: OwnPicture) => void;
  onForget: (id: string) => void;
}

const UNSAVED = 'That picture could not be saved, so nothing changed.';

function FileButton({ words, label, onFile }: { words: string; label: string; onFile: (file: File) => void }) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="wood__btn" onClick={() => input.current?.click()}>
        {words}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        aria-label={label}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = ''; // the same picture can be picked again
          if (file) onFile(file);
        }}
      />
    </>
  );
}

function Thumb({ hash }: { hash: string }) {
  const url = usePhotoUrl(hash);
  return url ? <img src={url} alt="" draggable={false} className="decor__thumb" /> : <span className="decor__thumb" />;
}

/** What a picked file turns into: kept as a photo, and told to `then`; or a sentence saying why not. */
function useTaking(then: PictureMoves['onOwn']): { note: string; take: (use: PictureUse, id?: string) => (file: File) => void } {
  const db = useDb();
  const [note, setNote] = useState('');
  const take = (use: PictureUse, id?: string) => (file: File) => {
    setNote('');
    void readPicture(file, use)
      .then(async (read) => ({ picture: await savePhoto(db, read), ratio: read.ratio, use, ...(id ? { id } : {}) }))
      .then(then, (e: unknown) => setNote(e instanceof PhotoError ? e.message : UNSAVED));
  };
  return { note, take };
}

const pictureUse = (h: Hanging): PictureUse => (isSticker(h) ? 'sticker' : 'poster');

export function OwnPictures({ chosen, pictures, moves }: { chosen: Hanging | null; pictures: readonly OwnPicture[]; moves: PictureMoves }) {
  const forChosen = chosen && !isWeb(chosen) ? chosen : null;
  const { note, take } = useTaking(moves.onOwn);
  return (
    <div className="wood__group" role="group" aria-label="Your own pictures">
      <h3 className="wood__heading">Your own pictures</h3>
      <div className="decor__row">
        <FileButton words="Hang a picture of yours" label="Picture for the wall" onFile={take('poster')} />
        <FileButton words="Make a sticker from a picture" label="Picture for a sticker" onFile={take('sticker')} />
        {forChosen && <FileButton words="Use your own picture here" label="Picture for the one chosen" onFile={take(pictureUse(forChosen), forChosen.id)} />}
      </div>
      {note && (
        <p role="alert" className="wood__tip">
          {note}
        </p>
      )}
      {pictures.length > 0 && (
        <ul className="decor__pictures">
          {pictures.map((p, i) => (
            <li key={p.id}>
              <button type="button" className="wood__btn decor__kind" aria-label={`Hang your ${p.use} ${i + 1}`} onClick={() => moves.onHangOwn(p)}>
                <Thumb hash={p.picture} />
              </button>
              <button type="button" className="wood__btn" aria-label={`Forget your ${p.use} ${i + 1}`} onClick={() => moves.onForget(p.id)}>
                Forget
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
