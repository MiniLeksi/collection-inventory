# Handoff: read this first

For any Claude agent (or person) starting work on this repo, on any machine. Written 2026-12-17 (request 96). It says what the project is, where it stands, what to read, how to work, and the traps. Keep it current: when something here stops being true, fix this page in the same commit.

## 1. The project in five lines

- **Nevermore** (until 2026-12-17 called Shelf) tracks the manga, books, CDs, figures and Funko Pops its owner has and wants, so they never buy the same thing twice.
- It is an installable web app (React, TypeScript, a local database in the browser), live at https://minileksi.github.io/collection-inventory/, on a Windows laptop and an iPhone.
- The devices stay in step through the owner's own Dropbox; it works offline.
- The laptop is for enjoying and arranging the collection (gothic rooms); the iPhone is for checking in a shop ("Do I have this?").
- The repo is **public**.

## 2. The people

- **MiniLeksi** owns the app and uses it. Not technical: never ask them about code, tools or frameworks. Decide, record the decision, and explain it in plain words.
- **Stefan Marinkov** builds it with Claude and makes design calls with the owner. Every commit credits him (CLAUDE.md).
- MiniLeksi is "she" (as Stefan refers to her); use "they" for Stefan unless told otherwise.
- A start page for MiniLeksi's first session (which files to read, in which order, and the first prompt) mirrors section 4 of this page and section 10 of [the implementation plan](implementation-plan.md).

## 3. Where it stands (2026-12-20)

| Part | State |
|---|---|
| The app's first build (spec F1 to F17) | Done and live: items with photos, wishlist, forgiving search, filters, series and missing volumes, backup, Dropbox sync, looks. 219 unit tests and the browser tests pass |
| Name and icon | Nevermore and the approved icon are in the app (decisions 104 and 108) |
| The new design | Approved as prototypes (decision 100): the laptop's gothic rooms and the look-only iPhone. Not in the app yet |
| Guard rails (P0) | Built 2026-12-17 (decision 114): lint with the size limits, the secret scan, coverage, `fast-check` and axe. `npm run check` now includes lint. 36 old warnings are listed in [what's missing](whats-missing.md) |
| The phone's pages (P2a) | Built 2026-12-17 (decision 118): under 700 px wide the app is the look-only phone: Books, CDs, Figures and Search, Show, Group, Sort, the item page, Search with its categories, Settings for Dropbox. P2b added 2026-12-18 (decision 119): each page's own search, Filter, and "All of ..." from an item. The template screens followed in P3b |
| Own templates (P3a, P3b) | Data built 2026-12-17 (decision 117, ADR 0008): templates sync in the change log, database version 4, six at most, the per-device choice. Screens built 2026-12-18 (decision 120): the Look part of the phone's Settings and "Phone templates" in the laptop's Settings |
| The rooms' data (P4a) | Built 2026-12-18 (decision 121, ADR 0009): database version 5, the rooms saved as parts in the change log, in backups, and only fetched by a device that shows them. Nothing shows the rooms yet; the rules are P4b |
| The room rules (P4b) | Built 2026-12-19 (decisions 122 to 126) in `src/room/`: what stands on what, placing and taking, sizes, carpentry, bookcases and shelves along the wall, the two rooms and their shared box, bookcase looks. Each rule is checked step by step against the approved prototype; the stages and the traps are below under "How P4b is built" |
| Find a picture (P1a and P1b) | Built 2026-12-17 (decisions 115 and 116): a **Find a picture** button on the book, manga and CD form searches Open Library, AniList and MusicBrainz with the Cover Art Archive, and a tapped match is kept as a photo with its credit |
| The rooms' promises (P4c) | Built 2026-12-19 (decisions 127 to 129, spec R1 to R10): random lists of every room action in both rooms, with undo, redo and saving, checked after every step by a checker written apart from the rules; the edge cases tried on purpose. Found and fixed seven bugs (B-008 to B-014). Also new app code the promises needed: the undo history (`src/room/history.ts`) and rooms to saved parts and back (`src/room/saving.ts`). How it is built is below |
| The Library, looking only (P5a) | Built 2026-12-20 (decisions 131 and 132, spec L1 to L10): the owner's manga and books on the bookcases, behind Settings → "Try the new rooms". Nothing can be moved yet. How it is built is below under "How P5a is built" |
| The Library's speed (P5b) | Built 2026-12-20 (decision 134, spec L11 and L12): only the stretch of wall near the window is drawn, every book stays a button; saved places are checked only against their neighbours. 2,000 books open in about 0.2 s here (was 1 s). How it is built is below under "How P5b is built" |
| Moving things, stage 1 (P6) | Built and reviewed 2026-12-20 (decisions 135 to 138, spec M1 to M8): the arrows move a book, Delete puts it in the box after asking, Ctrl Z and Ctrl Y undo and redo also after a reload, and never take back another device's change. How it is built is below under "How P6 is built" |
| Moving things, stage 2 (P6) | Built and reviewed 2026-12-20 (decisions 139 to 144, spec M9 to M16): drag a book with the mouse or a finger, an outline where it lands, Move left and Move right buttons, Undo and Redo buttons, the room's own yes/no question, and a press and a drop made quicker with 2,000 books |
| Carpentry on screen (P7a) | Built 2026-12-20 (decisions 145 to 148, spec W1 to W12): bookcase plates and wall shelves are buttons, a Carpentry panel beside the room for every piece of carpentry, keys on the wood, Make a gap after it; all through the room session. How it is built is below under "How P7a is built" |
| The prototype's panels (P7b) | Built and reviewed 2026-12-20 (decisions 149 to 151, spec W13 and W14): the panel looks as in the approved prototype, with picture buttons, and choosing a book no longer moves the room on a narrow window. How it is built is below under "How P7b is built" |
| How a book looks (P8) | Built 2026-12-20 (decisions 152 to 155, spec K1 to K10, bugs B-023 and B-024), waiting for review: a panel for one book, from **Change its look** or `L`. How it is built is below under "How P8 is built" |
| The unpacking box (P9) | Built 2026-12-20 (decisions 156 to 161, spec U1 to U8, bug B-028), waiting for review: new books wait in the box, a panel beside the room. How it is built is below under "How P9 is built" |
| What comes next | [The implementation plan](implementation-plan.md): packages P1 to P14, each with its model. **Done up to P14, the whole check (decisions 189 and 190; the "try to break it" pass is [adversarial-pass.md](adversarial-pass.md)). The owner approved the P14 screenshots. Next: the owner's test script in [what's missing](whats-missing.md); after that the packages are done (milestone M3)**; dragging wood with the mouse or a finger is not in any package's line yet (see [what's missing](whats-missing.md)); the owner's shop test of the phone (milestone M1) can happen any time |
| Waiting for the owner | Tests only their devices can do: [what's missing](whats-missing.md) |

### In progress

P8, how a book looks: built, to be reviewed. Design below under "How P8 is built". Before it, P7b, the prototype's bookcase panels: built and reviewed ("How P7b is built"); P7a (carpentry on screen) and P6, moving things. Stage 1 (the state layer, saving, undo across a reload, sync, the arrow keys and Delete) is built and reviewed; stage 2 (dragging with the mouse and touch, the landing outline, the Move buttons, the room's own question, the dragging speed budgets) is built and reviewed. Design below under "How P6 is built".

