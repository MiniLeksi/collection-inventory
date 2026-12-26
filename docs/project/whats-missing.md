# What is missing

Written at the final whole-app check on 2026-12-15 (step 4 of the workflow). It lists what is not built, what is built but not yet tried by the owner, and the known rough edges. Update it when one of them is done.

## Result of the final check

- **Every spec check (F1 to F17) has an automated test.** 202 unit tests and 25 browser tests (laptop and phone size) pass, locally and against the live site. The browser tests now also cover F6 with 1,000 items (results update about 40 ms after typing; the promise is 150 ms) and the 44 px touch rule on every main phone screen.
- **No known security holes** in the libraries the app ships (`npm audit`: 0).
- **Two bugs found and fixed** in this check, each with a test that fails without the fix (B-003, B-004 in [bugs.md](bugs.md)):
  - The zoom buttons were too small to tap comfortably on the phone.
  - Opening the list read every photo at once. With hundreds of photos that could make an iPhone run out of memory. Now photos load as you scroll to them.
- **Checked by hand on the live site:** laptop and phone size, keyboard use (Tab moves through everything with a visible outline), every screen's empty state.

**Done on 2026-12-15:** Dropbox connected on the PC (Brave) and the iPhone Home Screen app; items and edits sync both ways (bugs B-005 to B-007 fixed on the way). No device-limit message from Dropbox.

## Your test script (P14, 2026-12-21)

Everything below is already checked by the automatic tests. These steps are the ones only you can do: on your own devices, with your own eyes and ears. Tick each one and tell me what went wrong, in your own words; a photo of the screen helps. First get the new version once on each device ([install.md](../how-to/install.md), "Getting a new version").

### On Windows (Brave)

1. Open Nevermore from its icon (not from a browser tab). It opens in its own window.
2. **Add** a manga you own, with a photo from the computer. It shows in the list with your photo.
3. Start adding the same manga again, same volume. A warning says you may already have it. Close the form without saving.
4. **Search** for it with a typo (for example "chainsw"). It is found.
5. Open it, **Delete** it, then press **Undo** within 10 seconds. It is back.
6. **Settings → Looks**: try two themes and a font. Text stays easy to read; the choice is kept after closing and opening the app.
7. **Settings → Your data → Export**. A ZIP file is saved. Keep it.
8. **Settings → Try the new rooms**, then open **The Library**. Your books stand on the shelves.
9. Drag one book to another shelf; press **Undo**, then **Redo**. Close the app and open it again: the book is where you left it.
10. **Carpentry**: add a shelf, then take it away. **Decorate**: hang a poster, then **Hang a picture of yours** with a photo from the computer.
11. **Make a sticker from a picture** with a photo of a figure. The background is cut away well enough to use.
12. Listen with **Effects** on (Settings → Looks): the sounds are silly but not annoying. **Calm the room** stops the bats and the sounds.
13. **The Crypt**: your figures and Pops stand there. **The Choir**: the CD wheel turns with the arrow keys and opens a case on a click.
14. **The Summoning**: type a series name. Everything of it appears, with what you are missing.
15. Turn the Wi-Fi off, close the app and open it again. Everything above still opens and works; sync says Offline. Turn the Wi-Fi back on: sync says Synced.

### On the iPhone (the Home Screen app)

1. Open Nevermore from the Home Screen. It opens on **Search**.
2. Search for something you added on the laptop (after the laptop has synced). It is there, with its photo.
3. Search for something on your wishlist, and for something you have never added. The answer is clear: "You don't have it" for the first, nothing found for the second.
4. Open the pages (Manga, CDs, Figures, Funko Pops, Books, Wishlist, Series). Each one scrolls smoothly; every button is easy to tap.
5. **Settings**: choose a template, and make your own from one. The phone changes its look.
6. Turn on Airplane Mode, close the app fully (swipe it away), and open it again. Search still answers. This is the shop test: the whole point of the phone.
7. Turn Airplane Mode off. Within a minute, sync says Synced.

When something on the list fails, it goes into [bugs.md](bugs.md) with a test, as every bug does.

## Waiting for the owner (cannot be checked from here)

These need your devices or your ears. The steps for each are in [how-to/install.md](../how-to/install.md).

