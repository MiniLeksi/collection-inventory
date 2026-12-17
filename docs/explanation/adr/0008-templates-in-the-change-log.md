# ADR 0008: Own templates travel in the same change log as items, marked by an `entity`

- Status: accepted (decision 117, package P3a)
- Date: 2026-12-17

## Context

Templates made on the laptop must reach the phone and the other way (decision 105), and survive backups. Until now every change in the change log (ADR 0006) was about an item, named by `itemId`. Devices with the live app version will go on syncing with devices that have the new one for a while, and they must not break, show odd items or lose data. The implementation plan left the shape of this to P4a; P3 came first, so it is decided here, in a way the rooms can reuse.

## Options considered

- **A second sync, with its own folder in Dropbox** (`templates/…`). Older devices would never see it. But it needs its own numbering, its own "how far did I read", its own backup handling: a second copy of the trickiest code, for six small records.
- **The same change log, with the template's id in `itemId` and a prefix** (`template:…`). Simple, but the kind of thing is hidden in a string, and every reader must remember to parse it.
- **The same change log, with an optional `entity` field.** A change without it is an item change, as every old change is. A template change says `entity: "template"` and keeps the template's id in `itemId`, so the existing index, sending, numbering, clocks and backups work unchanged.

## Decision

The optional `entity` field. Item changes are written exactly as before, with no `entity` at all. The item rule only looks at changes without one; the template rule only at `"template"`. A change of a kind this version does not know is stored and passed on, never shown.

Why older app versions are safe: they build an item only when both `type` and `names` have arrived, and a template never has either detail, so an older device makes nothing of a template. It stores the changes, sends them on, and puts them in its backups. When it updates, database version 4 builds those templates from the changes it kept. This was checked by running the live version's own code against a change file and a backup made by the new one: no new item, nothing lost.

## Consequences

- One sync and one backup format for everything; the backup format version stays 1, so older versions still open new backups.
- Rule for later kinds (the rooms, P4): never use `type` or `names` as a detail name, and add the kind to `entity`.
- A template's id and an item's id share `itemId`; both are random UUIDs, so they cannot meet.
- Database version 4 adds the `templates` table. Like every version, it is never reverted.