### How P9 is built

**The unpacking box** (2026-12-20, decisions 156 to 161, spec U1 to U8). No room rule changed.

- **What is in it** (`src/room/library.ts` `newBooks` and `boxThings`, `arranged.ts` `waiting`): the saved box order, then what cannot be drawn, then, in an arranged Library only, owned manga and books with no place. It is worked out, not written; the owner's next change saves it.
- **Actions** (`src/room/unpacking.ts`): each an `Act` for `session.act`, around P4b rules (`reorder`, `toBoard`, `dropInto`, `pack`), plus `deleteFromBox`.
- **Whole series** (`src/room/stacks.ts`, `ui/BoxStacks.tsx`, `ui/boxMode.ts`; decision 196): the box as stacks, `aimStack` for the outline and `dropStack`, `putStackOn` for the change, both through the same `rowOnBoard` (`src/room/row.ts`). A stack is `[data-stack]` on the page, and the Carrier holds its first volume.
- **Bookcases** are drawn by `ui/woodDrawing.ts`, with one file for each other kind (`coffinDrawing.ts`, `glassDrawing.ts`, `stoneDrawing.ts`); the glass doors are `ui/GlassDoors.tsx`. **Several moved together** (MT1 to MT9): the rules are `room/together.ts`, side by side along a shelf is `room/row.ts` (shared with a whole series, `stacks.ts`), on screen `ui/useTogether.ts` and `ui/TogetherBar.tsx`. **Side by side on a lying book** (B-048) goes further than the prototype: the comparisons with it leave those steps out and count them (`newlyShared` in `reference/compare.ts`). A coffin's measures (`coffinHalf`) are the rules' own, in `bookcase.ts`. In fast-check 5 `fc.assert` must be awaited, also for a plain `fc.property`: without it a failing test is reported as passed and only the run as a whole turns red.
- **Delete** is the only place the rooms write an item. `session.act(make, { items: [id] })` reads the item inside the same transaction; the plan says what to remove (`Plan.items`) and the undo step keeps the item (`Step.items`). Undo restores it from the change log (or the kept copy), only if it is still gone; redo deletes it only if it is unchanged. `RoomSession` tells the screen at once (`own`, joined to the items by `ownItems.ts`), App reads the items again (`onItemsChanged`), and `open()` keeps what was said over that reading.
- **Screen**: `ui/useBox.ts` (open, card, keys, focus), `ui/BoxPanel.tsx` (the panel and card), `ui/boxDrop.ts` (where on the box a carried thing is). The drag of P6 takes things from the box too (`[data-box]`), and outside the room the drawing is a `.dragghost` on the page's body.
- **Proof**: `unpacking.test.ts`, `session.box.test.ts`, the random lists of `session.box.promises.test.ts` (nothing lost or doubled, an item goes only by Delete), `ui/BoxPanel.test.tsx`, `session.test.ts` (B-028), `e2e/p9-box.spec.ts`, `e2e/p9-box-speed.spec.ts`.
- **Traps:** an effect that calls `scrollIntoView` needs braces (newer browsers return a promise, and React takes a returned value for a clean-up). The card is placed in `.library__body`; under 844 px of it the panel is under the room and the card moves into the list (a container query).

### How P8 is built

**How a book looks** (2026-12-20, decisions 152 to 155, spec K1 to K10). No room rule changed.