| What | Why it matters |
|---|---|
| Get the new version once on each device (install.md, "Getting a new version"), then install on Windows (Brave) and iPhone (Home Screen), and open it offline | The whole point of the phone is checking in a shop without signal |
| Backup into Google Drive (laptop) | In Brave it is Export by hand (Brave blocks folder saving); in Edge it is weekly and automatic |
| Listen to the sounds (Settings → Looks, Effects on) | "Silly but not annoying" can only be judged by ear |

## Code over the size limits (found by the new lint, 2026-12-17, decision 114)

`npm run lint` measures the limits of [the principles](../reference/engineering-principles.md) (functions of 40 lines, files of 300, nesting 3, 3 parameters, complexity 10) and reports **36 warnings** in the code that existed before. Warnings never stop a push, but new code must not add to them. Each one is split when its file is next changed for another reason, and the count goes down, never up. Nothing is hidden with a disable comment.

| Limit | Where (file: size) |
|---|---|
| Function too long (9) | `App` 453 lines, `ItemForm` 225, `SettingsView` 168, `SyncSection` 130, `LooksSection` 126, `ItemDetail` 105, `PhotoPicker` 90, `collectionContent` 59, `FilterBar` 56 |
| File too long (2) | `App.tsx` 508 lines of code, `looks/themes.ts` 401 (a list of theme values, so it may stay whole, with a comment saying why) |
| Too complex (12, limit 10) | `App` 58, `ItemForm` 20, `syncNow` 16, `runFolderBackup` 15, `ItemDetail` 14, `validateItem`, `SyncSection`, `finishSignIn`, `materialize` 13, `loadLooks` 12, `readBackup` 11, and a test in `dropboxRemote.test.ts` 13 |
| Too many parameters (6) | `updateItem` 4, `applyReceived` 4, `runFolderBackup` 4, and test helpers `addManga` (twice) 4 and `ch` 5 |
| A screen updates itself in a way React warns about (5) | `setState` inside an effect in `App.tsx`, `ItemDetail.tsx` and `photoUrl.ts`; a ref read while drawing in `App.tsx` (twice). Fixing these changes how screens behave, so each needs its own test first |
| Hook lists (2) | two `useMemo` calls in `App.tsx` depend on a list that is new on every draw |

## In the spec but not built

Nothing. The currency setting was dropped by the owner: prices stay in euros (decision 64).

In the design but not built: the keys `/` (go to search) and `N` (add an item). What works: [reference/keyboard-shortcuts.md](../reference/keyboard-shortcuts.md).

## Decided but not built yet (2026-12-17)

