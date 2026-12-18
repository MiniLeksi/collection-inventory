// The own templates as a screen uses them: the list (re-read after sync), making, changing, deleting and the
// background picture. Edits show at once and are saved when the owner pauses (looks/templateDrafts.ts).
import { useEffect, useState } from 'react';
import type { CollectionDb } from '../data/db';
import { loadPhoto, PhotoError, savePhoto, shrinkImage } from '../data/photos';
import { addTemplate, listTemplates, removeTemplate, updateTemplate } from '../data/templatesRepo';
import { TemplateError, type Template, type TemplateLook, type TemplatePatch } from '../domain/template';
import { createDraftSaver } from '../looks/templateDrafts';
import { usePhotoUrl } from './photoUrl';

/** Longest side of a background picture (decision 103): sharp on a phone, small in its storage. */
const PICTURE_PX = 1400;
const NEW_PICTURE_DIM = 70;

function words(error: unknown): string {
  const { name, inner } = (error ?? {}) as { name?: string; inner?: { name?: string } };
  if (name === 'QuotaExceededError' || inner?.name === 'QuotaExceededError') return 'That picture is too big to keep on this device. Try another one.';
  if (error instanceof TemplateError || error instanceof PhotoError) return error.message;
  return 'That could not be saved. Please try again.';
}

export interface Templates {
  shown: Template[];
  /** How many wait over the limit of six, after two devices made some before syncing. */
  waiting: number;
  /** What went wrong last, in words for the owner; empty when nothing did. */
  message: string;
  clearMessage(): void;
  make(look: TemplateLook): Promise<Template | undefined>;
  change(id: string, patch: TemplatePatch): void;
  setPicture(template: Template, file: Blob): Promise<void>;
  remove(id: string): Promise<void>;
}

interface Show {
  list: (list: { shown: Template[]; waiting: number }) => void;
  error: (message: string) => void;
}

/** Saving and re-reading, made once per screen: the database and the sync never change under it. */
function createStore(db: CollectionDb, onSaved: () => void, show: Show) {
  const reload = async (): Promise<void> => {
    try {
      const found = await listTemplates(db);
      show.list({ shown: saver.overlay(found.shown), waiting: found.waiting.length });
    } catch {
      show.error('Your templates could not be read. Close the app and open it again.');
    }
  };
  const saver = createDraftSaver(
    async (id, patch) => {
      await updateTemplate(db, id, patch);
      onSaved();
      await reload();
    },
    (error) => {
      show.error(words(error));
      void reload();
    },
  );
  return { saver, reload };
}

/** The stored list with the unsaved edits on top, read again whenever `version` changes. */
function useList(db: CollectionDb, version: unknown, { onSaved, onError }: { onSaved: () => void; onError: (message: string) => void }) {
  const [list, setList] = useState<{ shown: Template[]; waiting: number }>({ shown: [], waiting: 0 });
  const [{ saver, reload }] = useState(() => createStore(db, onSaved, { list: setList, error: onError }));
  useEffect(() => void Promise.resolve().then(reload), [reload, version]);
  // Nothing typed is lost when the app goes to the background or this screen goes away.
  useEffect(() => {
    const save = () => void saver.flush();
    window.addEventListener('pagehide', save);
    document.addEventListener('visibilitychange', save);
    return () => {
      window.removeEventListener('pagehide', save);
      document.removeEventListener('visibilitychange', save);
      save();
    };
  }, [saver]);
  return { list, setList, saver, reload };
}

export function useTemplates(db: CollectionDb, version: unknown, onSaved: () => void): Templates {
  const [message, setMessage] = useState('');
  const { list, setList, saver, reload } = useList(db, version, { onSaved, onError: setMessage });
  const change = (id: string, patch: TemplatePatch) => {
    saver.change(id, patch);
    setList((l) => ({ ...l, shown: saver.overlay(l.shown) }));
  };
  /** Does one write, then re-reads; what goes wrong becomes words. */
  async function write<T>(action: () => Promise<T>): Promise<T | undefined> {
    setMessage('');
    try {
      const result = await action();
      onSaved();
      await reload();
      return result;
    } catch (error) {
      setMessage(words(error));
      return undefined;
    }
  }
  return {
    ...list,
    message,
    clearMessage: () => setMessage(''),
    make: (look) => write(() => addTemplate(db, look)),
    change,
    async setPicture(template, file) {
      await write(async () => {
        await saver.flush(); // or a "Remove" still waiting to be saved would take the new picture away
        const picture = await savePhoto(db, await shrinkImage(file, PICTURE_PX));
        await updateTemplate(db, template.id, { picture, ...(template.picture ? {} : { dim: NEW_PICTURE_DIM }) });
      });
    },
    async remove(id) {
      saver.drop(id);
      await write(() => removeTemplate(db, id));
    },
  };
}

/** A picture that may still be on its way from another device: looked for again after every sync. */
export function useArrivingPhotoUrl(db: CollectionDb, hash: string | undefined, version: unknown): string | undefined {
  const [here, setHere] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    void (hash ? loadPhoto(db, hash) : Promise.resolve(undefined)).then(
      (row) => !cancelled && setHere(row ? hash : undefined),
      () => {}, // the picture stays hidden; the look works without it
    );
    return () => void (cancelled = true);
  }, [db, hash, version]);
  return usePhotoUrl(here === hash ? here : undefined);
}