- **Actions** (`src/room/bookLooks.ts`): each is an `Act` for `session.act` around a P4b rule (`resize`, `plain`, `pose`, `lean`, `toBoard`), or a change to the thing's `look` (`paintBook`). A book that is gone by then is refused (`onThing`, `moving.ts`). `wordsFor` and `numberFor` turn what was typed into what is saved.
- **The same colours on a series or a row** (`src/room/dye.ts`; decision 195): a series' `colour` and `ink` are on its `series:` part, a row's on each book's look. `spineOf` asks the book, then the series, then the first colours.
- **The Roman tick** is the one change to something the `Home` does not hold. So an `Act` also gets the stored parts, and `Done` may carry `also(parts)`, which `planAction` (`editing.ts`) applies to the parts before saving and making the undo step.
- **The panel is data** (`bookPanel.ts`), drawn by the same `WoodPanel` as Carpentry; its own controls (tick, colours, Move it to, photo) are in `ui/BookControls.tsx`. `ui/BookLook.tsx` holds whether it is open, `L`, `Esc`, where the focus goes, and which of the two panels shows. `LibraryThing` gained `look` and `series` (not drawn: `sameThing` ignores them).
- **The look of all that are chosen** (K13 to K16, since 2026-12-25): the panel is `groupPanel.ts`, the actions are `looksTogether.ts`, and `relay.ts` lays one shelf out again with some things in another size or pose: touching things stay touching, the order stays, nothing leaves the shelf, or it says why not. Its random test (`looksTogether.test.ts`; more rooms with `RUNS=5000`) found that a wide book on a pile may hang over its neighbour: such pairs are only kept when neither changed.
- **The look of figures and Pops** (FP1 to FP7, since 2026-12-26): the panel is `figurePanel.ts`, the actions are `figureLooks.ts`, and the laying out again is the same `relay.ts`. A figure's `look` keeps `k` (its size) and `ratio` (the shape of its picture, taken over at its first change of size; `ui/photoShapes.ts` remembers the shapes of pictures that were on the screen). A Pop out of its box is `view: 1` on its place, as in the prototype. Which photo it shows is `photoOf` in `ui/FigureArt.tsx`.
- **A sitting figure** (FP8 to FP10, since 2026-12-26): `sit` in its `look` is the share of its height below the edge. `sizeOf` (`things.ts`) gives the room rules only what is above it, except on the floor, so `on` matters there: pass a whole `Spot` when you have one. What is drawn is `drawnBox` (`sitting.ts`), never `thing.box`, wherever a thing is drawn on the wall or in the hand. The seat is looked for by `ui/photoShapes.ts` only when a figure is made to sit. In front of the shelf below is `.book--sits` (z-index 1), and the glass doors are in front of that (2).
- **Decorations are carried like books** (DD7, since 2026-12-26): `carrier.ts` looks a thing up among the decorations too, and what is drawn while dragging is a `Drawable` (`dragShow.ts`), a thing of the collection or a decoration. A decoration is never chosen by **Select several**: `bookOf` in `useBookDrag.ts` leaves it out, `carriedBy` does not.
- **A random test that counts how often something happened** (as "at least 3 of 200 rooms ran out of room") must make it happen often. The one in `looksTogether.test.ts` had it 6 times in 200, so it failed by chance about once in 16 runs; its rooms are packed now, about 17 in 200. Measure with `RUNS=4000` before choosing such a limit.
- **Spine photo**: `ui/spinePhoto.ts` (`spineCut` is the geometry, `cutSpine` draws it), then `savePhoto`, then the hash on the `look` part.
- **Proof**: `bookLooks.test.ts`, `LibraryBook.test.tsx`, `spinePhoto.test.ts`, the random promise runs with the panel's changes (`src/room/reference/appLooks.ts`), `e2e/p8-book-look.spec.ts` (44 px, axe, focus, keyboard, touch, narrow windows, real colours, a real photo) and `e2e/p8-book-look-speed.spec.ts`.
- **Traps:** a field in a panel is keyed by what the panel is for, never by its value, and saves when removed (B-024); a slider is still keyed by its value, so the panel restores its focus by `data-control` (B-023). A press moves the panel before the field loses the focus. `useRoomKeys` must treat only `box` as the box: `L` also reaches it on a figure.

### How P7b is built

**The prototype's panels** (2026-12-20, decisions 149 to 151, spec W13 and W14). Looks only: the actions, their words and what is stored are P7a's.

