# ADR 0009: The rooms are saved as parts, each a kind in the change log

- Status: accepted (decision 121, package P4a)
- Date: 2026-12-18

## Context

The Library and the Crypt must be saved on the laptop, reach a second laptop through Dropbox, and survive backups (plan, section 4). Two laptops may change the rooms between two syncs. The prototype saved the whole of both rooms as one value in the browser; that cannot be merged: the later save would wipe the other laptop's work. ADR 0008 already set the rule for new kinds of saved things: the same change log as items, marked by an `entity`.

The question is how finely to cut the rooms. Too coarse (a whole room, a whole bookcase with all its books), and two edits on two laptops overwrite each other. Too fine (a book's x on its own, its shelf on its own), and two moves of the same book on two laptops can mix: the x of one with the shelf of the other, a place neither laptop chose.

## Options considered

- **One value per room.** Simple, but any two edits on two laptops collide, and the later wipes the earlier.
- **One part per thing, each detail its own value** (x, shelf, angle separately). Fine-grained, but two moves of one book can mix into a place nobody chose, perhaps inside another book.
- **One part per thing, with a few whole details** (chosen). A bookcase, a wall shelf, a decoration, a poster or sticker, the place of a thing, the look of a thing, the box's order, a series' numbering and each room's settings are separate parts. Each part has details; a detail that belongs together (a place: room, board, x, pose, angle) is one value.

## Decision

The third option. The parts and their details are described in `src/room/parts.ts`.

- **A thing's place and its look are parts of their own** (ids `place:<thing>` and `look:<thing>`), not details of the item. Moving a book never edits the book, so a move on the laptop and a new price on another device never meet.
- **Moving is one change.** The whole place is one value, so of two moves of the same book the later one wins whole, on both laptops. A move on one laptop and a new colour on the other are both kept, because they are different parts.
- **A bookcase's rows and dividers are each one value.** Changing a row's height on one laptop and adding a row on the other keeps the later of the two. ASSUMPTION: carpentry on the same bookcase on two laptops between two syncs is rare enough for this.
- **The unpacking box's order is one value.** An item without a place is in the box anyway (plan, section 4); only the order can be lost to the other laptop's later order.
- **Fixed ids where two laptops would make the same thing:** `room:lib`, `room:crypt`, `box`, `series:<name>`.
- **Taking a part away clears its details** with the delete marker, so putting it back later never brings an old detail with it.
- **Each kind is its own `entity`** (`room`, `bookcase`, `wallShelf`, `place`, `look`, `decoration`, `hanging`, `box`, `series`). No part may have a detail called `type` or `names` (ADR 0008), so an older app never builds an item from one.
- **Database version 5** adds the `roomParts` table, built from the change log. After every save the touched parts are rebuilt from the log, not copied from the screen, so a change that arrived from the other laptop while the screen still showed the rooms from before is kept.
- **Own pictures of the rooms** (stickers, posters, photos of spines) are photos by hash, like item photos. Every device sends them; only a device that shows the rooms fetches them, so the phone's storage is not spent on them.

## Consequences

- One sync and one backup for everything. The backup format stays version 1; `data.json` gets a readable `rooms` list, and importing rebuilds the rooms from the change log.
- The live app (version 4) keeps room changes, shows nothing new, passes them on and backs them up. This was checked by running its own code against room changes.
- The undo history (the last 100 edits, decision 76) is not part of this: it belongs to each laptop, and comes with the rules (P4b).
- Two valid layouts can merge into an invalid one (two books on one spot). That is shown, not rewritten (plan, section 4): P4b's rules put what breaks a rule into the unpacking box, and nothing is written until the owner moves something.
- Version 5 is never reverted.
