# ADR 0007: A series is a shared name, not its own record

- Status: accepted (replaces the "Series is its own record" line of spec section 2)
- Date: 2026-12-15

## Context

The spec planned Series as a separate record (a name plus alternative names) that manga, figures and Funko Pops point to. Slice 4 stored the series as plain text to stay thin (decision 32). Slice 5 needs series to group items and find missing volumes, so it has to choose.

## Options considered

- **Series as its own record:** one place to rename a series or give it alternative names. But it is a second kind of thing to create, pick, edit, delete and sync, with new questions (what happens to items when a series is deleted on one device while the other adds a figure to it?).
- **Series as a shared name:** a manga's name is its series title (spec section 2); figures and Funko Pops have a Series text field with suggestions. Items whose series names match (ignoring case and accents) belong together. Nothing new to sync.

## Decision

Series as a shared name. A figure or Funko Pop whose Series matches one of a manga's alternative names (for example "JJK") joins that manga's series, so alternative names still work.

## Consequences

- No series record, no series picker with "create new": the Series field suggests names already used.
- Renaming a series means editing each item. With fewer than 1000 items this is rare. If it becomes a chore, a "Rename series" action can update all items in one go later.
- A typo in a figure's series makes a separate series. The suggestions make this unlikely, and the series list makes it easy to spot.
