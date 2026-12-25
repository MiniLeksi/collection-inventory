# ADR 0006: Merging changes, latest edit per field wins

- Status: accepted
- Date: 2026-12-15

## Context

Both devices can change the collection while offline (decision 10). When they sync, their changes must merge predictably and without losing unrelated edits.

## Options considered

- **Whole item, latest wins:** simple, but an edit to the price on the phone would erase an edit to the genre on the laptop.
- **Ask the owner on every clash:** no data lost, but it interrupts the owner over trivial things.
- **Per field, latest wins, using hybrid logical clocks:** unrelated edits both survive. A real clash (the same field changed on both devices) resolves to the later edit, the same way on every device.

## Decision

Each device writes only its own append-only change files (`changes/<device>/<n>.json`) in the Dropbox App Folder, so two devices never write the same file. Each change records the item, the field, the new value and a hybrid logical clock stamp. When merging, the newest stamp wins per field. A delete is kept as a marker (tombstone) so it cannot come back. Photos are stored once under the hash of their content (`photos/<hash>.webp`), so they never clash.

## Consequences

- The merge is a pure function, which makes it easy to test: the same changes in any order give the same result.
- In a true clash, the earlier edit is overwritten. At this scale (one owner, two devices) that is rare and acceptable.
- The change files grow over time. A periodic snapshot compacts them, and that compaction must be tested as well.

## Implementation notes (slice 3a, 2026-12-15)

- Files: `src/sync/clock.ts` (hybrid clock, stamps that sort as text), `merge.ts` (rebuilds an item from its changes), `sync.ts` (one round: send, then receive and merge), `remote.ts` (the storage interface).
- Online layout: `changes/<deviceId>/<firstSeq>-<lastSeq>.json`. A device writes only to its own folder, so two devices never write the same file. The numbers in the file name let a device skip files it has already read without opening them.
- Delete is a `_deleted` field like any other. A newer `_deleted: false` brings the item back, which is how the 10-second Undo (F1) will work. An edit on another device does not undo a delete.
- Not built yet: the periodic snapshot that compacts old change files. It is not needed below about 1000 items.
- Since 2026-12-25 (B-050, decision 200) a change file can also hold changes made elsewhere that came in from a backup file: they travel at the end of the importing device's own file and keep their own names and numbers (`src/sync/passOn.ts`).
