// Saving own templates on one device (spec T2, T3, T6; decision 117): each edit is recorded as template changes,
// so it syncs, and the per-device choice is never recorded.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { TemplateError, type TemplateLook } from '../domain/template';
import { TEMPLATE_ENTITY } from '../sync/change';
import { CollectionDb } from './db';
import { listItems } from './itemsRepo';
import { addTemplate, listTemplates, removeTemplate, updateTemplate } from './templatesRepo';

let db: CollectionDb;
beforeEach(() => {
  db = new CollectionDb(`test-${crypto.randomUUID()}`);
});
afterEach(async () => {
  await db.delete();
});

const look: TemplateLook = { bg: '#140e09', ink: '#f0e2c8', accent: '#f2b65e', have: '#e3c48f', miss: '#f2b49a', body: 'alegreya', heading: 'grenze', dim: 70 };
const at = (n: number) => new Date(Date.UTC(2026, 11, 17, 10, n));

describe('own templates on one device', () => {
  it('never gives a new template the name of one that is there: after deleting “My look 1” of three, the next is “My look 4”', async () => {
    const first = await addTemplate(db, look, at(0));
    await addTemplate(db, look, at(1));
    await addTemplate(db, look, at(2));
    await removeTemplate(db, first.id);
    expect((await addTemplate(db, look, at(3))).name).toBe('My look 4');
  });
  it('makes one from a look, named after how many there are, and records it as template changes', async () => {
    const made = await addTemplate(db, look, at(0));
    expect(made).toMatchObject({ ...look, name: 'My look 1', createdAt: at(0).toISOString() });
    expect((await listTemplates(db)).shown).toEqual([made]);

    const changes = await db.changes.where('itemId').equals(made.id).toArray();
    expect(changes.length).toBeGreaterThan(0);
    expect(changes.every((c) => c.entity === TEMPLATE_ENTITY)).toBe(true);
    expect(await listItems(db)).toEqual([]);
  });

  it('gives each template its own id', async () => {
    const a = await addTemplate(db, look, at(0));
    const b = await addTemplate(db, look, at(1));
    expect(a.id).not.toBe(b.id);
    expect((await listTemplates(db)).shown.map((t) => t.name)).toEqual(['My look 1', 'My look 2']);
  });

  it('T2: refuses a seventh in plain words, and records nothing for it', async () => {
    for (let i = 0; i < 6; i += 1) await addTemplate(db, look, at(i));
    const before = await db.changes.count();
    await expect(addTemplate(db, look, at(7))).rejects.toThrow(new TemplateError('You can keep 6 templates. Delete one first.'));
    expect(await db.changes.count()).toBe(before);
  });

  it('T2: after deleting one, another can be made', async () => {
    const first = await addTemplate(db, look, at(0));
    for (let i = 1; i < 6; i += 1) await addTemplate(db, look, at(i));
    await removeTemplate(db, first.id);
    await expect(addTemplate(db, look, at(7))).resolves.toMatchObject({ name: 'My look 7' });
  });

  it('records only what was changed, tidied', async () => {
    const made = await addTemplate(db, look, at(0));
    const before = await db.changes.count();
    await updateTemplate(db, made.id, { bg: '#AABBCC', name: '  Shop  ' });
    expect(await db.changes.count()).toBe(before + 2);
    expect((await listTemplates(db)).shown[0]).toMatchObject({ bg: '#aabbcc', name: 'Shop', ink: look.ink });
  });

  it('T6: refuses a bad colour and records nothing', async () => {
    const made = await addTemplate(db, look, at(0));
    const before = await db.changes.count();
    await expect(updateTemplate(db, made.id, { ink: 'blue' })).rejects.toThrow(TemplateError);
    expect(await db.changes.count()).toBe(before);
    expect((await listTemplates(db)).shown[0]?.ink).toBe(look.ink);
  });

  it('sets and takes away a background picture', async () => {
    const made = await addTemplate(db, look, at(0));
    const picture = 'b'.repeat(64);
    await updateTemplate(db, made.id, { picture });
    expect((await listTemplates(db)).shown[0]?.picture).toBe(picture);
    await updateTemplate(db, made.id, { picture: undefined });
    expect((await listTemplates(db)).shown[0]).not.toHaveProperty('picture');
  });

  it('says so when the template is gone (deleted on another device meanwhile)', async () => {
    await expect(updateTemplate(db, 'gone', { name: 'x' })).rejects.toThrow(TemplateError);
  });

  it('deletes with a marker, so other devices delete it too', async () => {
    const made = await addTemplate(db, look, at(0));
    await removeTemplate(db, made.id);
    expect((await listTemplates(db)).shown).toEqual([]);
    const marker = (await db.changes.where('itemId').equals(made.id).toArray()).find((c) => c.field === '_deleted');
    expect(marker).toMatchObject({ value: true, entity: TEMPLATE_ENTITY });
  });

  it('keeps item changes exactly as before: no entity on them', async () => {
    const { addItem } = await import('./itemsRepo');
    const { createItem, emptyInput } = await import('../domain/item');
    await addItem(db, createItem({ ...emptyInput('Book'), names: ['Dune'], creator: 'Frank Herbert' }, at(0), 'b1'));
    const changes = await db.changes.where('itemId').equals('b1').toArray();
    expect(changes.every((c) => !('entity' in c))).toBe(true);
  });
});
