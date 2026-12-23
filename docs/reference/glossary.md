# Glossary

Words used in this project and what they mean. Use them the same way in the spec, the code and the screens.

| Term | Meaning |
|---|---|
| Item | One thing in the collection: a manga volume, a CD, a figure, a Funko Pop, or a book |
| Item type | One of: Manga, CD, Figure, Funko Pop, Book |
| Volume | The number of a manga book within its series. Each volume is its own item |
| Change | One recorded edit to one field of one item (or a delete marker). Devices sync by swapping changes, not whole items |
| Stamp | The time label on a change, from a hybrid clock that never runs backwards. When two devices edit the same field, the later stamp wins |
| Delete marker | A change saying "this item is deleted", so the delete reaches the other devices too |
| Series | A franchise or anime, for example "Jujutsu Kaisen". Manga, figures and Funko Pops can belong to one. CDs and books do not. It is a shared name, not a separate record (ADR 0007): a manga's name is its series |
| Superselection | One click on a series shows all its manga, figures and Funko Pops together (F7) |
| Missing volumes | Volume numbers from 1 to the highest owned one that the owner doesn't have, shown as "Missing: 1, 3–9" (F15, decision 42) |
| Filter | A dropdown that narrows the list to one value of a field, for example publisher "Viz" (F4) |
| Alternative names | Extra spellings of an item's name, so search finds it however it is written |
| Edition | Optional label for a version of an item, for example Limited, Deluxe or Chase. Regular and limited copies of the same volume are different items |
| Duplicate warning | A notice shown when an item being added looks like one already in the collection (similar name, same volume, same edition). It warns, never blocks |
| Price | Optional. For an owned item, what was paid; for a wishlist item, the most the owner would pay |
| Status | Whether an item is Owned or on the Wishlist |
| Owned | An item the owner has |
| Alternative name | Another spelling or title of an item (for example "JJK"). Search and the duplicate warning look at these too |
| Cover | An item's first photo. Items with no photo get a drawn cover in one of six colours |
| Duplicate warning | "You may already own this": shown while adding when an item of the same type, volume and edition has a similar name. It never blocks saving |
| Edition | Which version of an item it is (for example Limited). Two editions of the same volume are not duplicates |
| Wishlist | Items the owner wants but does not have yet. "Mark as bought" turns one into an owned item |
| Backup | One ZIP file holding the whole collection: every item, its photos and every edit. Made by Export, or weekly into a chosen folder on the laptop |
| Import | Reading a backup back in. It merges with what is on the device (the latest edit of each detail wins); it never wipes anything |
| Theme | A complete look (colours, fonts, corners, shadows) picked in Settings. Six come with the app; Clean Shelf is the default |
| Veil | A see-through layer in the theme's background colour over a background picture, so text stays readable (90 %) |
| Effects | Hover glow and grow, confetti, and now-and-then silly sounds. One switch turns all of it off |
| Looks | Theme, font, zoom, background and effects together. They belong to each device |
| App folder | The one Dropbox folder Shelf may use (Apps › the app's name). Shelf cannot see anything else in the owner's Dropbox |
| Connect | Signing in to Dropbox once per device, on Dropbox's own page, so that device syncs by itself |
| Sync status | The line under the app name: Synced, Syncing, Offline (changes are saved and will sync), or Sync problem |
| Sync | Bringing the laptop's and the phone's copies of the collection in step, merging changes made on either one |
| Room | Prototype only: a place of its own for part of the collection. You arrange the Library (books) and the Crypt (figures and Funko Pops) by hand, the Choir holds the CDs, and Summoning is for searching. In the app since P5a to P12 |
| Choir | The room for CDs (in the app since P11a). The cases stand on a wheel you turn; a click takes one apart. A CD you no longer have can keep its place, faint |
| Compact | The button that closes the empty stretches along the wall: everything slides left, keeps its order, and keeps 60 apart. Nothing closes a gap by itself (P4b, in `src/room/along.ts`) |
| Wall shelf | A board on the wall, not part of a bookcase. It may go anywhere it covers nothing |
| Plinth | A stone stand on the floor for one big piece. It moves only along the wall |
| Put away | Prototype only: what happens to a decoration you take off. It is gone; Decorate brings a new one. Things from the collection go in the unpacking box instead |
| Order list | **The order** in the Choir: all CDs in wheel order in one column, to drag or move up and down. The wheel follows |
| Preview card | The card that shows the one thing you pressed in the unpacking box, with buttons to move it one place; in the app also to put it on a shelf or delete it |
| Filter (phone) | Prototype only: on a phone page, show only one artist, album, manga series or anime. Shown as a chip under the title; tap the chip to remove it. |
| Look (phone) | The phone's own choice of template, text size and picture size. The choice stays on that phone; the templates themselves are shared with the desktop (decision 105). |
| Template (phone) | One look for the phone: colours, text font, heading font and maybe a background picture. Eight are ready; you can make up to six of your own, on the phone or the desktop. |
| Summoning | **The Summoning** (in the app since P12): the room for finding. It is empty every time you open it. Call a name and everything of that name appears on its shelves; nothing in it is saved or moved. The name stays in the other rooms (**Looking for …**) until **Clear** |
| Edit | Prototype only: one change you can undo and redo. Dragging a slider counts as one |
| Undo step | In the app (P6): one change in the rooms that Ctrl Z can take back, kept as the parts it touched before and after. The last 100 are kept on each device. A step whose details another device has changed since cannot be undone |
| Stack | Every volume of one series that waits in the unpacking box, taken out together (spec U9). In code, `Stack` in `src/room/stacks.ts` |
| Kept place | Prototype only: the dark silhouette of something you want, standing where it will go. Not counted as owned |
| Pocket Check | The product direction: the phone can check "do I own this?" in a shop (ADR 0001) |
| Diátaxis | The way the docs are sorted: how-to guides (do a task), reference (look something up), explanation (why), tutorials (learn by doing). See `docs/README.md`. |
| Maskable icon | An app icon whose picture stays inside the middle 80% circle, so a phone may crop it round or rounded without cutting anything off. |
| Nevermore | The app's name since 2026-12-17 (decision 108); before that, Shelf. Some inside names still say shelf and must stay (see the handoff). |
| Slice | One thin piece of the app built, tested and published on its own; the plan lists them in order. |
| Guard rail | A check the tools run by themselves so nobody has to remember a rule: lint, the secret scan, coverage, axe. Named `G1` to `G6` in the spec |
| Lint | An automatic reader of the code that warns about parts that are too long, too tangled or likely wrong (`npm run lint`). A warning is shown but never stops anything; an error stops the check |
| Secret scan | The check that reads the lines a push adds and fails if one looks like a key or password, because this repo is public (`npm run scan:secrets`) |
| Coverage | How much of the code the unit tests actually run, as a percentage (`npm run coverage`) |
| Promise test | A test that makes thousands of random inputs and checks a rule that must always hold (made with `fast-check`) |
| Axe | The tool that checks a screen for accessibility problems, such as a button with no name |
| Picture source | A free service that has covers for some kinds of items: Open Library (books, manga), AniList (manga series), MusicBrainz with the Cover Art Archive (CDs). In code, `CoverSource` |
| Match | One picture a search found, with its label and credit. In code, `CoverCandidate` |
| Template | A look for the phone: five colours, a text font, a heading font, and maybe a background picture with how much it is darkened. Eight **ready templates** come with the app (Crypt first); up to six **own templates** are the owner's, and sync (decision 117) |
| Phone pages | The four pages of the look-only phone: Books (books and manga), CDs, Figures (figures and Funko Pops) and Search. It opens on Search. Under 700 px wide (decision 118) |
| Search categories | What the phone's Search looks in: Manga, Books, CDs, Figures, Funko Pops. Manga, Figures and Funko Pops are on at first. A thing in a category that is off is offered, never denied (spec P9) |
| Template choice | Which template is in use on this device, with its text size and picture size. Never synced (`shelf-phone-look`) |
| Room part | One saved piece of the rooms (ADR 0009): a bookcase, a wall shelf, a decoration, a poster or sticker (a **hanging**), the **place** where a thing stands, the **look** of a thing there (a book's width and colours), the box's order, a series' numbering, or a room's settings. Each syncs like an item |
| Place | Where one thing stands: which room, on which board or thing, how far along, standing, facing or lying, and its lean. Saved as one value, so a move is never half of two moves |
| Board | Anything things stand on in a room: a bookcase row, a wall shelf, a plinth, the window sill, the chest, the tomb, or the floor. In code a bookcase row is named `<bookcase>:<row>` |
| Lying across | A thing lying flat over the tops of standing books (the prototype's "bridge"). It must balance on them; when a book under it is taken away it moves onto the tallest book still under it, or the taking is refused |
| Pile | A thing and everything lying on it. Taking one thing takes its pile along |
| Kept place | A place kept for something you do not own yet (decision 84). Taking it off frees the place; it never goes into the unpacking box |
| Look (of a thing in a room) | How one thing differs from its first look: a book's width and height, anything else's scale (60 % to 170 %). Kept per room as a room part. **Back to the first look** removes it |
| Divider | An upright board in a bookcase, standing on one row and reaching up through that row or several (or only part of the top one). Books stand on either side of it |
| Wished divider | A divider the owner asked for where it did not fit, shown as an outline. **Make room** slides the books beside it aside, in the same order, and puts it in |
| Close the gaps | Everything on a row slides left to stand together, in the same order, between the dividers |
| Drop | Letting go of a dragged thing: it lands as near to where it was let go as it may stand, or goes back with the reason |
| Entity | What a change in the change log is about: an item (no entity, as all old changes) or a template (`entity: "template"`). ADR 0008 |
| Credit | The line that says where a found picture came from, such as "Cover: Open Library", kept with the photo on the item (`photoCredits`) |
