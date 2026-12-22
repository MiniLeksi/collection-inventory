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
  onPhoto: (photo: { which: CdSide; hash: string; n?: number }) => void;
  /** The disc the buttons are about, from 1 (spec CH17). */
  picked: number;
  onPick: (n: number) => void;
  /** True when there is one more. */
  onAddDisc: () => Promise<boolean>;
  onTakeDisc: (n: number) => void;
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
function Photo({ which, has, words = WORDS[which], onHash, onError }: { which: CdSide; has: boolean; words?: { use: string; back: string }; onHash: (hash: string) => void; onError: (words: string) => void }) {
  const db = useDb();
  const input = useRef<HTMLInputElement>(null);
  const take = async (file: File) => {
    onError('');
    try {
      if (!file.type.startsWith('image/')) throw new PhotoError('That picture could not be read.');
      onHash(await savePhoto(db, await shrinkImage(file)));
    } catch (error) {
      onError(error instanceof PhotoError ? error.message : 'That picture could not be saved.');
    }
  };
  return (
    <>
      <button type="button" className={button} onClick={() => (has ? onHash('') : input.current?.click())}>
        {words[has ? 'back' : 'use']}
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

/** The discs in the case: with several, each by its number to pick; the picked one's photo, taking it out, and one more. */
function Discs({ discs, picked, onPick, onPhoto, onAddDisc, onTakeDisc, onError }: { discs: readonly string[]; onError: (words: string) => void } & Pick<CardActions, 'picked' | 'onPick' | 'onPhoto' | 'onAddDisc' | 'onTakeDisc'>) {
  const count = discs.length;
  const several = count > 1;
  const adding = useRef<HTMLButtonElement>(null);
  const add = async () => {
    if (await onAddDisc()) onPick(count + 1);
  };
  const takeOut = () => {
    // With one disc left this button goes: the focus stays in the case, so its keys go on working.
    if (count === 2) adding.current?.focus();
    onTakeDisc(picked);
  };
  // One element in both cases, so that the button pressed stays the same one and keeps the focus.
  return (
    <div className={several ? 'choir__discRow' : 'choir__discRow choir__discRow--one'}>
      {several && (
        <div className="choir__discs" role="group" aria-label="Discs">
          {discs.map((_, i) => (
            <button key={i} type="button" className={button} aria-label={`Disc ${i + 1}`} aria-pressed={i + 1 === picked} onClick={() => onPick(i + 1)}>
              {i + 1}
            </button>
          ))}
        </div>
      )}
      <Photo which="disc" has={!!discs[picked - 1]} words={several ? { use: `Use a photo of disc ${picked}`, back: `Back to the first disc ${picked}` } : undefined} onHash={(hash) => onPhoto({ which: 'disc', hash, n: picked })} onError={onError} />
      {several && (
        <button type="button" className={button} onClick={takeOut}>
          {`Take disc ${picked} out`}
        </button>
      )}
      <button ref={adding} type="button" className={button} onClick={() => void add()}>
        Add a disc
      </button>
    </div>
  );
}

export function ChoirCard({ cd, apart, picked, onApart, onMove, onPhoto, onPick, onAddDisc, onTakeDisc, onClose, ...owning }: { cd: ChoirCd } & CardActions) {
  const [problem, setProblem] = useState('');
  return (
    <div className="choir__card">
      <p className="choir__name">
        <b>{cd.item.names[0]}</b>
        {cd.item.creator && ` · ${cd.item.creator}`}
        {cd.discs.length > 1 && ` · ${cd.discs.length} discs`}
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
        <Photo which="cover" has={!!cd.cover} onHash={(hash) => onPhoto({ which: 'cover', hash })} onError={setProblem} />
        <Photo which="back" has={!!cd.back} onHash={(hash) => onPhoto({ which: 'back', hash })} onError={setProblem} />
        <Discs discs={cd.discs} picked={picked} onPick={onPick} onPhoto={onPhoto} onAddDisc={onAddDisc} onTakeDisc={onTakeDisc} onError={setProblem} />
        <Owning missing={cd.missing} {...owning} />
        <button type="button" className="button button--primary" onClick={onClose}>
          Back to the wheel
        </button>
      </div>
    </div>
  );
}
