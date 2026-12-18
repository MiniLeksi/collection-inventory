// Reading and writing own templates (spec T1 to T6, decision 117), like itemsRepo.ts does for items: every write also
// records template changes in the same transaction, so it syncs and goes into backups. The per-device choice of
// template is not here: it never syncs (looks/phoneLook.ts).
import { checkTemplatePatch, newTemplateName, OWN_TEMPLATE_LIMIT, splitByLimit, TemplateError, type Template, type TemplateLook, type TemplatePatch } from '../domain/template';
import { DELETED, TEMPLATE_ENTITY } from '../sync/change';
import { recordEntityChanges, type ChangeTarget, type CollectionDb } from './db';

const target = (id: string): ChangeTarget => ({ id, entity: TEMPLATE_ENTITY });

/** The own templates: the six shown, and any waiting over the limit after a merge (T2). */
export async function listTemplates(db: CollectionDb): Promise<{ shown: Template[]; waiting: Template[] }> {
  return splitByLimit(await db.templates.toArray());
}

/** Makes a template from a look ("make your own from this"), named "My look N". Refused when there are six (T2). */
export async function addTemplate(db: CollectionDb, look: TemplateLook, now: Date = new Date()): Promise<Template> {
  return db.transaction('rw', db.templates, db.changes, db.meta, async (tx) => {
    const all = await db.templates.toArray(); // waiting ones count too, so a merge never grows past the limit
    const count = all.length;
    if (count >= OWN_TEMPLATE_LIMIT) throw new TemplateError(`You can keep ${OWN_TEMPLATE_LIMIT} templates. Delete one first.`);
    const checked = checkTemplatePatch({ ...look, name: newTemplateName(count, all.map((t) => t.name)) });
    const template = { ...checked, id: crypto.randomUUID(), createdAt: now.toISOString() } as Template;
    await db.templates.add(template);
    const { id, ...fields } = template;
    await recordEntityChanges(tx, target(id), fields);
    return template;
  });
}

/** Changes only the given details, checked first; a bad value records nothing. */
export async function updateTemplate(db: CollectionDb, id: string, patch: TemplatePatch): Promise<void> {
  const checked = checkTemplatePatch(patch);
  await db.transaction('rw', db.templates, db.changes, db.meta, async (tx) => {
    const current = await db.templates.get(id);
    if (!current) throw new TemplateError('This template was deleted, maybe on another device.');
    const next: Record<string, unknown> = { ...current, ...checked };
    for (const [key, value] of Object.entries(next)) if (value === undefined) delete next[key];
    await db.templates.put(next as unknown as Template);
    await recordEntityChanges(tx, target(id), checked);
  });
}

/** Deletes it here and records a delete marker, so other devices delete it too. Its picture stays stored, like photos. */
export async function removeTemplate(db: CollectionDb, id: string): Promise<void> {
  await db.transaction('rw', db.templates, db.changes, db.meta, async (tx) => {
    await db.templates.delete(id);
    await recordEntityChanges(tx, target(id), { [DELETED]: true });
  });
}