- **Templates shared between desktop and phone** (decision 105).
- **The approved round-4 design** in the real app (decision 100).
- **The rest of the plan** ([plan](plan-round-4-into-app.md)): slices 1 to 13. Slice B0 (name and icon) is done.
- **No tutorial** in the docs yet: a first-steps guide for the owner would be the first.
- **The phone does not yet show "where it stands at home"** (the rooms come later), and cannot sort figures by year (figures have no year in the app).
- **The template screens have not been tried on a real iPhone** (P3b): its own colour picker and photo picker are what will show there. The offline copy leaves out the Cyrillic and Greek letters of the fonts (as before, decision 53): offline, such letters show in the iPhone's font.
- **Arranging the Library** (P6, decisions 135 to 143): a book moves with ← and →, the Move buttons, or by dragging it with the mouse or a finger; Delete or the box button puts it in the unpacking box after the room asks; Ctrl Z and Ctrl Y (and the buttons) undo and redo, also after closing the app. Still behind Settings → "Try the new rooms". **Only tried with Chrome's touch emulation, not on a real touch screen**: the owner should try dragging with a finger on the touch laptop (rest a moment on a book, then slide; a quick swipe walks the wall). How it feels (the 0.3 s rest, the 6 pixel start, the speed of the walk at the edges) is the prototype's, not yet the owner's. Only books move: the prototype's other tools (tidy, carpentry, look) wait for P7a to P9. **Speed** (decisions 143 and 162): with 2,000 books a drop takes about 125 ms here (it was about 180 to 200 ms, and failed its 300 ms limit on GitHub's slower machines at 344 ms); on GitHub's machines, 1.1 to 1.7 times slower, that would be about 140 to 215 ms. Not measured with the processor slowed again, nor on the owner's laptop. What is left is mostly the browser laying out and painting the room's 2,000 buttons, and React.
- **What undo does when two laptops changed the rooms** (decision 135): a change of mine that the other laptop changed since cannot be undone, and undo then forgets everything older than it, so the owner may find "Another device has changed this since, so undo cannot go further back." earlier than expected. Undo checks that nothing would stand on top of something else or on nothing; it does not check whether a leaning book would lose what it leans on (another laptop took the neighbour away) or a pile would tip: the next change straightens such a book, as the rules do. Things that cannot stand in the Crypt after a merge are counted but not moved to the box until the Crypt is on screen (P10). If two laptops each make their first change before they have synced, their first arrangements merge book by book, so two books can end up saved in the same spot; one of them is then shown as waiting in the unpacking box. Not tried with two real laptops and Dropbox: only with a pretend second device in the tests.
- **The unpacking box** (P9, decisions 156 to 161, spec U1 to U10): built, behind Settings → "Try the new rooms". **What only the owner can check**: whether it is what they meant (the prototype's strip along the bottom is here a panel at the side); dragging out of it with a finger on the touch laptop (only tried with Chrome's touch emulation); and that **Delete** there really is what they want: it takes the item out of the collection on every device, asks first, and `Ctrl Z` brings it back for as long as it is one of the last 100 changes on that computer. **Not built**: choosing several things at once (delete and move are one at a time, or all), CDs, figures and Pops arriving by themselves (with their rooms), carrying to the Crypt. **Rough**: the box's order is saved as one list, so with 1,000 waiting each box change stores 1,000 names (quick, but the change log grows by that much each time, and syncs); two laptops that reorder it keep only the later order. If an item's place arrives by sync just before the app has read the new items, a change made in that instant could leave that book in the box (not seen; nothing is lost).
- **What the Library view does not draw yet** (P5a): posters, decorations, stickers and cobwebs (a book saved as resting on a decoration is counted in the unpacking box); a glass cabinet always has candlelight (the prototype also offered Moon, Blood and Off); several moved together (MT5) or a whole series fill one shelf only, what does not fit goes to (or stays in) the unpacking box; a figure or Pop carried into the Library shows its name in a box; the door does not open. Saved places that cover each other or stand on nothing are left out; a pile or a lean that would tip is not checked.
- **The Library with many books** (P5b, decision 134): measured and sped up on this computer only (2,000 books open in about 0.2 s); not yet on the owner's laptop, and only with invented books. Dragging keeps 60 frames a second with 200, 1,000 and 2,000 books here (M16). Right after a jump to the far end of the wall (dragging the scroll bar), a frame of bare wall can show before its bookcases are drawn (about 50 ms here). Wall shelves, the window and the unpacking box are always drawn (one each, cheap).
- **Words on spines are small on a small laptop screen** (P5a): the whole height of the room is fitted to the window. Resting the pointer on a book shows its name, and pressing it opens the details. The owner tried the Library on their own laptop (2026-12-20) with a small collection; a full shelf has not been seen there.
- **Carpentry on screen** (P7a and P7b, decisions 145 to 151, spec W1 to W14): built, behind Settings → "Try the new rooms". **What only the owner can check**: whether the panel looks and feels like the prototype they approved; how it feels with a finger on the touch laptop (the panel's buttons, pictures and sliders were only tried with Chrome's touch emulation, not on a real touch screen). **Left for later** (the plan's P7b names only the panels and buttons): dragging a bookcase by its plate, a wall shelf, a divider or a board's end with the mouse or a finger (there are buttons, sliders and keys for all of them), the bookcase light, the dashed outline of a wished divider, and the prototype's gold outline around the chosen row or divider in the room. A new wall shelf says "Drag it anywhere that is free" (the rule's own words); for now it moves with its arrows and the Move buttons.
- **How a book looks** (P8, decisions 152 to 155, spec K1 to K12): built, behind Settings → "Try the new rooms". **What only the owner can check**: whether the panel is as they want it (it follows the prototype, but is one panel and has no big cover picture at the top); the colour picker and the photo picker, which are the system's own; a real photo of a real spine (only drawn test pictures were tried: a photo with much around the spine is cut from its middle, with no way yet to choose the part); how it feels with a finger on the touch laptop. **Left out**: **Pick up more**, carrying a book to another room. A spine photo taken off stays stored on the device. On a window narrow enough to put the panel under the room, the book can be above the screen while its panel is being used.
- **Figures and Pops as the owner wants them** (decisions 203 and 204, spec FP1 to FP7): built. A Pop out of its box needs a second photo of the Pop alone, else it shows its only one. The first photo is taken for the box, whatever is on it: with the two the other way round, press **Make cover** on the box's photo in the item's form. A figure's picture is shown as it was taken; cutting the figure out of a photo with a background is not built, nor are several poses of one figure. A figure is made to sit by hand (**Sits on the edge**, FP8), and where it sits is a guess for the owner to correct; only figures sit, not Pops. While it sits, its see-through part covers what stands right under it for the mouse: press that thing a little lower.
- **Whole series and rows at once** (decisions 195 and 196, spec K11, K12, U9 and U10): a series too long for one shelf takes one drag per shelf. A hand-picked few are coloured, resized, moved or boxed with **Select several** (MT1 to MT9, K13 to K16); there, words, numbers, tilt and spine photos are still changed one book at a time. Tried with invented books, and with Chrome's touch emulation only.
- **Carpentry, rough edges**: Tab reaching a plate opens its panel, which may feel busy when tabbing through many bookcases. **Speed**: an added row with 2,000 books takes about 100 to 115 ms here against 300 ms (it was about 200 to 230 ms, and 299 ms on GitHub; decision 162). P7a's speed tests use a Library never arranged and save it first, because the saved room of `e2e/helpers/manyBooks.ts` has no change log (decision 148); fixing that fixture would let them start saved.
- **A very long title on a spine fails one accessibility rule** (since P5a, seen during P7b): the spine shows the title cut with "…", while the name read out is the whole title, so axe says the visible words are not part of the name. The P7b axe checks look at the panel and the bar, not at such a spine.
- **How a book looks (P8), still open**: a real photo of a real spine reaching your other computer through your own Dropbox is only tried with a pretend Dropbox (bug B-026). If another device changes a book's spine words while you are typing them, what you typed is replaced.
- **The unpacking box (P9), still open**: a thing deleted there can be brought back with `Ctrl Z` for your next 100 changes on that computer; after that it is gone, as with deleting from the list. Deleting two things very quickly can show the first one again for a moment. A real finger on a real touch screen and a delete syncing between your two computers are untried.
- **What P4c leaves open** (decisions 127 to 130): the normal checks run 30 random lists of up to 40 steps per test; on their own they catch 8 of 13 deliberate breaks (the whole room test set catches all 13), and a long hunt catches all 13; rare ones need the long hunt by hand (`ROOM_RUNS=150`, see the handoff). A saved part this version cannot read is left out of the rooms; the unpacking box says how many there are (P9), without naming them. Whoever adds a bookcase or wall shelf on screen (P7a) must name it with `newId`; P6 adds none. StrykerJS (decision 130) caught about 91 % of 5,184 deliberate breaks of the room code; what it did not catch is listed by line in its report (`npm run mutate:room`, now about 11 hours for 11,255 breaks), and most of it cannot change a result. At P14 (decision 189) the whole scored about 87 %; the weakest files left are `joinery.ts` 52 %, `boxThings.ts` 54 %, `haunting.ts` 66 %, `spines.ts` 67 %, `firstCrypt.ts` 68 %, `itemThings.ts` 68 % (some of `joinery.ts` is tried only by the screen tests, which the run leaves out). A saved part this version cannot read that shares a name with a new bookcase or wall shelf: **solved in P7a** (decision 146), new names skip every stored id.
- **The Summoning** (P12, decisions 177 to 180, spec SU1 to SU7): built, behind the same switch. Not as in the prototype: shelves that wrap instead of one bookcase sized to the screen (decision 178), no arrows to walk to the Library or the Crypt from inside it (the rooms bar does that), and no falling-in effects beyond a short glow. It draws at most 200 things. **What only the owner can check**: whether it feels like a summoning on their laptop.
- **The Choir** (P11a and P11b, decisions 168 to 176, spec CH1 to CH17): built, behind Settings → "Try the new rooms". **What only the owner can check**: whether the wheel turns and feels like the prototype on their laptop, and whether the rooms bar (The Library, The Crypt, The Choir) is where they want it. Not built yet: "I don't have it" in the Library and the Crypt (only the Choir has it); your photo of a case in the Library's unpacking box (only in the Choir); a CD only wished for that never had a place is not on the wheel (decision 170); dragging a CD from the box up onto the wheel (the box's **Put it on the wheel** button does it); a search turning the wheel to what it found (P12).
- **Decorating** (P13a the rules, P13b part 1 the screen; decisions 181 to 185, spec DE1 to DE13): posters, spider webs, spiders and stickers are drawn and hung from **Decorate**. **What only the owner can check**: whether it looks and feels like the prototype. The haunting and its sounds are built too (spec HA1 to HA7): **only the owner can judge the sounds**, by ear. The decorations are built too (spec DD1 to DD8): fifteen of them, with flames and smoke, dragged like books since 2026-12-26 (not chosen together with books by **Select several**, decision 206). Your own pictures are built (spec DP1 to DP6): **they are kept in a list in Decorate, not in the unpacking box** (decision 188); the sticker cut-out only removes a plain or see-through background, a busy photo stays whole; **only the owner can judge** how the cut-out does on real photos. Still missing: pressing the window to make the visitor duck, and the haunting in the Choir and the Summoning. Still open: whether the first Library and Crypt come with the prototype's posters and webs (today they start bare). A sticker on a thing taken to the other room stays saved with the room it was put up in, as in the prototype, and shows again when the thing comes back.
- **Room rules left for later packages** (P4b, decision 124): cobwebs and stickers that follow wood and posters moving came with P13a (the screens for them are P13b); the checks over all actions together (nothing lost, doubled or floating) were built in P4c. Four of the 76 deliberate breaks in stage 4 are not caught: one needs a divider squeezed into a gap a fraction of a unit too narrow, and three cannot change any result. Each is written in the handoff with why.
- **Find a picture on a CD can be slow when the music service is busy** (8 seconds seen, after one retry). It still works and says "Looking for pictures…" meanwhile. Only the first 4 albums' pictures are asked (decision 115).

