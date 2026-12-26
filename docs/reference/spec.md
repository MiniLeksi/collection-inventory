# Spec: Collection Inventory

Status: **approved by the owner on 2026-12-15, and built** (what is left: [whats-missing.md](../project/whats-missing.md)). If the plan changes, update this file first, then the code (CLAUDE.md).

## 1. Intents

1. **Never buy the same thing twice.** In a shop, the phone answers "do I own this?" in seconds, even without signal.
2. **Know the collection.** See everything, by type and by series, with covers.
3. **Plan buys.** Keep a wishlist with the most I'd pay.
4. **Make it mine.** Themes, background, font, zoom and fun effects.

## 2. Items

All types have: **Names** (one main name plus any number of alternative spellings; at least one is required), **Photos** (0 or more; the first is the cover), **Status** (Owned or Wishlist), **Edition** (optional), **Price** (optional: paid, or the most I'd pay for a wishlist item).

| Type | Required | Optional | Series link |
|---|---|---|---|
| Manga | Name (series title), Author | Volume, genre, publisher, year | yes |
| CD | Name (album), Artist | Genre, year | no |
| Figure | Name (character name) | Series, publisher/manufacturer | yes |
| Funko Pop | Name | Series, number, publisher/manufacturer | yes |
| Book | Name, Author | Publisher, genre | no |

- One manga **volume** = one item (ADR 0002). ASSUMPTION: Volume is optional, so a one-shot has none. A volume is a whole number from **0** up: some series have a volume 0 (decision 66, the owner's request). Volume 0 shows as "vol. 0", sorts first, and is never listed as missing (ASSUMPTION: many series have no volume 0, so its absence is not a gap).
- A **Series** is a shared name (ADR 0007): a manga's name is its series title, and figures and Funko Pops have a Series field that suggests names already used. Items with the same series name (ignoring case and accents, and counting a manga's alternative names) belong together.
- Prices are in euros (€) only; there is no currency setting (decision 64, the owner's choice, replacing decision 16).

## 3. Features and checks

Each feature has one check, written as *Given / when / then*.

| # | Feature | Check |
|---|---|---|
| F1 | Create, edit, delete | Given an empty collection, when I add a manga "Jujutsu Kaisen" vol. 1 by Gege Akutami, then it appears in All and in Manga. When I edit the volume to 2, the list shows vol. 2. When I delete it and confirm, it is gone, and **Undo** brings it back for 10 s |
| F2 | Photos | Given the add form, when I pick 3 images (or take one with the phone camera), then all 3 show, the first is the cover, and removing one leaves the other 2 |
| F3 | Lists | Given items of every type, when I open All, then I see all of them; when I open the Manga tab, then I see only manga |
| F4 | Filters | Given the Manga list, when I filter by publisher "Viz", then only Viz manga show, and clearing the filter shows all again. The filters offered are each type's own fields plus Status and Edition |
| F5 | Forgiving search | Given "Jujutsu Kaisen" exists, when I type "jujutsu kaisn" or "Jujutsu Kaizen", then it is found. A word of 5 or more letters matches at ≥ 80 % similarity; shorter text matches the start of words. Alternative names and series names are searched too. ASSUMPTION: 5 letters is the switch-over |
| F6 | Instant results | Given any list, when I type a letter, then results update within 150 ms with no button press |
| F7 | Superselection | Given JJK manga, figures and a Funko Pop, when I click the series "Jujutsu Kaisen", then one page shows all of them grouped by type, with manga in volume order |
| F8 | Zoom | Given any screen, when I press + or − (or Ctrl + / Ctrl −), then everything scales in steps (50 % to 200 %), and the zoom is remembered. In the rooms the same buttons and keys come closer to the wall instead (Z1) |
| F9 | Themes | Given Settings, when I pick "Gothic", then the whole app restyles at once, and every text keeps at least 4.5:1 contrast. At least 5 themes |
| F10 | Background | Given Settings, when I choose an image, then it becomes the background behind a readable veil, and "Remove" restores the theme's own background |
| F11 | Font | Given Settings, when I pick a font from the list, then all text uses it, and it is remembered |
| F12 | Effects | Given effects are on, when I hover or press buttons, then they glow or grow, and some actions now and then play a short silly sound (inspired by spotify-theme-studio). When I switch Effects off, then there is no motion and no sound. The system "reduce motion" setting is respected |
| F13 | Wishlist | Given a wishlist item with max price 12, when I search for it, then it shows **"On wishlist · max 12 €"**; when I press **Mark as bought**, then it becomes Owned, keeping its photos and names |
| F14 | Duplicate warning | Given I own "Jujutsu Kaisen" vol. 7, when I add "Jujutsu Kaizen" vol. 7 with the same edition, then I see "You may already own this" with the match, and I can still save |
| F15 | Missing volumes | Given I own vols 1–6 and 8, when I open the series page, then it shows "Missing: 7" |
| F16 | Offline + sync | Given the phone is offline, when I add an item, then it is saved and searchable at once; when the phone is back online, then the laptop shows it within 1 minute of opening. Edits to different fields on both devices both survive (ADR 0006). Things show as soon as they are here, before their photos; each picture appears by itself when it comes (B-051) |
| F17 | Backup + export | Given any collection, when I press Export, then I get one file with all data and photos that the app can import again. ASSUMPTION: the laptop also writes an automatic weekly backup file to a chosen folder. The file is a ZIP: `data.json` (readable) plus the photos as normal pictures (decision 44). Import merges like sync, never wipes (decision 45). What was imported reaches the other devices with the next sync, also when it was imported before the devices were connected (B-050) |
| F18 | The shape of a picture | Given any page of the collection, then a CD's picture is square, as a CD is; a figure's and a Funko Pop's picture is shown whole, from head to foot, with nothing cut off, whatever its shape; a book's fills its tall card. The same in the list, in the details (also the small pictures under it), in the form and on the phone (B-053) |

The app always shows empty, loading, error, offline and syncing states. It is fully usable by keyboard, and touch targets are at least 44 px.

### The iPhone (decisions 93 to 97)

The iPhone is for looking, mainly in a shop. It shows what is on the laptop, through sync, and changes nothing (the owner's yes: decisions 93, 110 and 118). Under 700 px wide the app is the phone; its only settings are the look (P3b) and connecting Dropbox. Built in P2a: P1 to P5 and P9. P7 is tested through sync. Built in P2b: P8 and P10. Built in P3b: P6.

| # | Page | Check |
|---|---|---|
| P1 | Search (opens first) | Given the phone opens, then the search field is ready, and the page says how many things are on this phone, or why there are none (decision 200). When I type "jujutsu", then I see "You have 10 of 12", the volumes with the missing ones marked, and the figures and Pops of it, while I type |
| P2 | Books | Given the Books page, then I see books and manga with picture, name, author and volume, and Have or Missing. Show: Missing lists only what I lack. Group by Series keeps the volumes in order |
| P3 | CDs | Given the CDs page, then I see every CD with its cover, album and artist. Group by Artist puts one artist's CDs together |
| P4 | Figures | Given the Figures page, then I see figures and Funko Pops with picture, character, anime, line or Pop number. Group by Anime puts a series' figures and Pops together |
| P5 | One item | When I tap a row, then I see a big picture (case and disc for a CD), every detail, where it stands at home and its status. Nothing on it can be changed |
| P6 | Look | When I pick another of the eight templates, the text size or the picture size, then the whole phone changes at once and keeps it next time. When I make my own template and change its colours, fonts or background picture, then I see it at once, and the phone warns me if my text would be hard to read. The laptop does not change. A template made on the desktop shows up in the phone's list too, but each device keeps its own choice, text size and picture size (decision 105) |
| P7 | Sync | When I change something on the laptop (for example my own photo of a CD), then the phone shows it after the next sync, without me doing anything |
| P8 | Page search | Given the CDs page, when I type "him" in its own search, then I see only HIM's CDs, never a book or a figure. The Books and Figures pages each have their own |
| P9 | What Search looks in | Given Search, then Manga, Figures and Funko Pops are on at first. When I switch Books on, then books are searched too, and the phone keeps it. When I search "him" with CDs off, then it says there is something like it in CDs, never "Not in your list" |
| P10 | Filter | Given the CDs page, when I tap Filter and then HIM, then I see only HIM's CDs, with how many I have. When I type "juj" in the Books filter, then only Jujutsu Kaisen is left to tap, and tapping it shows its 12 volumes. When I open a manga and tap "All of Jujutsu Kaisen", then I see the whole series. Tapping the chip removes the filter |

### Guard rails (package P0, decision 114)

These are checks on the code, not on screens. They make the tools enforce [the engineering principles](engineering-principles.md), so no later session can slip. The prefix is `G`, because `P1` to `P10` already name the phone's checks.

| # | Guard rail | Check |
|---|---|---|
| G1 | Size limits | Given a function over 40 lines, a file over 300 lines, nesting deeper than 3, more than 3 parameters or a complexity over 10, when `npm run lint` runs, then it names each one as a warning. A use of the type `any` is an error and fails `npm run check` |
| G2 | Lint is part of the check | Given a lint error, when `npm run check` runs, then it fails; given only warnings, then it passes and the warnings stay visible |
| G3 | Secret scan | Given a change that adds a line such as `api_key = "…"`, `secret: '…'`, `token=…` or `password: …` with a real-looking value, when `npm run scan:secrets` runs, then it fails and names the file and line. The Dropbox app key (`kjk37oeuikny6e8`), a placeholder (empty, `...`, `xxx`, `<…>`) and a name without a value do not fail. Lines that are only removed are never reported |
| G4 | Scan runs in CI | Given a push or a pull request, when the GitHub run starts, then the scan runs over the new lines before anything is published, and a hit stops the publish |
| G5 | Coverage | Given `npm run coverage`, then it prints how much of `src/` the unit tests run, and the summary is attached to the GitHub run. A threshold of 90 % applies to `src/room/` once that folder exists |
| G6 | Random and accessibility tools | Given `fast-check` and `@axe-core/playwright`, then a working example of each runs in the normal checks, so later packages only have to use them |

### Find a picture (package P1, decision 115)

On a book, a manga or a CD, the app can look up a cover on free services that need no key, and keep the chosen one as the item's own photo. Figures and Funko Pops have no such service (decision 109). C1 to C5 are the rules underneath (P1a); C6 is the screen (P1b).

| # | Rule | Check |
|---|---|---|
| C1 | The right services | Given a book, when I look for its cover, then matches come from Open Library. Given a manga, then Open Library's volume covers come first, then AniList's series covers. Given a CD, then covers come from the Cover Art Archive (found through MusicBrainz), with a photo of the disc where one exists. Every match has a picture address, its size when known, and a credit line such as "Cover: Open Library". Given a figure or a Funko Pop, then nothing is asked and the answer says to use my own photo |
| C2 | Polite and patient | Given several searches, then each service gets one question at a time: MusicBrainz and Open Library at least 1 second apart, AniList at least 2 seconds. A question that takes over 10 seconds is given up. A "slow down" or "busy" answer (429, 503) is asked again up to 3 times, after the wait the service names or a growing wait. With no internet the answer comes at once: "No internet. Try again when you are online." If one service fails, the matches of the others still show, with a note |
| C3 | The newest search wins | Given I search, and then search again before the first answer arrives, then the first is cancelled, and a late answer to it never replaces the newer one |
| C4 | Answers are not trusted | Given an answer in the wrong shape, then the odd parts are skipped and the rest shows; nothing crashes. Only pictures from the services' own addresses, over https, are used (an `http://` address of the Cover Art Archive is switched to https). Titles are shown as text, never as HTML. A title of 200 letters, or in Japanese letters, still searches |
| C5 | Keeping the picture | Given I pick a match, then the picture is downloaded, shrunk like my own photos and saved as the item's photo, so it syncs and works offline, and its credit is kept on the item. A picture over 10 MB, or something that is not a picture, is refused in plain words. Picking the same picture twice keeps it once. Removing the photo removes its credit |
| C6 | The screen (P1b, decision 116) | Given the add or edit form of a book, manga or CD, when I press Find a picture, then a grid of matches with their credits appears, with loading, empty and error states in plain words; a tap uses one and it becomes a photo after the ones already there. Given a figure or a Funko Pop, then there is no button, only a line saying to add my own photo. Given I change the type, then the matches go. Given I close the form during a search or a download, then it is cancelled and nothing is stored |

### Templates (package P3, decisions 105 and 117)

A template is a look for the phone: five colours (background, text, accent, the Have mark, the Missing mark), a text font, a heading font, and an optional background picture with how much it is darkened. Eight ready ones come with the app. The owner can keep up to six of their own, made on the laptop or the phone; they sync like items. Which template is in use, the text size and the picture size belong to each device and never sync (decision 105). T1 to T8 are the rules underneath (P3a); the screens are P3b.

| # | Rule | Check |
|---|---|---|
| T1 | Own templates sync | Given I make a template on the laptop, when both devices sync, then it is in the phone's list with the same name, colours, fonts and darkening. Given I change its accent on the phone and its name on the laptop before they sync, then both changes are kept. Given both change the same colour, then the later change wins on both devices |
| T2 | Six at most, even after a merge | Given six own templates, when I make a seventh, then it is refused: "You can keep 6 templates. Delete one first." Given two devices that together made seven before they synced, then each shows the same six (the oldest); the seventh is kept, not deleted, and shows again when one of the six is deleted. Nothing is ever deleted by sync to keep the limit |
| T3 | The choice stays on each device | Given I pick a template, a text size (80 % to 160 %, in steps of 5) or a picture size (Big, Small, Off) on the phone, then the laptop does not change, nothing is sent to the other device, and the phone keeps it after closing. A choice that does not exist (any more) falls back to Crypt, 100 % and Big |
| T4 | Deleted elsewhere | Given the phone uses my template, when it is deleted on the laptop and the phone syncs, then the phone falls back to Crypt and nothing breaks |
| T5 | Background picture only where it is used | Given a template with a background picture, then the device that chose the picture sends it, and another device downloads it only when that template is picked there. Given the picture does not fit in the phone's storage, then the template shows without it and sync goes on |
| T6 | Nothing odd crashes it | Given a template with a font or a colour this version does not know (made by a newer version, or damaged), then it shows with the standard font or colour, and the stored value is kept, not overwritten. A name is at most 30 letters; an empty one becomes "My look". Darkening is 0 % to 90 % |
| T7 | Old devices and old files | Given a device still on an older version receives a template, then it shows no new item and loses nothing. Given change files and backups made before templates, then they read exactly as before. The laptop's own looks (`shelf-looks`) keep working unchanged |
| T8 | Backups keep templates | Given a backup, then it holds the templates and their background pictures, and importing it brings them back |

### The rooms' data (package P4a, ADR 0009)

The Library and the Crypt are saved as parts: each bookcase, wall shelf, decoration, poster or sticker, the place each thing stands, how each thing looks, the order of the unpacking box, each series' numbering and each room's settings. Nothing shows them yet (P5).

| # | Rule | Check |
|---|---|---|
| RD1 | Only what changed is saved | Given I move one book, then one change is saved: its whole place. Given nothing changed, then nothing is saved. Moving a book never changes the book itself |
| RD2 | A new laptop gets the same rooms | Given rooms on one laptop, when a second laptop syncs, then it has exactly the same parts |
| RD3 | Two laptops, one book | Given the same book moved on two laptops before they sync, then on both the later move wins whole, never half of each. Given a move on one and a new colour on the other, then both are kept. Given a change arrived while the screen still showed the rooms from before, then saving keeps it |
| RD4 | Gone and back | Given a part is taken away, then it is gone on both laptops. Given it is put back later, then none of its old details come back with it |
| RD5 | Upgrade keeps everything | Given the database of the live app (version 4), with items, templates and room changes already received, when the new app opens it, then nothing is lost and the rooms are built |
| RD6 | Old and newer files | Given change files and backups made before the rooms, then they read exactly as before. Given a device on the live app receives room changes, then it shows no new item, loses nothing and passes them on. Given a kind of change made by a later version, then it is kept and passed on, never shown |
| RD7 | Backups keep the rooms | Given a backup, then it holds the rooms, readable in `data.json`, and their own pictures; importing it brings them back and never undoes a later move |
| RD8 | Room pictures where they are used | Given an own sticker, poster or photo of a spine, then every device sends it, a device that shows the rooms fetches it, and the phone does not |

### The rooms' promises (package P4c, decision 127)

What is always true in the Library and the Crypt, whatever the owner does and in whatever order. Checked after every action of random lists of every room action in both approved rooms, with undo, redo and saving mixed in (`src/room/promises.test.ts`), and on purpose in the hard corners (`src/room/edges.test.ts`). The checker (`src/room/reference/promises.ts`) is written apart from the rules, from plain sizes, so a mistake in the rules is not repeated in it.

| # | Promise | Check |
|---|---|---|
| R1 | Nothing floats | Given any action, then every thing stands on a shelf, a wall shelf, a built-in part, the floor or a thing that holds it up, within its ends; a leaning one leans on a neighbour (or a pile) at least 78 % as tall, a divider or the side of its bookcase |
| R2 | Nothing overlaps | Given any action, then no two things fill the same place, and nothing covers wood, a divider, the window or a built-in part. As many things as fit may stand side by side on one lying book: one let go there stands against its nearest neighbour, and goes to the shelf when there is no room left (B-048) |
| R3 | Nothing tips | Given any action, then every pile's weight is over what holds it up, also after any thing on it is taken away, and a book lying across others rests on straight books |
| R4 | Nothing sticks out | Given any action, then nothing goes through the ceiling, out of its bookcase or out of a coffin's outline |
| R5 | The wood is sound | Given any carpentry, then every bookcase, row, divider, wall shelf and poster keeps to its limits and stays under the ceiling, and nothing fixed covers anything else fixed |
| R6 | Nothing lost or doubled | Given any action, then each thing the owner has is in exactly one place: in one room or in the unpacking box. A decoration or a kept place (a wish) never goes into the box. Both rooms see the same box and the same looks. No bookcase or wall shelf has a name used in the other room |
| R7 | No means nothing changed | Given an action that is refused or asks first, then the rooms are exactly as before. An action in one room never changes the other, except the box and looks they share |
| R8 | Earlier rooms stay as they were | Given any action, then the rooms before it are left untouched, so undo can bring them back |
| R9 | Undo and redo | Given up to 100 changes, then undo goes back one change at a time, undo all the way gives the start exactly, and redo all the way gives the last change again. A refused action adds nothing to undo |
| R10 | Save and reopen | Given any rooms, when they are saved to the database and opened again, then they are exactly the same (the "press again to go further" memory is not saved). A room saved by an older version opens with the first sizes. A saved part this version cannot read is left out of the rooms and kept in the database untouched |

Edge cases tried on purpose: a bookcase made narrower, lower or with a thicker board than its books allow; a row and a whole bookcase taken away from under books (the books go into the box, after asking; the last bookcase always stays); a wall shelf with a book on it put away (refused); a divider moved through a book; two things dropped on one spot; the largest and smallest sizes of a book and a bookcase; 2,000 books in one room and the box; a room saved by an older version.

### The Library, looking only (packages P5a and P5b, decisions 131, 132 and 134)

The laptop can show the collection's manga and books as spines and covers on bookcases in the gothic room. Only looking: nothing in it can be moved (that is P6). It stays quick with 2,000 books (P5b, L11 and L12). It comes behind a switch until it is complete (plan section 6).

| # | Rule | Check |
|---|---|---|
| L1 | Behind a switch | Given the laptop, when I turn on **Try the new rooms** in Settings, then **Library** appears beside the other tabs, and it is still there after closing and opening the app. It is off at first. Turning it off takes it away. The phone never shows it |
| L2 | My books on the bookcases | Given nothing has been arranged yet, when I open the Library, then every manga and book I own stands on the shelves, a series together in volume order, everything in alphabetical order, with as many bookcases as they need (at least the three of the approved room). The first volume of a series that has a picture stands cover out. CDs, figures, Funko Pops and wishlist items are not there. Nothing floats or covers anything. Every device shows the same, and nothing is saved |
| L3 | A saved room as it was saved | Given an arranged room, then each thing stands where and how it was saved (upright, cover out, lying, leaning, upside down), in bookcases with their saved sizes, rows and dividers. Books without a place wait in the unpacking box, which says how many. A wishlist item whose place is kept shows pale with a dashed edge and says it is on my wishlist. A deleted item is gone, and whatever can no longer stand where it was saved waits in the box; nothing is drawn floating or on top of something else |
| L4 | Spines | A spine shows the name written down it and the volume number at the top, plain (1, 2, 3) unless the series is set to Roman numerals, in the owner's own colours, words and number where saved, and otherwise a colour that is the same for the whole series. Text keeps 4.5:1 contrast on every colour the app picks. Volume 0 shows 0; a very long name stays inside the spine |
| L5 | Covers | Given a book faces out, then its picture fills the front; without a picture, the front is drawn with the name and number |
| L6 | Keyboard | Given the Library, then Tab goes through the books in reading order (bookcase by bookcase, shelf by shelf from the top, left to right), the focused book is outlined and in view, and each says what is written on it (name, then volume number as the spine shows it) and its shelf, so asking for it by voice finds it. Enter opens its details; closing them puts the focus back on the book. Esc closes them |
| L7 | The door | The door to the Crypt stands at the end of the wall; pressing it walks there (CR1) |
| L8 | Only looking | Opening the Library, looking round, pressing keys and dragging the mouse across it change nothing and save nothing |
| L9 | Empty and broken | With no manga or books the room shows, with "Your manga and books will stand here". If the rooms cannot be read, it says so, with Retry |
| L10 | Accessible | axe finds nothing on the Library with books in it, also with 2,000 |
| L11 | Quick with many books | With 200, 1,000 and 2,000 books, arranged or not: pressing **Library** shows every book in under 0.7 s, and so does jumping to the far end of the wall; walking along the wall keeps at least 45 frames a second, with no frame over 50 ms (one hiccup allowed). Working out a saved room takes about as long per book with 2,000 books as with 200 |
| L12 | Drawn as it comes into view | Only the bookcases near the window (the window and half a window either side) are drawn, and only their pictures are read. Every book further away is still a button in reading order, so Tab and screen readers reach it; Tab or walking brings it into view, wholly, and drawn |

L8 changes with P6: the arrow keys, Delete and Ctrl Z now move things (M1, M4, M5), and from stage 2 dragging a book and the Move buttons (M9 to M14); looking, Tab, Enter, the door, walking along the wall and a drag that is stopped still change nothing.

### Coming closer in the rooms (decision 194)

In the rooms the zoom means how close the owner stands, like leaning in to a shelf. The words and buttons around the room keep the size of the app's own zoom (F8).

| # | Rule | Check |
|---|---|---|
| Z1 | Closer and further | Given the Library or the Crypt, when I press + or − (at the bottom of the menu, or Ctrl + / Ctrl −), then the wall and everything on it gets bigger or smaller, by the same factor as the number shown, from 50 % to 300 % (50, 75, 100, 125, 150, 175, 200, 250, 300). At 100 % the whole height of the wall fits its window. Ctrl 0, or pressing the number, goes back to that |
| Z2 | The room stays put | Zooming in moves nothing around the room: its window keeps its place and size. Zoomed out, the window is as low as the wall, and a short wall's floor goes on to the edge. axe finds nothing at either end |
| Z3 | Closer to what I look at | Given the mouse over the room, when I turn its wheel with Ctrl held (or pinch on a touchpad), then what is under the mouse stays there, and the browser's own zoom does not change. With the keys and buttons, the thing that has the focus stays in its place, or else the middle of the view |
| Z4 | Looking round | Zoomed in, the wall is taller than its window: Shift and the wheel go up and down, the wheel alone walks along as always, the bare wall can be dragged both ways with the mouse, and Tab brings each thing into view. A book carried to the top or bottom edge takes the view there |
| Z5 | Remembered, apart from F8 | How close is kept on this device, the same for all four rooms, also after closing the app. It does not change the app's own zoom, and the other way round; with the app's own zoom on, what is dragged stays under the mouse |
| Z6 | The Choir and the Summoning | The same + and − make the wheel, an open case and what was called bigger or smaller. The Choir's buttons stay in reach, and the wheel stands in the middle on coming in |
| Z7 | Quick | With 2,000 books a step of the zoom shows within 0.3 s, and walking along close by keeps the numbers of L11. From the furthest, where twice as much of the wall is drawn, at least 20 frames a second |

### Moving things (package P6, decisions 135 to 137, stage 2 decisions 139 to 142)

The owner moves things in the Library, and every change is saved by itself, synced, and can be undone, also after closing the app (decision 76). Stage 1 is the keyboard; stage 2 adds dragging with the mouse and touch, the outline where it lands, and the Move left and Move right buttons. Still behind **Try the new rooms**.

| # | Rule | Check |
|---|---|---|
| M1 | The arrows move a book | Given a book has the focus, when I press → or ←, then it moves one small step (4 units) that way, is saved, and keeps the focus; stopped, it says why ("It touches Berserk. Press again to go past."), and pressing again goes past. Held down, it keeps going and never jumps. Given nothing was ever arranged, then my first change saves the whole first arrangement with it, so the books are never shelved anew around it; a book added later waits in the box |
| M2 | Only what changed is saved | Given a change, then only the parts it changed are written, as room changes in the change log (they sync and go into backups); details and parts this version does not understand are kept as they are. A refused action, a refused undo and only looking write nothing |
| M3 | A failed save | Given a change cannot be saved (storage full, a broken rule), then it says "That change could not be saved, so it was not made. Nothing was lost. Please try again.", nothing of it is written, and the room shows what is stored |
| M4 | Delete asks first | Given a book I own has the focus, when I press Delete or Backspace, then it asks "Put Berserk 2 in the unpacking box?" (adding "What lies on top goes along." for a pile); No changes nothing, Yes puts it in the box. A kept place of a wish is freed without asking. Two quick presses are made one after the other, each on the result of the one before |
| M5 | Undo and redo across a reload | Given changes, then Ctrl Z takes back the last one ("Put back as it was."), Ctrl Y or Ctrl Shift Z brings it back ("Done again."), from anywhere on the page but not while typing in a field. The last 100 are kept on this device, also after closing the app. A new change ends redo. Undo takes back only what I did, never the tidying of the room (M6) |
| M6 | Another laptop's changes | Given a sync brought changes while the Library is open, then my next change is worked out on the room as it is stored now. Undo and redo never change a detail another laptop changed last: if one of mine was changed there since, undo says "Another device has changed this since, so undo cannot go further back." and forgets that far back. If undo would put a thing where another laptop has put something since, it says "Something else stands there now (moved on another device), so nothing changed." Things that cannot stand where they were saved are shown in the box (a wish without its kept place), and my next change writes that . A step that holds a deleted thing is never forgotten because of a clash (U6) |
| M7 | Never the collection | Given any change, undo or redo in the rooms, then no item of the collection is changed or deleted, except by **Delete** in the unpacking box (U6) and by its own undo and redo |
| M8 | Undo steps read back safely | Given the stored undo steps are damaged or from an unknown version, then the Library opens with nothing to undo |
| M9 | Dragging a book (stage 2) | Given a book, when I press it with the mouse and move more than a few pixels, then it follows the pointer, drawn wherever it is carried, even far along the wall; an outline shows where it will land, with the rules of the room (it falls onto what is under it, a leaning book with nothing to lean on stands straight, what lies on it comes along). Let go, it lands there, is saved as one change, and Ctrl Z takes it back. A press that does not move opens its details, as before. Over the unpacking box the box lights up, and letting go puts it in the box (no question: it was carried there on purpose, and Ctrl Z brings it back) |
| M10 | Where it cannot land | Given I carry a book where it cannot land, then no outline shows; let go, it goes back and the room says why in plain words ("There is nothing under it there, so it went back.", "The nearest gap is too far from there, so it went back.", "It is too tall for that spot, so nothing moved."), and nothing is saved |
| M11 | Dragging by touch | Given a touch screen, a finger swiped across the wall walks along it as before; a finger held still on a book for 0.3 s picks it up, and then it follows the finger as with the mouse |
| M12 | A drag that is stopped saves nothing | Given a book is being carried, when I press Esc, or a second finger touches, or the browser takes the pointer away, or the window loses the focus, or a sync or any other change of the room arrives, or I let go outside the room (over the menu or the heading), then the book goes back where it was, the room says "Nothing moved.", and nothing is saved. While a book is carried, the keys do not move anything else |
| M13 | The wall walks along with the drag | Given a book is carried within 70 pixels of the left or right edge of the room, then the wall walks that way until the end, and the outline follows what is now under the book |
| M14 | Buttons for the chosen book | Given I chose a book (pressed it, or Tab reached it), then in the list under **This book** (AB2) **Move left** and **Move right** move it one small step as the arrows do (held down, they keep going); **In the unpacking box** asks first, as Delete does; **Undo** and **Redo** do what Ctrl Z and Ctrl Y do, and are greyed out when there is nothing to undo or redo. Every button is at least 44 pixels high and reachable by Tab |
| M15 | The room's own question | Given the room asks before putting a book in the box, then it asks in its own box over the Library, not the browser's: the question is read out, the focus is on **Put it in**, Tab stays between **Put it in** and **Keep it here**, Esc means Keep it here, and afterwards the focus goes back where it was. axe finds nothing while it is open. The question before a delete starts on **Keep it** (U6) |
| M16 | Dragging is quick | Given 200 books, a drag keeps about 60 frames a second, with no frame over 50 ms; given 2,000 books, at least 45 frames a second (plan section 7). Letting go shows the book in its new place within 300 ms, like a step (decision 138). Measured in the built app with the mouse moved in steps (`e2e/p6-dragging-speed.spec.ts`) |

### The buttons above the room (request 125, decision 201)

There were up to thirteen buttons on two lines, and the owner found them hard to find their way in. Now there are seven on one line, always the same ones; what is about one book is in one list.

| # | Rule | Check |
|---|---|---|
| AB1 | One line, always the same | Given the Library or the Crypt, then above the room stand only: how many things are on the shelves with what was said last, and on the right three groups: **This book** and **Select several**; **Unpack 99**, **Carpentry** and **Decorate**; and Undo and Redo as arrows (named "Undo" and "Redo", with their keys in the tip). Choosing something adds no button and takes none away |
| AB2 | This book | Given a chosen book, when I press **This book** (**This CD**, **This figure** or **This Pop** for those), then a list opens under it, with the whole name at its top: **Change its look**, **Move left** and **Move right**, **Make a gap after it**, **In the unpacking box** and **Take to the Crypt** (or Library). With nothing chosen it says how to choose one |
| AB3 | The list goes away by itself | Given the list is open, then choosing from it closes it and does it, with the focus back on **This book** (or on what opened); only **Move left** and **Move right** keep it open, to press again. The same button, `Esc` (which then closes nothing else), a press anywhere else, or `Tab` past its end closes it too |
| AB4 | What waits is said once | **Unpack 99** says how many wait in the unpacking box; the line does not say it again. The same in the Choir |
| AB5 | It fits | The buttons are one line from a window of 1000 pixels on. The words stand beside them where they have 480 pixels (so also what the room says at its longest is no higher than the buttons, and never moves the room), else on a line of their own above. "Looking for …" (SU6) stands on the line of the buttons. The room is as much higher as the second line of buttons took, and the page still fits a 1280 by 720 window |

### Moving several together (request 123, decision 199)

The approved design's "Select several", for the shelves of the Library and the Crypt and for the unpacking box shown one by one. Without a screen it is `room/together.ts`; the drag is the same as for one (M9 to M13).

| # | Rule | Check |
|---|---|---|
| MT1 | Choosing them | Given the Library or the Crypt, then **Select several** (above the room, always there) starts choosing, with the book chosen last already in; each press on a book, on a shelf or in the box, then adds it or takes it out again and opens nothing. `Ctrl` and a press does the same at once, without the button; `Shift` and a press adds all from the last one to this one, when both stand on the same shelf (or wait in the box). The chosen ones are lit, and said as pressed |
| MT2 | What is above the room meanwhile | The button **This book** says how many instead ("5 chosen"), and its list (AB2) has **Change their look** (K13), **Put them on** with a list of shelves, **In the unpacking box**, **Take to the Crypt** (or Library) and **Choose none**. In place of the count, the line says what to do ("Press the books you want to move together. Esc stops choosing.", then "5 chosen. Drag one and all go along."), read out as it changes. The room does not move when it changes. `Esc` or **Select several** again also ends choosing |
| MT3 | Dragging them | Given several chosen, when I drag one of them, then all go along, drawn side by side with how many they are; one that is not chosen is dragged alone. Each keeps how it stands (cover out, lying, turned; one that leans stands straight) and takes along what lies on it. They land side by side in the order they stood (shelf by shelf, left to right, then those from the box), the one held where I let go; the outline shows every place |
| MT4 | Where they land | On the nearest gap of that shelf with room for all. Let go over a lying book, they stand on it when all of them fit there, else on its shelf (also a whole series, U10) |
| MT5 | What does not fit | It goes into the unpacking box and the room says how many ("3 of 5 are on: … 2 did not fit and are in the unpacking box."); from the box it stays there. If a kept place of a wish or a decoration would have to go, nothing moves and the room says why (B-009) |
| MT6 | Into the box | Dragged to the box, by the button or with `Delete` (these two ask once for all of them), all go in; dragged onto a place in the open box, they stand there in their order |
| MT7 | One Undo | Whatever moved them, one **Undo** puts all of them back. After they moved, choosing ends |
| MT8 | Through the door | **Take to the Crypt** asks once, puts all in the box and goes there; they are still chosen, so opening the box and dragging one takes all |
| MT9 | Quick | With 2,000 books and 30 chosen, carrying them keeps at least 45 frames a second, and letting go shows them within 300 ms |

### Carpentry on screen (package P7a, decisions 145 to 148)

The owner changes the bookcases and wall shelves of the Library with the approved design's carpentry (the rules of P4b). Package P7a gives every action plain controls that work with the mouse, a finger and the keyboard; P7b draws the prototype's panels with their pictures over the same logic. Still behind **Try the new rooms**.

| # | Rule | Check |
|---|---|---|
| W1 | Choosing the wood | Given the Library, then each bookcase's name plate is a button ("Berserk shelf, bookcase. Change it"), also for bookcases far along the wall, and each wall shelf and plinth is a button; Tab reaches each in reading order, before that bookcase's books. Pressing one, or Tab reaching it, opens the **Carpentry** panel for it. With nothing chosen, **Carpentry** lists the bookcases and wall shelves, adds a bookcase, a wall shelf or a plinth, and has **Compact**. A row or a divider is chosen from its bookcase's panel; **Bookcase** goes back to it, **Close** closes the panel |
| W2 | A bookcase | Its panel has: Name, Width, Height, Made of (wood, glass, stone, coffin), **Move left** and **Move right** (held down they keep going), Compact, the rows from the top (each with how many things stand on it, **Take out**, and **Add a row** above, between and below), a divider through all rows, and **Take the bookcase away** |
| W3 | A row | Thickness; Length and which end is cut (not for the bottom shelf, which holds the bookcase together, nor in a coffin, where the panel says why); Space above it; the board under it **Up** and **Down** (the space moves to the row below, the bookcase keeps its height); **Put a divider in this row**; **Add a row above** and **below**; **Compact this row** (closes its gaps, same order); **Take it out** |
| W4 | A divider | Thickness, Length, Place (from the left), It stands on (which row), **Take it out** (the books stay). Given it does not fit where asked, then the room says why and offers **Slide the books aside for it**, which makes room in its rows, keeping the books' order, or says which row is too full |
| W5 | A wall shelf or plinth | Width; Thickness (a shelf); Height (a plinth); **Left**, **Right**, **Up**, **Down** (a plinth only left and right); **Put it away** (only when empty: "Take the things off it first.") |
| W6 | A gap after a book | Given a chosen book on a shelf, then **Make a gap after it** (under **This book**, AB2) opens a finger's width after it, as the prototype does |
| W7 | Keys on the wood | Given a bookcase's plate has the focus, then ← and → move the bookcase 6 units (with Shift 1), saved; stopped by something it says what, and pressing again goes past it or trades places with the next bookcase; held down it never jumps; Delete or Backspace asks before taking it away. Given a wall shelf has the focus, then the arrows move it 6 units (Shift 1), a plinth only sideways, and Delete or Backspace puts it away when it is empty |
| W8 | Asks first | Given a row or a bookcase with things on it is taken out or away, then the room asks in its own question, in the prototype's words ("Take out the top shelf? The 3 things on it go in the unpacking box.", **Take it out**, **Keep it**); Keep changes nothing and saves nothing; yes puts what the owner has in the unpacking box and says so. Given the room changed meanwhile (a sync) so that the question would now be different, then it asks again and changes nothing yet |
| W9 | Saved and undone like a step | Given any carpentry, then it goes through the same state layer as a step (M2 to M7): worked out on what is stored, saved at once, undone with Ctrl Z and the Undo button also after a reload, never taking back another device's change, never writing an item; a refused change saves nothing and says why; a failed save says so and the room shows what is stored. A slider saves when it is let go (or with each arrow key on it), not while it is dragged |
| W10 | New names never clash | Given a new bookcase, wall shelf, plinth, row or divider, then its name holds a mark of this device's own (random) and a number, and is used by no stored part, not even one this version cannot read, so two devices never make the same name and nothing stored is written over |
| W11 | Quick | Given 2,000 books, then moving a bookcase a step, changing a row's space and adding a row each show within 300 ms, as a step does (decision 138) |
| W12 | Accessible | axe finds nothing with the Carpentry panel open for a bookcase, a row, a divider and a wall shelf, or with its question open; every control has a label and is at least 44 pixels high; the panel works at a narrow laptop window |
| W13 | The prototype's panels (P7b) | Given the Carpentry panel, then it looks as the approved prototype's side panel, in every theme (the room keeps its own look): picture buttons for a new bookcase, wall shelf and plinth; each bookcase and wall shelf to change shown by its picture; **Made of** with a picture of each look; the rows as a list with **Take out** beside each and dashed lines that add one; the chosen one of a few filled; the wish as a strong red button. A bookcase's picture is made by the room's own drawing. Every control is at least 44 pixels, shows the keyboard's focus, and works by keyboard and finger; nothing spills sideways, also with the longest names; its text reads at 4.5:1 or more. Under the room on a narrow window it is as wide as the room |
| W14 | Choosing moves nothing | Given any window width the app has a laptop layout for, then choosing a book (also one with a very long name) or a bookcase does not move the room up or down |
| W15 | Each kind drawn as itself | Given a bookcase of wood, glass, stone or a coffin, then it is drawn as the approved prototype draws that kind, at any size, with its rows cut back and its dividers: glass as a metal frame with a pointed top, stone as a tomb wall with a gable, a cross and a round arch over every niche. The same drawing is on the **Made of** buttons. What fits on it is the same for wood, glass and stone |
| W16 | A glass cabinet | Given a glass bookcase, then every row has candlelight behind the things, and two glass doors are in front of them. The doors never catch a press or a drag. They stand open while I carry something, while the unpacking box is open, and while a thing in it, the bookcase itself, or one of its rows or dividers is chosen; otherwise they are closed. A computer that asks for less movement shows them open or closed at once, without the swing |

### How a book looks (package P8, decisions 152 to 155)

The owner changes how one book looks and stands, as in the approved design's book panel, with the rules of P4b. Still behind **Try the new rooms**.

| # | Rule | Check |
|---|---|---|
| K1 | Opening the panel | Given a chosen book (manga, book or CD), then **Change its look** (first under **This book**, AB2), or the key `L` on the book, opens a panel beside the room in the look of the Carpentry panel, with the focus on its title. Only one of the two panels is open. It shows the chosen book: choosing another book (pressing it, or Tab) shows that one; while the panel is open a press on a book does not open its details. **Close** or `Esc` shuts it and gives the focus back to the book or button it was opened from. For a figure or a Pop it has other things in it (FP1) |
| K2 | How it stands | **Upright**, **Lay flat**, **Cover out** (the one it is, filled); **Tilt** from 18 degrees left to 18 right in steps of 2 (not while lying flat); **Turn it upside down** and back; **Move it to** a shelf chosen from a list, with **Move it**. What does not fit is refused in the rules' words and nothing is saved |
| K3 | Thickness and height | Two sliders within the limits (thickness 14 to 64, height 90 to 150 units), showing a percentage of the first size. Asked for more than fits, the book goes as far as it can and the room says what stopped it; **Make a gap after it** is then offered when there was no room beside it. A book standing cover out has no thickness slider, and the panel says why |
| K4 | Colours | **Book colour** and **Text colour**. Given the two are hard to read together (under 4.5:1, as for the phone templates), then the panel says so as soon as they are picked, with **Fix the text**, which picks a readable text colour |
| K5 | Words and number | **Words on the spine** (34 letters at most) and **Number** (5 at most). Left empty, or the same as the item's, it follows the item again. The book is then called aloud by the new words |
| K6 | Roman numerals | For a manga in a series, one tick: **Roman numerals on all of Berserk**. It changes every volume of that series, also ones added later, on every device, and unticking it brings plain numbers back. It is saved as the series' own setting, never on an item |
| K7 | A photo of the real spine | **Use a photo of its real spine** cuts the picture to the spine's shape (a wide one is turned upright) and shows it instead of the drawn spine; **Take the spine photo off** brings the drawing back. A file that is not a picture is refused in plain words. The photo is kept on the device, synced and in backups like other room pictures, never in the repository |
| K8 | Back to how it came | Shown once something was changed: the first size, colours, words, number and drawn spine again. With no room for the first size, the rest comes back and the room says the size stays |
| K9 | Saved and undone like a step | Every change above goes through the state layer (M2 to M7): saved at once, synced, undone with Ctrl Z also after a reload, never writing an item. A slider or colour saves when let go, a field with Enter or on leaving it, also when the panel moves to another book, and only ever to the book it was typed for. The keyboard's focus stays on the control that saved (bug B-023) |
| K10 | Quick and accessible | Given 2,000 books, a new colour, a new thickness and the Roman tick each show within 300 ms. axe finds nothing with the panel open; every control has a label and is at least 44 pixels; the panel works by keyboard and finger, and nothing spills sideways at a narrow window |
| K11 | The same colours on a whole series | Given a manga in a series of two or more, then **All of Berserk** (under **The same colours on**) gives every volume the book and text colour of the book shown, in one change that one Ctrl Z takes back: on the shelves, in the box, in the other room, and volumes added later. A volume can still be coloured on its own afterwards, and then keeps that. **Take the colours off all of Berserk**, shown once any of it was coloured, brings the first colours back. Only colours change: words, numbers, sizes and spine photos stay |
| K12 | The same colours on a whole row | Given a book on a row with others, then **This whole row** (on a wall shelf: **This whole shelf**) gives every book there the colours of the book shown, whatever its series, also what lies on top, in one change; figures and decorations are left alone. A book moved off the row keeps its colours, and one put there later has its own. **Take the colours off this row** brings back what each had before a colour of its own (its series' colours, else its first ones) |
| K13 | The look of all that are chosen | Given several chosen (MT1) with a manga, book or CD among them, then **Change their look** (first in the list under "5 chosen") or `L` opens the panel for all of them, and a panel that is open already turns to all of them as soon as there are two. Its title is "5 chosen", it says that every change here goes to all of them, and it has how they stand, upside down, thickness, height, both colours and **Back to how they came**. What is about one book (tilt, moving, words, number, Roman numerals, spine photo) is not there. Figures and Pops among them keep their own look, and the panel says so. With one chosen it is that book's panel. They stay chosen, so more can be changed. Those waiting in the box are changed too, except how they stand |
| K14 | One thickness, one height | Given several chosen, then each slider gives all of them the same thickness or height ("Not all the same" until then). Books that touched still touch; the others on that shelf keep their order and slide along to make room, into the free places first; nothing leaves its shelf, falls or is covered. Where a shelf has no more room, those on it go as far as all of them can, and the room says how many and why. A book standing cover out gets the thickness too, seen once it is upright |
| K15 | How all of them stand | **Upright**, **Lay flat** and **Cover out** turn each where it is, on its own shelf, from the left as many as there is room for; the room says how many. **Turn them upside down** turns all, or, when all are already, all the right way up |
| K16 | One change | Each of these is one change: one Ctrl Z takes it back for all of them, nothing is written on an item, and with 2,000 books and 30 chosen it shows within 300 ms |

### The unpacking box (package P9, decisions 156 to 161)

New things wait in the unpacking box until the owner puts them on a shelf. Still behind **Try the new rooms**.

| # | Rule | Check |
|---|---|---|
| U1 | What is in the box | Given an arranged Library, then the box holds, in this order: what was put in it (in the owner's order), what cannot stand where it was saved, and every manga and book the owner has that has no place in either room (added or bought later: oldest first). Given a Library never arranged, then every book stands on the shelves as before and only what was packed is in the box. A CD, figure or Pop does not arrive by itself; a wish and a decoration are never in it. Opening, looking, a sync and adding an item write nothing |
| U2 | Opening it | **Unpack 3** on the line above the room, or pressing the chest in the room, opens the box beside the room, in place of the other panels; **Close**, `Esc` or the same button shuts it and the focus goes back. Empty, it says "Nothing is waiting." Saved pieces this version cannot read are counted in words and are kept as they are |
| U3 | A look at one | Pressing a thing in the box (click, tap, Enter) shows a card with its picture, name and maker, "Number 2 of 5 in the box", **One place earlier**, **One place later**, **Put it on** a shelf, **Delete it** and **Close**. `Esc` shuts the card; a second `Esc` shuts the box |
| U4 | Order | Dragging a thing along the box, **One place earlier** or **later**, and `←` `→` on a thing change the order, saved and undone like a step. At an end nothing changes |
| U5 | Out into the room | Dragged from the box onto a shelf, a thing goes there by the rules of a drag (M9, M10); where it cannot land it stays in the box and the room says why. Without dragging: **Put it on** a shelf, and **Put all 3 on** a shelf (what does not fit stays in the box, and the room says how many). A book dragged from a shelf onto the open box goes in at the place it is let go |
| U6 | Delete | **Delete it**, or `Delete` or `Backspace` on a thing in the box, asks "Delete Berserk 2? It leaves your collection." with the focus on **Keep it**. **Delete** takes the item out of the collection, on every device once synced. A held key asks once. `Ctrl Z` brings it back as it was, in its place in the box, also after closing the app; `Ctrl Y` deletes it again. Undo and redo never override a newer change (they say so and change nothing). `Delete` on a book on a shelf still only puts it in the box A deleted thing is never lost to another device's changes: undo still brings it back, saying "It is back. Another device has changed the rooms since, so it may not be where it was.", and a thing with no place then is listed in the box |
| U7 | Never by accident | Apart from **Delete** (U6) and its own undo and redo, nothing in the rooms writes an item. An item that is gone already is not deleted again ("It is no longer in your collection.") |
| U8 | Quick and accessible | Given 2,000 books with 1,000 in the box, opening the box, moving one a place, putting one on a shelf and deleting one each show within 300 ms. axe finds nothing with the box, the card or the question open; every control has a name and is at least 44 pixels; keyboard and finger work (a finger held 0.3 s picks a thing up, a swipe scrolls the box); nothing spills sideways at a narrow window, and the page still fits 1280 by 720 with a book chosen |
| U9 | Whole series in the box | Given two or more of one series wait, then the box has **One by one** and **Whole series** (remembered on this device). With **Whole series** the box shows one stack per series (manga by series, figures and Pops by theirs; anything else by itself), with how many are in it. Pressing a stack shows its card: its name, which volumes, and **Put them on** a shelf. The order and **Delete it** are under **One by one** |
| U10 | Out together | Given a stack, when I drag it onto a shelf (or use **Put them on**), then all its volumes stand there side by side in volume order, from where I let go, or from the nearest place on that shelf with room for all (also under a coffin's slanted sides); the outline shows each place beforehand. With no room for all, as many as fit stand there in order, and the rest stay in the box as a smaller stack, and the room says how many. It is one change: one Ctrl Z puts them all back. Let go where nothing can stand, or over the box, nothing moves |

### The Crypt (packages P10a and P10b, decisions 163 to 167)

Behind the same switch as the Library. The figures and Funko Pops the owner has stand in the Crypt, on the same rules as the books in the Library (the rooms' promises R1 to R10 hold in both). The furniture's drawings come with P10b: until then a figure is shown by its name.

| ID | Rule | Check |
|---|---|---|
| CR1 | The door | Given the Library, then its door ("Door to the Crypt") walks to the Crypt; given the Crypt, then its door, at the end of the wall as in the Library ("Door to the Library"), walks back. Walking writes nothing, and the rooms keep their own wall, furniture and places. The Library is the one shown after closing and opening the app. Nothing is said about the Crypt coming later any more |
| CR2 | What stands in the Crypt | Given my collection, then the figures and Funko Pops I own are the Crypt's things at first, and the manga and books I own the Library's; one I only wish for is in neither and never waits in the box, and a CD I own stands on the Choir's wheel (CH1). A thing carried into the other room (CR5) stands there, and stays there |
| CR3 | The first Crypt | Given no bookcase of the Crypt was ever saved, then it is furnished as the approved prototype's Crypt, without its decorations for now: the cases **Behind glass**, **The undead** (a coffin), **Pop graves** (stone), **The gallery** and **The vault** (tall, glass and stone), the plinth and the Crypt shelf. Every figure I own is put on it first, then every Pop, each series together in alphabetical order, filled left to right, shelf after shelf, the first place where the rules let it stand, with its outline inside the coffin's. What finds no place waits in the box. Nothing is saved until I change something in the Crypt (M2) |
| CR4 | Everything works there | Given the Crypt, then moving with the keys and the mouse or a finger, the box, Delete, Undo and Redo, the Carpentry panel and its keys behave as in the Library (M, W and U), on the Crypt's own wall. A figure and a Pop have a look panel of their own (FP1) |
| CR5 | Carrying between rooms | Given a chosen thing, then under **This book** (AB2) **Take to the Crypt** (in the Library) or **Take to the Library** (in the Crypt) puts it in the unpacking box, after the same question as **In the unpacking box** (and what lies on it goes along), and walks through the door, saying "It is in the unpacking box. Drag it to a place here.". Answering No stays in the room and changes nothing. The box is one for both rooms: what waits in it is shown in both, and there it goes on a shelf as any other thing |
| CR6 | The box in the Crypt | Given the Crypt, then the box holds, in the order of U1, what was put in it, what cannot stand where it was saved, and the figures and Pops I own with no place in either room (oldest first), unless the other room was never arranged and would shelve it on the spot |
| CR7 | Room for 150 | Given 150 figures and 40 Pops, then each has a place in the first Crypt, none waits in the box, and no promise is broken (checked by the promises' checker) |
| CR8 | Quick | Given 150 figures and 300 Pops, then opening the Crypt, and a step in it, are as quick as the Library's with its books (F6, M1) |
| CR9 | How a figure looks | Given a figure or a Funko Pop in the Crypt, then it is drawn as itself, not as a book: with its own photo shown whole when it has one (FP4 says which, for a Pop), else a drawn figure (a standing figure with a base, or a Pop's big head on a small body, in the window of its box) in the colour of its series; never a spine with letters. It is still one button, named as before, and turns as it stands (lying, leaning). A wished one keeps its dashed, pale look |
| CR10 | How the Crypt looks | The Crypt has its own rose window high on the wall and the stone tomb below it (the Library has its window and sill); the same for both rooms: the chest and the door |

#### Figures and Pops as I want them (requests 128, 129 and 132, decisions 203, 204 and 207)

| ID | Rule | Check |
|---|---|---|
| FP1 | Their look panel | Given a chosen figure or Pop, then **Change its look** (AB2) or `L` opens the look panel for it, on the same rules as a book's (K1, K9). It has its size, **Move it to** another shelf, for a Pop in or out of its box, for a figure standing or sitting (FP8), and **Back to how it came** once it was changed |
| FP2 | Any size | **Size** goes from 50 to 200 percent. The figure stays on its shelf and keeps its place; what touches it still touches it, and the others on that shelf slide along to make room (as K14). Without room it goes as far as it can and the room says what stopped it: the shelf above, or no more room on its shelf. What it stands on still carries it. It is one change: one Ctrl Z, and it is there after closing the app and on the other computer |
| FP3 | Only as big as it looks | A figure with a photo takes the room of its picture from its first change of size on: a low, wide one is not stopped by the shelf above because of the empty space over it. The picture itself does not jump. Without a photo it takes the room of the drawn figure |
| FP4 | In or out of its box | A Pop stands **In its box** (as at first) or **Out of its box**. In it, it shows its first photo, the box; out of it its second photo, the Pop itself, and it is as much smaller as it really is. With one photo it shows that one both ways and the panel says how to add the other; with none, both are drawn: a box with a window and the Pop in it, or the Pop alone. Put back in its box, the shelf makes room for it; with no room it stays out and the room says why |
| FP5 | A box is a box | Something can stand on a Pop's box, also another Pop in its box, and a sticker holds on it (DE5). Before it is taken out, what stands on it has to go: the room says so. A sticker stays with the box: it is not seen while the Pop is out, and is there again when it is back in. A Pop put in the unpacking box comes out of that in its own box |
| FP6 | On the shelf, not above it | A figure's and a Pop's picture stands on the shelf with its lowest point, whatever shape the picture has (B-054) |
| FP7 | Several at once | Given several chosen (MT1), figures and Pops and no book among them, then the panel changes all of them, as K13: one size for all, in or out of the box for the Pops, and back to how they came. With a book among them the panel is the books' (K13) |
| FP8 | Sitting on the edge | A figure **Stands** (as at first) or **Sits on the edge** (request 132, decision 207). Sitting, the lower part of its picture hangs down over the edge, in front of the shelf and of what stands under it. On its shelf it takes only the room above the edge. It stays so when it is moved to another shelf, onto a lying book or onto a Pop's box, after closing the app and on the other computer; one Ctrl Z takes it back. Made to stand again, it needs its whole height: with no room for that it stays sitting and the room says why. Several chosen (FP7) all sit or stand at once; a Pop among them is left as it is |
| FP9 | Where it sits | When a figure is first made to sit, the app looks for the seat in its picture: the lowest place where the picture is still wide, as only the legs are under it. In a photo with its background, or without a photo, two fifths of it hangs down. **How far it hangs down**, 5 to 75 percent, sets it exactly, and stays when the figure's size is changed |
| FP10 | Where there is no edge | On the floor a sitting figure stands on its lowest point, and the panel says why; put on a shelf again it sits. On a bottom shelf its feet come no lower than the floor in front of it. In the unpacking box and in the Summoning it is shown whole |

### The Choir (packages P11a and P11b, decisions 168 to 172 and 174 to 176)

Behind the same switch as the Library. The owner's CDs stand on a wheel of spokes round an upright pole, seen from the front, two of them facing you (request 61, decision 81). The order as a list, the owner's own photos of the case and the disc, and "I don't have it" are CH11 to CH16 (package P11b, decisions 174 to 176).

| ID | Rule | Check |
|---|---|---|
| CH1 | What is on the wheel | Given my collection, then every CD I own that stands in no room and is not in the unpacking box is on the wheel: in the order I gave it (saved as one part of the rooms, synced and undone like the others), then the ones added since, oldest first. A CD I only wish for is not on it. The rooms bar beside the page title (**The Library**, **The Crypt**, **The Choir**, the one shown marked) goes there and back; opening it writes nothing |
| CH2 | One place on or back | Given an open case, then **One place earlier** / **One place later** moves the CD one place in the order, from the last place to the first and the other way round, saves it, says "Moved one place on." / "Moved one place back." and turns the wheel to it; Undo and Redo (buttons, Ctrl Z, Ctrl Y) turn it back and again. With one CD nothing moves |
| CH3 | Off the wheel and back | Given an open case, then **In the unpacking box** takes the CD off the wheel to the end of the box (the Library's and the Crypt's box too) and says "… is in the unpacking box."; **Unpack N** in the Choir lists the CDs in the box, and **Put it on the wheel** puts one after the CD left of the pole, says "… is on the wheel." and turns to it. Only a CD in the box can go on the wheel. A change of the Library or the Crypt never writes the wheel |
| CH4 | Nothing else changes | Given a Library or Crypt with no CDs, then every change there is saved exactly as before the Choir existed |
| CH5 | Turning | Given the wheel, then ← and → turn it one CD, a scroll of the mouse wheel turns it (at most one and a half CDs at a time), and dragging sideways turns it; when the scrolling or the dragging stops it settles with one CD left of the pole and one right, and their names and artists are shown below them. Only those two take a click. With less motion asked of the system it turns without the slide |
| CH6 | Every CD can be reached | Given 50 CDs, then fifty presses of → bring every one to the front and the fifty-first the first again; Tab reaches every case in order, and the wheel turns to the one that has the focus |
| CH7 | Under the mouse | Given a case in front, then under the mouse (or reached by Tab) it grows a little and its disc comes further out of the case |
| CH8 | Taking a case apart | Given a case, then a click (or Enter) opens it: the wheel fades, the case comes apart a moment later into **Back**, **Disc**, **Booklet** and **Lid** side by side, each named; **Put together** / **Take apart** switches; ← and → open the CD before or after it; **Back to the wheel** or Esc closes it and the focus goes back to its case. The disc carries the cover picture, cut round, with the hole drawn (until P11b's own disc photo) |
| CH9 | Fits | Given a 1280 by 720 laptop, then the Choir with a case open fits without scrolling the page; no accessibility faults (axe) on the wheel, an open case or the box |
| CH10 | Quick | Given 50 CDs and 2,000 books, then opening the Choir from the rooms bar, and a move of one place, are as quick as a step in the Library (F6, M1) |
| CH11 | The order as a list | Given CDs on the wheel, then **The order** opens a list beside the wheel of every CD on it, numbered from the first, with name and artist; a press on a row picks it; **One place earlier** / **One place later** and ↑ ↓ move the picked CD (from the last place to the first and the other way round); **Show it on the wheel** shuts the list and opens its case. **Close** or Esc shuts it and the focus goes back to **The order**. The list and the unpacking box are not open at once |
| CH12 | Dragging a row | Given the list, then a row dragged and let go on another row takes that place; a press that does not move only picks the row |
| CH13 | One Undo for a run of moves | Given the same CD moved several places in a row (buttons, keys or dragging a row), then one **Undo** puts it back where it was before the run. A move of another CD, any other change of the rooms, or a change from another device starts a new run; moved back to where it started, nothing is left to undo |
| CH14 | Your own photos | Given an open case, then **Use a photo of the case**, **Use a photo of the disc** and **Use a photo of the back** take a picture of yours (any photo, shown filling the square; the disc's cut round; the back's shown whole); the case photo shows on the wheel, in the box and in the list, the disc photo on the disc, the back photo on the back of the open case. **Back to the first cover** / **Back to the first disc** / **Back to the plain back** take it off. Saved, synced, kept in backups and undone like any change; a file that is not a picture says so and changes nothing |
| CH15 | I don't have it | Given an open case of a CD you own, then **I don't have it, only keep its place** makes it a wished item in your collection; it keeps its place on the wheel, faint, is named as not yours, and is not counted among your CDs. **Found it** makes it yours again; **Give up its place** takes the faint one off the wheel (it stays wished). Undo and Redo turn it back. A CD changed to wished in the list keeps the place it had saved; a wished CD that never had a saved place stays off the wheel |
| CH16 | Changed elsewhere since | Given a CD's ownership changed on another device (or in the list) since **I don't have it** or **Found it**, then Undo says it has been changed since and changes nothing |
| CH17 | More than one disc | Given an open case (a special edition), then **Add a disc** puts one more disc in it, says "Disc 2 is in the case." and picks it; the line with the CD's name says how many there are. With two or more, each has a number to pick it by, the picked one stands up in front of the others, and **Use a photo of disc 2** / **Back to the first disc 2** and **Take disc 2 out** are about the picked one; when one is taken out, the ones after it move up with their photos. Taken apart, the discs stand side by side between the back and the booklet, numbered, and everything still fits (CH9). A case holds 1 to 12 discs. Saved, synced, kept in backups (the photos too) and undone like any change; on the wheel the first disc shows. A CD saved before this has one disc, with its photo |

### The Summoning (package P12, decisions 177 to 180)

Behind the same switch as the Library. A room only for finding: it is empty, you call a name, and everything of that name appears on its shelves (requests 53 and 60, decisions 77 and 79). Nothing there can be moved or changed.

| ID | Rule | Check |
|---|---|---|
| SU1 | Getting there | Given the rooms bar, then **Summoning** opens it. Every visit starts empty: a field **Call a name** with the focus, and up to six names to call as buttons (the series with the most figures and Pops). Nothing done there is saved |
| SU2 | Calling a name | Given a name typed, then after a short pause everything of that name appears, found as the list's search finds it (every spelling, series, maker, edition and kind; typos forgiven), a number picking that volume of a series named with it. Books and manga first, by series and volume; then CDs; then figures and Funko Pops together on a shelf of their own. Nothing of that name: **Nothing called “…”**. More than 200 show the first 200 and say how many more there are |
| SU3 | What you have | The line above says what is yours ("You have 3 of 5 volumes and 2 figures.") and what is missing: volumes in runs, then names, more than four as "N things"; or "Nothing is missing." |
| SU4 | Not yours | A wished item stands faint with a dashed outline and its name says you do not have it |
| SU5 | Where it stands | Given a press on a thing, then a card shows its picture, name, maker and place ("In the Library, on …", "In the Crypt, on …", "On the wheel in the Choir.", "In the unpacking box.", or "On your wish list; it has no place.") with **Go to it**, which opens that room with the thing in view (in the Choir, with its case open). **Close** or Esc shuts the card |
| SU6 | The search stays | Given a name called, when I go to another room, then that room says **Looking for “…”** with **Clear**, and the things of that name glow there (the Choir turns to the first). **Clear** ends it. In the Choir, with more than one CD of that name, **Next one** turns to the next. The next visit to Summoning is empty |
| SU7 | Fits and quick | Given a 1280 by 720 laptop, then the room fits without scrolling the page (the shelves scroll), with no accessibility faults; with 2,000 books a called name shows as quickly as a search in the list (F6) |

### Decorations on the wall, the rules (package P13a, decisions 181 to 184)

The rules for what hangs on the wall of the Library and the Crypt, carried over from the prototype and checked against it at random (requests 58, 65 and 70). The screens to hang, drag and change them, and pictures of your own, come with P13b.

| ID | Rule | Check |
|---|---|---|
| DE1 | What hangs | Posters (HIM, Picture, Nosferatu, Raven, Skull, Moon), a spider web, a spider, and stickers (bat, skull, heart, your own). Each has its own size; a poster, web or spider goes from 50 to 220 %, a sticker from 15 to 500 % |
| DE2 | Posters stay free | Given a poster, then it never covers wood, a wall shelf or plinth, the window or rose window, the unpacking box or another poster, and stays below the ceiling, above 776 and within the wall. Things stand in front of the wall: a figure may stand before a poster, and never stops one (request 70). Wood that would cover a poster stops: "The skull poster is in the way." |
| DE3 | Nothing floats | Given a web, then one straight edge of it lies on something: the ceiling, the underside of a wall shelf, the side of a bookcase (not a coffin), or the Library's window and sill; a spider hangs by its thread from the underside of something. A web never grows over a bookcase's inside, a shelf, the window, the chest or tomb, the box or a poster |
| DE4 | Webs go along | Given wood that moves, grows or shrinks, then a web on it goes along, as far along the edge as before. When its edge is gone or now covered, it takes hold of the nearest other edge within 90 (right into a corner when one is near); with nothing in reach it comes loose: "… The spider web came loose and is put away." |
| DE5 | Stickers lie on something | Given a sticker, then it lies flat on a book's spine or cover, a Pop's box, the flat part of a jar or lantern, a poster, the edge of a wall shelf, a plinth, the chest or the tomb's sides, a bookcase's frame or top; or on the bare wall, kept free like a poster. On a thing it moves, leans, lies and turns with it, and is never bigger than that side or over its edge, whatever size the thing has. Let go on a loose figure: "It does not hold on that…"; off the smooth part: "It only holds on the smooth part of that."; inside a bookcase: "There it would hang in the air…" |
| DE6 | Stickers come loose | Given a bookcase taken away (or its frame side gone), then a sticker on it comes loose and is put away, and the sentence says so. A sticker on a thing goes with the thing, into the box too |
| DE7 | Your moves | Hang up (on free wall nearest what you see, at 100, 80 or 60 %; a web at the nearest edge; or "No free wall for it. Take something down first."), drag, step with the arrows (6, or 1 with Shift), size, turn a web around, tilt a sticker, put away. Each says what the prototype says, and what would cover something is refused with its name |
| DE8 | Saved | Each hanging is a part of its own (kind, place, size, turned, tilt, what it holds on to or lies on). A part in another shape is left as it was and not shown |

### Decorating on screen (package P13b, part 1, decision 185)

| # | Rule | Check |
|---|---|---|
| DE9 | **Decorate** stands beside Carpentry in the Library and the Crypt. Its panel offers the posters, the spider web, the spider and the stickers; your own pictures are DP1 to DP6. Opening it gives its title the focus | `Decorate.test.tsx` |
| DE10 | Choosing one hangs it near the middle of what is seen; it is then the chosen one. What hangs is drawn from what is saved, so it is there again after closing the app, and what another device hung is shown too | `Decorate.test.tsx`, `e2e/p13b-decorate.spec.ts` |
| DE11 | The panel moves the chosen one a step, makes it smaller or bigger, turns a web around, tilts a sticker and puts it away. Every change can be undone | `Decorate.test.tsx` |
| DE12 | On the wall: press to choose, drag to move; the arrows move it (Shift: one unit), Delete puts it away. A move that is not allowed goes back and the room says why (DE1 to DE5) | `Decorate.test.tsx`, `e2e/p13b-decorate.spec.ts` |
| DE13 | Only one panel is open beside the room at a time; Esc closes Decorate and gives the focus back to its button | `Decorate.test.tsx` |

### The haunting (package P13b, part 2, decision 186)

| # | Rule | Check |
|---|---|---|
| HA1 | In the Library and the Crypt: smoke (DD6), bats, someone who looks in at the window (in the Crypt, something in the tomb's doorway), dust in the air (in the Crypt, fog on the floor) and sounds | `Haunt.test.tsx` |
| HA2 | A few seconds after the room opens, then every 13 to 32 seconds, one thing happens: bats, a visitor (only while the window is seen) or a noise. Nothing while the page is hidden or a book is being carried | `haunting.test.ts`, `Haunt.test.tsx` |
| HA3 | Each of the four has its own switch in Decorate, and **Calm the room** turns them all off (then **Wake the room** all on). The choice is kept on this device. All are on at first | `haunting.test.ts`, `Haunt.test.tsx` |
| HA4 | **Bats now** and **A visitor now** make one come at once (the room scrolls to the window) | `Haunt.test.tsx`, `e2e/p13b-decorate.spec.ts` |
| HA5 | On a computer that asks for less movement, nothing moves (no bats, visitor, dust or fog) and the panel says so; sounds still follow their switch | `haunting.test.ts`, `Haunt.test.tsx`, `e2e/p13b-decorate.spec.ts` |
| HA6 | Sounds are made by the browser (no files) and only after the first click on the page, as browsers require | by ear (the test page has no sound) |
| HA7 | None of the pieces can be pressed, take the focus or be read out; a press goes through them to the room | `Haunt.test.tsx`, the accessibility scan in `e2e/p13b-decorate.spec.ts` |

### Decorations on the shelves (package P13b, part 3, decision 187)

| # | Rule | Check |
|---|---|---|
| DD1 | Decorate offers fifteen decorations (candle, candelabra, lantern, skull, raven, hourglass, ivy, potion, dead roses, crystal ball, jar of eyes, head in a jar, brain in a jar, skeleton hand, cauldron). The one chosen is put on the free spot nearest the middle of what is seen, lower boards first; the room says where, or that there is no space | `Decorations.test.tsx` |
| DD2 | A decoration stands as a button that says its name and its shelf; it is saved, so it is there after closing the app and on the other computer. One of a shape this version does not know is left as it is and not shown | `Decorations.test.tsx` |
| DD3 | The arrows (held down too) and the panel's **← Left** and **→ Right** move it along its shelf like a book; every change can be undone | `Decorations.test.tsx` |
| DD4 | A candle, the candelabra and the lantern can be blown out and lit again | `Decorations.test.tsx` |
| DD5 | **Put it away**, Delete or Backspace takes it off the shelves; it never goes into the unpacking box, and Undo brings it back as it was. Books standing on it go to the box, asked first | `Decorations.test.tsx` |
| DD6 | Smoke rises from lit candles, the candelabra and the cauldron (six at most); **Smoke** in the haunting turns it off, and a computer that asks for less movement shows none | `Decorations.test.tsx` |
| DD7 | A decoration is picked up and dragged like a book, with the mouse or a resting finger (M9 to M13): it follows the pointer, an outline shows where it will land, and it goes on any shelf, the floor, a wall shelf or a plinth, across standing books, or onto what lies flat or a Pop's box. One that stands on a book or a Pop's box comes along when that is carried, and is drawn with it. Let go where it cannot stand, it goes back and the room says why. Let go over the unpacking box it is put away (DD5). A press without moving chooses it, as before. With Decorate open, the one dragged is the one chosen | `DecorationDrag.test.tsx`, `e2e/decorations-figures.spec.ts` |
| DD8 | Without dragging: the panel's **Move it to** lists every other shelf of the room, and **Move it** puts it there, after what stands there; with no room it stays and the room says so | `Decorations.test.tsx` |

### Your own pictures (package P13b, part 4, decision 188)

| # | Rule | Check |
|---|---|---|
| DP1 | **Make a sticker from a picture** takes a picture file and hangs it as a sticker with the picture's own shape: see-through parts and a plain background are cut away, and so is the empty room around it | `OwnPictures.test.tsx`, `cutout.test.ts` |
| DP2 | A chosen poster, picture frame or sticker has **Use your own picture**: the picture takes the place of the drawing, and the frame takes the picture's shape when the wall has room for it, else keeps its own and the picture's edges are cut off | `OwnPictures.test.tsx` |
| DP3 | Every picture added is listed under **Your pictures** in Decorate. Pressing one hangs it again | `OwnPictures.test.tsx` |
| DP4 | Taking a picture down, or it coming loose, loses nothing: it stays under **Your pictures** | `OwnPictures.test.tsx` |
| DP5 | **Forget it** removes a picture from the list, asked first, and can be undone. What already hangs stays | `OwnPictures.test.tsx` |
| DP6 | The picture is made small before it is kept (posters 640 px, stickers 480 px), travels in backups and to the other device, and until it arrives there the drawing shows. A file that is not a picture says so and nothing changes | `OwnPictures.test.tsx` |

## 4. Tech (details in ADRs 0004 to 0006)

- One installable web app (React, TypeScript, Vite) hosted on GitHub Pages. On Windows, install it from Edge; on the iPhone, add it to the Home Screen.
- Each device keeps its own data in IndexedDB (Dexie.js).
- Sync goes through the owner's Dropbox App Folder: per-device change files, per-field latest-wins merge, photos stored by hash.
- Pictures for the room (posters, stickers) are of two kinds, and both stay saved: the built-in ones ship with the app, the uploaded ones are kept in IndexedDB and synced by hash like item photos. Putting a poster or sticker in the box never deletes its picture. Uploads are part of the export.
- If the rooms of prototype round 4 are built: one search covers every room and every type, and a wanted item with a kept place is never counted as owned (decision 74).
- If the rooms are built: CDs get a room of their own (decision 81); nothing on the wall moves unless the owner asks, and gaps close only with Compact (decision 82); the unpacking box holds only the collection (decision 83).
- If the rooms are built, every change in them is saved by itself, and the last 100 edits can be undone and redone (`Ctrl+Z`, `Ctrl+Y`), also after closing the app (decision 76).
- If the rooms are built, the search room starts empty at every visit and only shows: it never moves, changes or saves anything (decision 77).
- If the rooms are built, search looks only at names: manga by name (and volume number), books by title and author, CDs by album and artist, figures and Pops by character and series (decision 80).
- Fuzzy search is our own small, tested function.
- Tests: Vitest, Testing Library, Playwright (desktop and phone sizes), and a fake Dropbox.

## 5. Restrictions and non-goals

- Fewer than 1000 items, so no premature optimization.
- The collection's data and the owner's photos never go into the public repo. The sample pictures of prototype round 4 are not part of the collection; they are there on Stefan's decision (decision 75).
- The iPhone adds and edits nothing (decisions 93 and 118). Own photos are added on the laptop only, for now.
- Not in v1: barcode scanning, totals and statistics, a currency setting or multiple currencies, sharing with other people, a Windows installer (.exe).
- The owner creates the Dropbox account and does every sign-in; Claude never handles passwords.

## 6. Build order (thinnest working slice first)

The first build (slices 1 to 7) is done. The approved round-4 design comes next, in the order of [the plan](../project/plan-round-4-into-app.md); each of its slices adds its checks to this spec before its code.

1. **Walking skeleton:** add, list and delete a manga locally (F1 minimum), running in the browser. Tests green.
2. **Ship it:** publish to GitHub Pages, install on Windows and iPhone, check offline. *Owner test.*
3. **Sync spike** (riskiest), in two parts (changed 2026-12-15, decision 31):
   - **3a, sync core:** every change is recorded on the device, and two devices merge through a pretend Dropbox in tests (ADR 0006). Needs nothing from the owner.
   - **3b, Dropbox:** the real Dropbox sign-in and storage, plugged into the same core. *Owner needs a free Dropbox account; owner test on the real devices.*
4. All five types, edit, photos (F1 to F3), then search (F5, F6), duplicate warning (F14), wishlist and price (F13).
5. Filters, series and superselection, missing volumes (F4, F7, F15).
6. Full sync and export (F16, F17), in two parts (decision 49): **6a**, export, import and the weekly backup, built now; **6b**, full sync, after slice 3b.
7. Settings and looks (F8 to F12), using the prototype the owner picks. Looks belong to each device (decision 50); see decisions 50–56.