- **Still data.** `woodPanel.ts` and `bookcasePanel.ts` now also say what each button looks like: `picture` (`bookcase` with the bookcase to draw, `shelf`, `plinth`), `look` (`add`, `wish`), `wide`, and a group's `layout` (`tiles`, `pair`, `rows`). `SAMPLE_BOOKCASES` are the small bookcases for "new" and "Made of".
- **Screen**: `WoodPanel.tsx` (title, Close, groups), `WoodControls.tsx` (one component per kind of control), `WoodPicture.tsx` (a bookcase through `woodDrawing`, the room's own drawing; the shelf and plinth drawings are the prototype's), `wood.css`. Colours are the `--room-*` tokens in `tokens.css`; the panel keeps the room's look in every theme. It has no animation at all.
- **The line above the room keeps its height** (since 2026-12-25, spec AB1 to AB5): the seven buttons are always there, and what is about the chosen book is a list that lies over the room (`ThisMenu.tsx`). A new action for a book goes in that list (`ForOne` in `ArrangeBar.tsx`, or `TogetherList` for several), never on the line. A button in the list closes it, unless marked `data-stay`.
- **Proof**: `woodPanelPictures.test.ts`, `WoodPicture.test.tsx`, `roomColours.test.ts` (contrast of the tokens), `e2e/p7b-panels.spec.ts` (pictures, 44 px, no sideways spill, axe and focus outline on every panel, keyboard only, touch, the longest names, all themes, narrow windows). Deliberate breaks: 19 tried, all caught (one only after the test was made stricter: the rows' grid).
- **Traps:** P7a's tests find things by `.wood__range`, `.wood button` and `#wood-title`: keep those names. The words on a choose button and its note need a space between them, or the name read out is glued ("Top shelf3 things").

### How P7a is built

**Carpentry on screen** (2026-12-20, decisions 145 to 148, spec W1 to W12). Written with the code.

- **Actions, not screens.** Every piece of carpentry is an `Act` for `session.act` (`src/room/carpenter.ts` for bookcases, wall shelves and gaps; `joinery.ts` for rows and dividers). Each finds its part on what is stored at that moment through `onWood.ts` (`onBookcase`, `onRow`, `onDivider`, `onShelf`); gone, it says "That is no longer there." and writes nothing (the room rules' `bookcaseIn(...)!` would crash on a missing id, so nothing calls the rules without that check). The rules themselves are P4b's, unchanged.
- **Asking first** (`confirmed` in `onWood.ts`): the action is made once; if the rule asks, `Said.ask` carries the question, the screen asks in the room's own question (`useWoodWork.ts`, `madeAsked`), and on yes makes the action again with `agreed` set to the question it answered. The rule answers yes only if it would ask exactly that question now; otherwise it asks again (a sync changed what is on the row). At most three rounds.
- **Names** (decision 146): `planAction` gives every action a `newName(start, neighbours)`, which is `newId(shown, start + mark + '-', every stored id + neighbours)`. The mark is random per `RoomSession` (`randomMark`); the third argument of `RoomSession` sets it in tests. `addRow` and `newDivider` take an optional `name` (unchanged without it). `Said.made` is the new part's id, so the screen chooses it and gives its button the focus.
- **A wish** (a divider that did not fit) comes back as `Said.wish`; the screen keeps it until the next change and the bookcase panel then offers "Slide the books aside for it" (`slideAsideFor` checks its rows still exist).
- **The panel is data** (`woodPanel.ts`, `bookcasePanel.ts`): `panelFor(wall, ref, kit)` gives a title, lines and groups of controls (`text`, `range`, `button`, `held`, `choose`, `pick`, `pressed`, `note`), each with its action. `WoodPanel.tsx` and `WoodControls.tsx` draw them (P7b). A `range` is not a controlled input: it shows its number while it moves and saves on the browser's `change` event (let go, or an arrow key), then is drawn again from what is stored (its React key holds the stored value), so a refusal puts it back.
- **Choosing**: plates (`Plate`) and wall shelves (`ShelfButton`) in `WoodButtons.tsx` are drawn for every bookcase, also far away, in reading order (`woodOrder.ts`); the plate was taken out of `BookcaseArt`. Focus or a press on one chooses it (`useCarpentry` in `LibraryWood.tsx`); `refOf` and `resolved` in `woodPanel.ts` pick the new part after an add and fall back to the bookcase or the wall when a part is gone. `LibraryThing` gained `boardId`, `bookcase` and `column` (for counting things per row and the reading order; they are not drawn, so `sameThing` ignores them).
- **Proof**: `carpenter.test.ts` (questions, asking again, names with a spoilt part and two devices adding at once, gone parts, rename limits, no item writes, one undo step each); `LibraryWood.test.tsx` (the screen on the real database: choosing, a slider saved when let go and undone, a refusal, the question, keys on a plate and a shelf, a new bookcase chosen with the focus, adding a row, a gap); `roomKeys.test.ts`, `woodOrder.test.ts`; the random promise runs in `session.promises.test.ts` now include the app's carpentry (`src/room/reference/appWood.ts`) alone and with another laptop doing carpentry under its own mark, and check that no new part takes a stored name; `e2e/p7a-carpentry.spec.ts` (laptop and narrow window, axe with each panel and the question) and `e2e/p7a-carpentry-speed.spec.ts`. 11 deliberate breaks, all caught: no stored ids in `newId` (two ways), a fixed mark, a stale yes taken, a missing row taken as the top one, the slider saving while it moves (caught only after the test waited), Shift ignored, a "Keep it" taken as yes, no focus on a new part, no chosen plate, no gap.
- **Traps:** never call a room rule with an id that may be gone: go through `onWood.ts`. Never let a slider save on `input`. The saved room of `e2e/helpers/manyBooks.ts` has no change log, so a bookcase there loses its name at its first change (decision 148): start carpentry speed tests from a Library never arranged.

### How P6 is built

**P6 stage 1, the room on screen as a state layer** (2026-12-20, decisions 135 to 138, spec M1 to M8). Written before the code; kept true since.

- **One source of truth: what is stored.** The screen always shows the parts in the database (`roomParts`). Nothing is held in memory that the database does not have, except the "press again to go past" memory (decision 128). After every change the parts are those read at the start with the written ones merged in, in the same transaction (decision 143; a test proves it equals reading the table again), and drawn from that.
- **Every change is worked out on what is stored at that moment, inside one database transaction** (`RoomStore.change` in `src/data/roomRepo.ts`): read the parts and the undo steps, work out the change with the room rules (pure, synchronous), write only what changed (all the change's edits recorded in one go, `recordManyChanges`), write the new undo steps, and give back the parts as they now are (`partsAfter`, decision 143). A sync that arrived a moment before is therefore part of what the rules see; a sync cannot land between the reading and the writing (IndexedDB runs one writing transaction on these tables at a time); a failure anywhere writes nothing. The transaction includes the `items` table only for **Delete** in the unpacking box and its undo and redo (P9, above); no other plan writes an item.
- **A queue** (`src/room/session.ts`, no React): actions, undo, redo and reloads run one after the other, so two quick key presses never race; each is worked out on the result of the one before. A failed save is said in plain words; the screen keeps the stored parts (read again).
- **What is shown** (`src/room/arranged.ts`, used by both the screen and the changes): the saved room, or the first arrangement (decision 131) when no bookcase of the Library was ever saved; things whose saved place cannot be drawn are shown in the unpacking box (owned ones) or without their kept place (wishes). The owner's next change writes that picture as real parts (the shelved bookcases and every place, the box), together with the change itself, so books are never shelved anew around it. That tidying is not an undo step: undo takes back only what the owner did, and the picture is the same either way.
- **What is written**: the edits between "the home as shown" and "the home after the action", each turned into parts over the stored parts (`partsOf(home, stored)`), so details and parts the app does not understand are carried along untouched, and a part the action did not touch is never written. Ids for new bookcases and shelves come from `newId` (rules, P7a).
- **Undo steps instead of undo states** (`src/room/undoSteps.ts`): each step keeps, for each part it touched, the part before and after. Undo puts back the details the step changed, and only if each of them is still what the step left: if another device has changed one of them since, that step and every older one are forgotten and undo says so ("Another device has changed this since, so undo cannot go further back."). If putting them back would leave something that cannot stand (another device put something in that spot), nothing changes and undo says so; the step stays. Redo is the same the other way. A new change ends redo. The last 100 steps are kept per device in the `meta` table under `roomUndo` (not synced, not in backups), written in the same transaction as the change, so a reload in the middle never has a change without its step.
- **Proof**: pure tests of the steps and the plans; a random promise test (`src/room/session.promises.test.ts`) runs the room actions of P4c, undo, redo, reopening and *another device's* edits mixed in, through the real database, and checks after every step: the promises of P4c, the screen equals the database, no item is ever written, undo and redo never change a detail another device set since, and without other devices undo all the way gives the start. The screen: `LibraryRoom.test.tsx` and `e2e/p6-moving.spec.ts` (choose a book, arrows, Delete with its question, undo, reload, undo again).
- **Breaks on purpose:** 26 deliberate breaks of the new code (saving the first arrangement, the undo checks, the limit of 100, the queue, the failure path, storing the steps, the box tidying, damaged steps, the keys, Delete's question, typing in a field); all caught by the unit tests but two, and those two are now caught too: the queue (a new test where the database answers the first press late) and keeping the focus (React keeps it by itself, so the code for it was taken out and a browser test proves it). Bug B-018 was found on the way by the browser test.
- **Speed** (decisions 138 and 143, `e2e/p6-moving-speed.spec.ts`): a step shows in about 20, 60 and 120 ms with 200, 1,000 and 2,000 books here; the first press in a Library never arranged saves everything and takes about 0.4 s with 2,000 books (1.4 s before decision 143). With the processor slowed 2.5 times a step with 2,000 books takes 215 to 311 ms: close to its 300 ms limit (decision 143 says what is left).
- **What a change costs with 2,000 books, and what dominated** (decision 162, measured with marks in the browser): before it, reading every stored part at the start of each change (about 45 ms), working out the Library again for the screen (about 50 ms: the series' looks per volume and `drawable`), then React and the browser's drawing (about 55 ms). Now the store keeps the parts in memory while the table's mark (`meta` row `roomMark`) is unchanged, so a change reads one small row instead of 2,000 parts, and the same list comes back, so the Library worked out from it is known by identity. What is left, about 100 to 125 ms: the rules and writing (about 20), the Library for the screen (about 20), React (about 25) and the browser's layout and painting (about 30, the room's 2,000 buttons).
- **Traps:** every write of `roomParts` must call `markRoomParts(tx)` in the same transaction (the room store and `mergeChanges` do), or a window keeps showing and acting on old rooms; a new database version that writes `roomParts` in its upgrade must call it too. Never change a room part or a list of items in place: `spotFrom`, the series and the Library are kept per object (decision 162). The transaction touches `roomParts`, `changes`, `meta` and, since P9, `items`: only `Plan.items` may write an item. `ownerOf` reads the device id from `meta` key `device`; a detail with no change at all counts as this device's (B-018). The tests' second laptop (`src/room/reference/otherDevice.ts`) writes through `mergeChanges` with later stamps, as a sync would.
**P6 stage 2, dragging, the buttons and the room's own question** (2026-12-20, decisions 139 to 144, spec M9 to M16).

- **Where a book lands** is `src/room/aim.ts`, the prototype's `begin`, `spots` and `track` ported and checked against the prototype's own code on thousands of points (`aim.reference.test.ts`). Letting go is one change, `dropAt` in `src/room/moving.ts`, through `session.act` like a step: worked out again on what is stored, saved, undone with Ctrl Z.
- **The gesture** is a pure state machine (`src/room/ui/gesture.ts`: idle, pressed, carrying; mouse 6 px, finger 9 px, a finger rests 300 ms). `useBookDrag.ts` turns the browser's events into its inputs (pointer, Esc, blur, pointer cancel, lost capture, a second finger, touch scrolling); `carrier.ts` (no React) carries out its effects: pick up, follow, let go, put back. Any change of the room while carrying stops the drag ("Nothing moved."), so a sync can never be overwritten by a drag worked out on an older room.
- **What is drawn**: the book's button stays in its place (faint, `book--held`) so Tab and screen readers keep it; a drawing follows the pointer in `DragLayer.tsx`, fed by its own small store (`dragShow.ts`) so following the pointer never redraws the 2,000 books. The wall walks at its edges (`edgeWalk.ts`).
- **Buttons and the question**: `ArrangeBar.tsx` (the list under **This book**, Undo and Redo) for the chosen book (`useChosen` in `LibraryRoom.tsx`: the book with the focus, or the one last pressed); `RoomQuestion.tsx` replaces the browser's `confirm` in the rooms (`LibraryRoom` no longer takes a `confirm` prop).
- **Proof**: unit tests (`gesture.test.ts`, `edgeWalk.test.ts`, `moving.test.ts` for `dropAt`, `LibraryArrange.test.tsx`, `LibraryDrag.test.tsx` for a sync and a second finger mid-drag, `BookButton.test.ts`), browser tests (`e2e/p6-dragging.spec.ts`: mouse, touch through Chrome's own touch input, Esc, blur, pointer cancel, the wall walking to the box, Tab after a drag, axe while carrying and with the question open), speed (`e2e/p6-dragging-speed.spec.ts`). Deliberate breaks: 16 of 18 in `aim.ts` caught (the two left are `TRIED` 3 → 2 and skipping boards at y 0, which no room here has), all of `dropAt`, the buttons, the question, the gesture (its numbers by a test of the numbers), the edge walk and the drag listeners (each one taken out made a browser test fail).
- **Traps:** a drag must never save anything unless let go over a landing or the box; keep every way of stopping it going through `Driver.stop`. `place.ts` makes its tries lazily (decision 143): keep the order of the tries, it is the prototype's.

### How P4b is built

**P4b, the room rules** (2026-12-18 to 2026-12-19, decisions 122 to 126), built in stages, each committed green:

1. Done: sizes, bookcase shape (stepped rows, dividers, the coffin), the wall's boards and obstacles, and what stands on what (piles, books across books, balance, leaning, straightening up). In `src/room/things.ts`, `bookcase.ts`, `wall.ts`, `support.ts`.
2. Done: placing and taking, and the owner's actions (to a shelf, drop, pack, pose, lean, nudge with "press again to go past", settle in from the box). In `src/room/place.ts` and `actions.ts`. Not yet: the drag itself (where the pointer is, "too far" and "nothing under it") and the room's picture; those come with the room screen.
3. Done: changing sizes (a book's width and height, anything else's scale), the row above as the ceiling, and back to the first look. In `src/room/size.ts`. Asked for more than fits, a thing grows or shrinks as far as it can and the sentence says what stopped it. One change from the prototype: decision 123.
4. Carpentry and the rooms, in three parts:
   - 4a. Done: one bookcase's carpentry. Rows higher, lower, thicker, shorter, cut at the other end, added, taken out (asking first when things stand on it), the board between two rows dragged; the bookcase wider, narrower, higher, lower; dividers put in, moved, longer, thicker, stood on another row, taken out, and "make room" for one that did not fit; the gaps on a row closed, or one opened after a thing. In `src/room/carpentry.ts` (the shared check `sound`, "as far as it goes", what goes in the box), `rows.ts`, `dividers.ts` and `gaps.ts`. Decision 124.
   - 4b. Done: along the wall. A bookcase moved a step (it stops at what it touches; pressed again it goes past, or trades places with the next bookcase), dropped, trading places, taken away (asking first; one has to stay), new; Compact; and wall shelves and plinths new, dropped, put away, higher, longer, thicker. In `src/room/along.ts` and `shelves.ts`. Decision 125. Trap: the wall's length leaves the floor out, so a thing on the floor at the very end stops anything that would make the wall shorter.
   - 4c. Done: the two rooms and the one unpacking box they share: walking through the door, and carrying things over (`src/room/home.ts`). Also a bookcase's look, where only a coffin has a rule (everything must fit inside first; `src/room/look.ts`). Kept places were done in stage 2. The rest of `rooms.js` is screens and search, for later packages. Decision 126.
   - Where each case of the prototype's own test files went: [room-tests-map.md](../reference/room-tests-map.md).

How each stage is proven: `src/room/reference/prototype.ts` loads the approved prototype itself (`steps.ts` makes the same move on both sides, `compare.ts` compares the rooms after it), and the `*.reference.test.ts` files compare its answers with ours on its own rooms, on its random moves, on shaken rooms it would never allow, and on scenes slid one step at a time across every edge. Then rules are broken on purpose to see the comparison catch them: stage 1, 27 of 27 caught; stage 2, 36 of 36; stage 3, 30 of 30; stage 4a, 36 of 37 (the one left changes "That is as far as it can go." to "Changed." only when a divider is made thicker into a gap a fraction of a unit too narrow, which no test builds); stages 4b and 4c, 36 of 39 (the three left cannot change any result: the prototype checks the window and its sill or tomb, which cover the same stretch, and two lines of Compact give the same answer either way) (each miss on the way showed a gap in the tests, and was closed). The lists were throwaway scripts; P4c brings StrykerJS to do this properly.

### How P4c is built

**P4c, the rooms' promises** (2026-12-19, decisions 127 to 129, spec R1 to R10):

- `src/room/reference/promises.ts` (with `geometry.ts` and `wallPromises.ts`) is the checker: it measures the rooms again from plain sizes, apart from the rules, and lists every broken promise in words. `reference/promises.test.ts` shows it finds nothing wrong in the approved rooms and finds each of 28 mistakes planted on purpose.
- `src/room/reference/moves.ts` and `woodwork.ts` turn plain numbers into every action the owner can do; `run.ts` is the fast-check model: each command (an action, undo, redo, undo all the way and back, save and reopen through the database) is run on the real rules and then checked. The model is the list of rooms undo can reach, as text.
- `src/room/promises.test.ts` runs 30 lists of up to 40 commands per test in the normal checks (about 12 seconds). For a long hunt: `ROOM_RUNS=150 npx vitest run src/room/promises.test.ts` (about two minutes). `src/room/edges.test.ts` tries the plan's edge cases on purpose.
- Bugs found: B-008 to B-014 in [bugs.md](bugs.md). B-009 to B-012 and B-014 are in the prototype too: the app now deliberately differs there, and the prototype side of the comparison tests is adjusted to match (`reference/steps.ts`, `reference/wallcuts.ts`), as for decision 123.
- StrykerJS (decision 130) breaks the room rules on purpose, one small change at a time, and counts how many the tests notice: `npm run mutate:room`, by hand, not part of `check:all` (it takes about two and a half hours here). It reads `stryker.config.json` and `vitest.stryker.config.ts` (the room tests only); the report goes to `reports/mutation/room.html`, which git ignores. The score is in [status](status.md).
- The checker was wrong three times, and corrected: two things may stand side by side on one lying book (the approved design allows it); a book may lean on a pile that reaches further than the book under it; and a pile leans as one, so a small leaning figure with a wider one standing on it leans through the wider one (found by the GitHub run of commit 735a308, with a seed this computer had not tried).

### How P5a is built

**P5a, the Library, looking only** (2026-12-20, decisions 131 and 132, spec L1 to L10):

- The switch: `src/looks/roomsChoice.ts` (`shelf-rooms` on this device), `src/ui/RoomsSection.tsx` in Settings; `App.tsx` adds the "Library" entry and view. The phone's app never gets it.
- What is shown is worked out without a screen: `libraryOf(items, parts)` in `src/room/library.ts`. A room with a saved bookcase is shown as saved (`saving.ts`, then `drawable.ts`); otherwise `shelving.ts` puts the books up on the spot. It never writes. **P6 must save that first arrangement as real parts** (bookcases and places) with the owner's first change, or the books would be shelved anew around it.
- The screen is `src/room/ui/`: the wall is drawn in the room's own units and scaled to the window's height (`RoomStage`). Every book is a real button, in reading order in the page, so `Tab` and screen readers follow the shelves.
- What a book is called aloud starts with the words written on it ("Berserk 1"), and the number is drawn above the title by CSS while it comes after it in the page. Keep the two in step: axe fails a button whose name does not contain its visible words.
- Looks of a single book are read from the look keys `colour`, `ink`, `title`, `number` and `photo`; P8 writes them.

### How P5b is built

**P5b, the Library's speed** (2026-12-20, decision 134, spec L11 and L12). Measured first (200, 1,000, 2,000 invented books, arranged or not): the only slow part was a saved room, because `drawable` tried each saved place against every other one (2,000 books: 950 ms to work out, 971 ms to open); every book was also drawn, 14,286 elements in the room. The design:

- **What is worked out** (`src/room/drawable.ts`): each saved place is checked only against things near it, found through an index of 200-unit stretches of wall, plus what those things stand on (their boxes depend on it). Two boxes that overlap always share a stretch, so the answer is exactly the old one: `drawable.test.ts` checks it against the old code, kept in the test, on 400 random rooms, and counts the work per book (the same at 200 and 2,000 books; it was ten times more). A size so wide no book has it (damaged data) is checked against everything.
- **What is drawn** (`src/room/ui/near.ts`, `RoomStage.tsx`): the room tells what it holds which stretch of the wall is near the window (the window and half a window either side, rounded out to 500 units, so it changes only now and then). Only there are the bookcases, spines, covers and pictures drawn (`drawn` on `BookButton`, `BookcaseArt` left out). **Every book stays a button** in reading order with its name and shelf, which is what keeps L6 and axe true; a button reached by Tab scrolls the room, and the scroll draws it. `BookButton` and `BookcaseArt` are `memo`, and the room passes a steady `onOpen`, so moving the stretch redraws only the books that change.
- **Pictures** are read when a book is drawn (`usePhotoUrl` in `Picture`); the per-book `IntersectionObserver` of P5a is gone (its margin did not work sideways inside the room).
- In jsdom nothing has a width, so everything is drawn and the older unit tests keep working; `LibraryRoom.test.tsx` "L12" gives the room a width to test the stretch.
- **Tests:** `e2e/p5b-library-speed.spec.ts` (`@speed`: opening, walking, jumping at the three sizes, arranged and not; numbers in the log); `e2e/p5b-library-many.spec.ts` (2,000 books: only near bookcases drawn and pictures read, every book a button in the right order, Tab into undrawn bookcases, axe, nothing saved); the invented books are made by `e2e/helpers/manyBooks.ts`, which imports `libraryOf` to save them as a room. Run alone: `npx playwright test e2e/p5b-library-speed.spec.ts --project=laptop-speed --no-deps`.
- Found on the way: B-017 (Tab left a book half outside the window).
- **For P6:** a dragged book must stay drawn wherever it is carried (give it `drawn` always), and its drop place is checked with the rules as before; `drawable` only decides what a *saved* room shows.

## 4. Read in this order

1. [CLAUDE.md](../../CLAUDE.md): the router and the working rules.
2. This page.
3. [Engineering principles](../reference/engineering-principles.md): how code is written and proven here. **Not optional.**
4. [The implementation plan](implementation-plan.md): the packages, in order, with the model for each, the steps, the edge cases and the techniques. ([The short plan](plan-round-4-into-app.md) is the same for people.)
5. [The spec](../reference/spec.md) (what the app must do, with a check for each feature) and [the design](../reference/design.md).
6. [The prototypes](../../prototypes/README.md): the approved behaviour of the rooms and the phone. Open the `.dc.html` files to see it working.
7. The last 20 rows of [decisions](decisions.md) and [requests](requests.md): the latest choices and wishes.
8. [Glossary](../reference/glossary.md) when a word is unclear.

## 5. How to work

- One slice at a time, thinnest first, as in [how to build a feature](../how-to/build-a-feature.md). Spec first: write the slice's checks into the spec before the code.
- **Prove, don't assume** ([principles](../reference/engineering-principles.md), section 1): the edge cases go first, every test is seen failing, and "done" comes with evidence.
- Log every owner wish in [requests](requests.md) and every choice in [decisions](decisions.md). Mark small choices made without the owner as `ASSUMPTION`.
- Commit with the co-author line from CLAUDE.md, push straight to `main`, and check the GitHub run. A push to `main` publishes the app when the checks pass.
- Before a push: `npm run check` (plus `npm run check:all` if a screen changed), the secret scan from the principles, and the co-author check from CLAUDE.md.

## 6. Traps

### Names that must never change

These name the owner's stored data. Renaming any of them makes the app lose or forget data on the owner's devices.

| Name | What it is |
|---|---|
| `collection-inventory` | the local database (`DEFAULT_DB_NAME` in `src/data/db.ts`), and the web address |
| `shelf-looks`, `shelf-phone-look`, `shelf-phone-pages`, `shelf-dropbox-pending`, and every other `shelf-…` key | saved settings in the browser |
| `roomUndo` (in the `meta` table) | this device's undo steps of the rooms (P6, decision 135); renaming it forgets them |
| `roomMark` (in the `meta` table) | changes at every write of the rooms' table (decision 162); renaming it would let a window keep showing old rooms |
| `passOn` (in the `meta` table) | the imported changes still to be sent (B-050); without it a device looks through everything it holds once more |
| `entity: "template"` and the `templates` table | how own templates are marked in the change log and stored (ADR 0008, database version 4) |
| `shelf-backup` | the backup format inside the ZIP (old backups must keep importing) |
| `shelf-backup-YYYY-MM-DD.zip` | backup file names; the weekly clean-up keeps the newest by name |
| `Apps › Shelf` | the Dropbox folder, fixed by the Dropbox app registration |
| `kjk37oeuikny6e8` | the Dropbox app key (public by design, decision 57) |

The name the owner sees is Nevermore; these inside names stay as they are (decision 108).

### Other traps

- **The iPhone keeps Safari and the Home Screen app apart.** Each has its own storage. Deleting the Home Screen app can delete what it stored, so never suggest deleting and adding it again unless Dropbox sync is on.
- **The repo name and web address stay `collection-inventory`.** Renaming the repo would change the address and break the installed apps.
- **Database changes are versions.** Add a new `this.version(n)` in `db.ts` with an upgrade; never change an old one. Test the upgrade from the previous version. Version 6 (decision 162) only gives the rooms' table its first mark; a new database gets it in `on('populate')`, since Dexie runs no upgrade for a new one.
- **Sync merges each detail separately** (the latest edit wins, ADR 0006). Anything new that is saved, such as where a book stands in a room, must go through the change log (`itemsRepo.ts` style), or it will not sync.
- **The prototypes are frozen** (decision 101). Corrections go into the app. Only a big, unsure new idea is tried in a prototype first. Their build and tests are in the [prototypes README](../../prototypes/README.md).
- **The canvas** (the claude.ai page where the prototypes can be played) belongs to Stefan's Claude account; other accounts cannot update it. The `.dc.html` files in the repo are the source.
- **Pictures:** the app may fetch covers from Open Library, MusicBrainz with the Cover Art Archive, and AniList (no keys). Not from MangaDex, which blocks it. Fetched pictures are saved as the item's photo, never in the repo ([the plan](plan-round-4-into-app.md), section 1).
- **Phone templates:** decision 105 (templates shared with the desktop, the active choice kept per device) replaces part of decision 103.
- **No "I bought it" button on the phone** (decision 110). The phone only looks.
- **The linter is oxlint, not ESLint** (decision 114): typescript-eslint cannot run with TypeScript 7. If a typescript-eslint release supports TypeScript 7, switching is possible but not needed.
- **`fc.assert` returns a promise** in fast-check 5: always `await` it in an `async` test, or a failing random test looks green.
- **Run `npm run scan:secrets` before every push**; a hit means a key or password is about to become public.
- **Run `npm run check` before every push and look at its exit code**, not only at the warning count: the linter also reports *errors* (2026-12-18, two P4b pushes went red on GitHub that way). And read what the GitHub run says (`gh run view <id> --json conclusion`): a finished wait is not a green run.
- **No code formatter** is part of the project; the style is by hand (single quotes, lines up to about 160). `npx prettier` would download it first.
- **The prototype's room code remembers piles per room object.** In reference tests, never delete from the prototype's `state.P` in place: build a new object, or its answers come from the old room.
- **A room's `thing` must be rebuilt with the owner's looks after every action** (`withLooks(base, state.looks)`, as `reference/moves.ts` `after` does), or a resized book keeps its old size on screen while its saved look is new. The two rooms share the box and the looks (B-008): always go through `actedHere`, never set one room's state alone.
- **A new bookcase or wall shelf gets its name from `newId(home, start)`** (decision 129). Both rooms are saved side by side by name; the same name in both rooms keeps only one when saved.
- **fast-check's `fc.commands` makes short lists unless told otherwise**: with no `size` the lists average about 4 steps whatever `maxCommands` says. The room promises use `size: 'max'`. Commands come wrapped (`.cmd`) when sampled, and `fc.sample` is async in fast-check 5.
- **To repeat a failing random room run**, build its printed list of commands by hand (`Act`, `SaveReopen` from `reference/run.ts`) and run it with `fc.asyncModelRun`; `ROOM_SEED` repeats a whole test, `ROOM_DEBUG=1` prints the room before and after the step that broke a promise.

## 7. The brief for the next phase

Bring the approved design into the app without losing anything that works today. Keep the app's promise: never a duplicate buy, quick on the phone in a shop, the owner's data safe. The rooms must obey their rules always (nothing floats, nothing overlaps, things stay exactly where the owner puts them, undo always works), and that is proven by tests, not hoped. The original brief is [here](original-brief.md), in the owner's own words; it stays the source of truth for intent.

## 8. Open questions for the owner

- The device tests in [what's missing](whats-missing.md) (installing, offline, Dropbox on both devices, the sounds).
- After slice 2 (the phone), whether the phone's look feels right in a real shop.
- Try the new phone pages in a real shop (milestone M1: everything for it is built). The iPhone no longer adds or edits (the owner said yes, decision 118): anything typed there earlier is already in the collection; new things are added on the laptop.