## Rough edges (known, small)

- **No guard around a broken item** (P14, [the "try to break it" pass](adversarial-pass.md)). Since B-039 a damaged file can no longer bring in a broken item, but if one were stored, the app would stay blank instead of showing everything else. A guard that shows the rest of the app around it (an "error boundary") is not built.

- **Typed on both devices before the first sync:** an item entered on the laptop and on the iPhone before they are connected shows twice. Delete the extra once (decision 62).
- **Renaming a series** means editing each item in it (ADR 0007).
- **The rooms from far away with very many books** (Z7): at 50 %, walking along a wall of 2,000 books drops to about 50 frames a second here and about 28 on a slower computer (GitHub’s); at 100 % and closer it stays at 60 here.
- **High zoom on the laptop:** at 150 % and above the layout stays the laptop one, so the sidebar scrolls to reach its zoom buttons. Ctrl − always works.
- **Removed photos stay stored:** a photo removed from an item stays on the device and in Dropbox. It is small, and it can't safely be deleted while another device might still use it.
- **Dropbox keeps every change file.** Each sync adds a small file and old ones are never merged, so a new device's first sync reads them all. At under 1,000 items this is seconds, but over years it grows. A clean-up can come later if it ever feels slow.
- **Imported things may be sent twice, once.** If a phone still runs the version from before B-050 when the laptop first sends imported things, the phone sends them once more after its own update. That does no harm: the same change counts once.
- **The iPhone has no automatic backup.** iPhone browsers can't write to a folder by themselves, so on the iPhone it's Export by hand. Dropbox sync and the laptop's weekly backup cover it.
- **The text size change with 1,000 books is the slowest thing measured** (about 100 ms against its 150 ms limit, here and on GitHub, decision 133): every book in the list behind Settings is laid out again. It is inside the promise, with less room to spare than the others; drawing only the rows in view would make it much faster.
- **Use the Home Screen app on the iPhone, not a Safari tab.** Safari may clear a website's data after weeks without a visit; Home Screen apps are kept.

## Not in version 1 (agreed in the spec)

Barcode scanning, totals and statistics, a currency setting or more than one currency, sharing with other people, a Windows installer (.exe). They are logged as later ideas in [requests.md](requests.md) (rows 12 and 13) and spec section 5.
