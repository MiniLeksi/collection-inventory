// Saving edits to own templates a moment after the owner pauses: dragging a colour or the darkening slider shows at
// once and records one change, not hundreds (spec T1). What is not saved yet is laid over what is stored.
import type { Template, TemplatePatch } from '../domain/template';

export interface DraftSaver {
  /** Adds to what will be saved, and waits again. */
  change(id: string, patch: TemplatePatch): void;
  /** Saves everything now, for when the app is closing. */
  flush(): Promise<void>;
  /** Forgets the unsaved edits of a template that is being deleted. */
  drop(id: string): void;
  overlay(templates: readonly Template[]): Template[];
}

function patched(template: Template, patch: TemplatePatch | undefined): Template {
  if (!patch) return template;
  const next: Record<string, unknown> = { ...template, ...patch };
  for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key]; // a removed picture
  return next as unknown as Template;
}

export function createDraftSaver(save: (id: string, patch: TemplatePatch) => Promise<void>, onError: (error: unknown) => void, delayMs = 400): DraftSaver {
  const pending = new Map<string, TemplatePatch>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function flush() {
    clearTimeout(timer);
    const all = [...pending];
    pending.clear();
    for (const [id, patch] of all) await save(id, patch).catch(onError);
  }

  return {
    change(id, patch) {
      pending.set(id, { ...pending.get(id), ...patch });
      clearTimeout(timer);
      timer = setTimeout(() => void flush(), delayMs);
    },
    flush,
    drop: (id) => void pending.delete(id),
    overlay: (templates) => templates.map((t) => patched(t, pending.get(t.id))),
  };
}
