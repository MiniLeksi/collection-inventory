// What can be done with an open case (packages P11a and P11b, spec CH2, CH14 and CH15; the prototype's CD panel):
// move it, take it apart, give it your own photos, say you do not have it, or put it in the unpacking box.
import { useRef, useState } from 'react';
import { PhotoError, savePhoto, shrinkImage } from '../../data/photos';
import { useDb } from '../../ui/DbContext';
import type { CdSide, ChoirCd } from '../choir';

export interface CardActions {
  apart: boolean;
  onApart: () => void;
  onMove: (d: 1 | -1) => void;
  onPhoto: (which: CdSide, hash: string) => void;
  onLose: () => void;
  onFound: () => void;
  onFree: () => void;
  onBox: () => void;
  onClose: () => void;
}

const WORDS = {
  cover: { use: 'Use a photo of the case', back: 'Back to the first cover' },
  disc: { use: 'Use a photo of the disc', back: 'Back to the first disc' },
  back: { use: 'Use a photo of the back', back: 'Back to the plain back' },
};

const button = 'button button--secondary';

/** Takes a picture, keeps it and puts it on the case, the disc or the back; with one on already, takes it off. */
function Photo({ which, has, onPhoto, onError }: { which: CdSide; has: boolean; onPhoto: CardActions['onPhoto']; onError: (words: string) => void }) {
  const db = useDb();
  const input = useRef<HTMLInputElement>(null);
  const take = async (file: File) => {
    onError('');
    try {
      if (!file.type.startsWith('image/')) throw new PhotoError('That picture could not be read.');
      onPhoto(which, await savePhoto(db, await shrinkImage(file)));
    } catch (error) {
      onError(error instanceof PhotoError ? error.message : 'That picture could not be saved.');
    }
  };
  return (
    <>
      <button type="button" className={button} onClick={() => (has ? onPhoto(which, '') : input.current?.click())}>
        {WORDS[which][has ? 'back' : 'use']}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-photo={which}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0];
          e.currentTarget.value = '';
          if (file) void take(file);
        }}
      />
    </>
  );
}

/** Owned: say you do not have it, or put it in the box. A kept place: found it, or free the place. */
function Owning({ missing, onLose, onFound, onFree, onBox }: { missing: boolean } & Pick<CardActions, 'onLose' | 'onFound' | 'onFree' | 'onBox'>) {
  if (missing)
    return (
      <>
        <button type="button" className={button} onClick={onFound}>
          Found it
        </button>
        <button type="button" className={button} onClick={onFree}>
          Give up its place
        </button>
      </>
    );
  return (
    <>
      <button type="button" className={button} onClick={onLose}>
        I don’t have it, only keep its place
      </button>
      <button type="button" className={button} onClick={onBox}>
        In the unpacking box
      </button>
    </>
  );
}

export function ChoirCard({ cd, apart, onApart, onMove, onPhoto, onClose, ...owning }: { cd: ChoirCd } & CardActions) {
  const [problem, setProblem] = useState('');
  return (
    <div className="choir__card">
      <p className="choir__name">
        <b>{cd.item.names[0]}</b>
        {cd.item.creator && ` · ${cd.item.creator}`}
        {cd.missing && ' · not yours yet'}
      </p>
      {problem && (
        <p className="field__error" role="alert">
          {problem}
        </p>
      )}
      <div className="choir__buttons">
        <button type="button" className={button} autoFocus onClick={onApart}>
          {apart ? 'Put together' : 'Take apart'}
        </button>
        <button type="button" className={button} onClick={() => onMove(-1)}>
          One place earlier
        </button>
        <button type="button" className={button} onClick={() => onMove(1)}>
          One place later
        </button>
        <Photo which="cover" has={!!cd.cover} onPhoto={onPhoto} onError={setProblem} />
        <Photo which="disc" has={!!cd.disc} onPhoto={onPhoto} onError={setProblem} />
        <Photo which="back" has={!!cd.back} onPhoto={onPhoto} onError={setProblem} />
        <Owning missing={cd.missing} {...owning} />
        <button type="button" className="button button--primary" onClick={onClose}>
          Back to the wheel
        </button>
      </div>
    </div>
  );
}
