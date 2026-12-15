# Decisions log

One line per important choice: date, decision, reason. Tradeoffs with real alternatives also get an ADR in [adr/](adr/). `ASSUMPTION` marks a minor choice made without asking; the owner can overturn it.

| # | Date | Decision | Reason |
|---|---|---|---|
| 1 | 2026-12-15 | Direction B "Pocket Check", built in A's order (thin slices first) | Duplicates happen in shops, where only the phone is at hand. See [ADR 0001](adr/0001-product-direction.md) |
| 2 | 2026-12-15 | The phone is a must, at least for looking things up | Owner: shops and conventions are where duplicate buys happen |
| 3 | 2026-12-15 | Author is mandatory only for manga and books; CDs use Artist; figures and Funko Pops have no author, they use Series and Publisher/Manufacturer | Figures and Funko Pops have no author; a mandatory field they cannot fill would block saving |
| 4 | 2026-12-15 | Manga: one entry per volume, with a Volume field and its own cover | Owner wants to see every volume and its cover separately. See [ADR 0002](adr/0002-one-entry-per-manga-volume.md) |
| 5 | 2026-12-15 | Wishlist is in scope | Owner request |
| 6 | 2026-12-15 | Effects (F12) take inspiration from github.com/MiniLeksi/spotify-theme-studio | Owner request |
| 7 | 2026-12-15 | Barcode scanning is on the "later" list, not in v1 | Online catalogs cover manga editions and figures poorly; it adds camera and HTTPS work. Revisit after v1 |
| 8 | 2026-12-15 | ASSUMPTION: collection data and photos never go into the public repo; an automatic backup copy goes to a folder the owner chooses. (Where data lives was updated by decision 11) | The repo is public; the collection is private |
| 9 | 2026-12-15 | ASSUMPTION: GitHub repo is named `collection-inventory` | Plain, descriptive name; easy to rename later |
| 10 | 2026-12-15 | The phone can add, edit and mark wishlist items as bought, not only look things up | If buys can only be entered at home, a forgotten entry causes the very duplicate the app exists to prevent. Costs two-way sync; see ADR 0001 |
| 11 | 2026-12-15 | Each device keeps a full offline copy, and changes sync through a private online account that only the owner can access, so it works anywhere even with the laptop off | Owner chose instant sync and off-site backup over keeping data only on their own devices. See [ADR 0003](adr/0003-sync-through-private-online-account.md) |
| 12 | 2026-12-15 | Every item type gets an optional free-text Edition field (e.g. Limited, Deluxe, Chase). When an item is added, the app looks for a similar name with the same volume and edition, then warns and shows the match, but never blocks saving | Collectors own regular and special versions on purpose. Without an edition, the shop check gives false "you own this" answers, and entering the same thing twice goes unnoticed |
| 13 | 2026-12-15 | ASSUMPTION: a wishlist item is the same kind of record as an owned one, with a status (Owned or Wishlist). "Mark as bought" switches the status, and shop search shows both, clearly labelled | One record means one place for photos and names, and nothing gets re-entered after buying |
| 14 | 2026-12-15 | ASSUMPTION: the app's screens are in English; item names can be in any language or script, and alternative names cover other spellings | The brief is written in English; collections often mix scripts (for example Japanese titles) |
| 15 | 2026-12-15 | Every item gets an optional Price: what was paid for owned items, and the most the owner would pay for wishlist items. Shop search shows the wishlist max price. No totals or statistics in v1 | Helps decide on the spot whether a shop price is a good deal; totals can come later |
| 16 | 2026-12-15 | ASSUMPTION: one currency for the whole app, picked once in Settings (default EUR) | Fewer than 1000 items bought mostly in one country; multi-currency is not worth the complexity |
| 17 | 2026-12-15 | One installable web app (React + TypeScript + Vite) on GitHub Pages; install from Edge on Windows, Home Screen on iPhone | No Mac, so no native iPhone app; one codebase; same toolset as the owner's other app. [ADR 0004](adr/0004-installable-web-app.md) |
| 18 | 2026-12-15 | Sync through the owner's own Dropbox App Folder | The only free option with long-lived browser sign-in and room for photos; plain files, so no lock-in. [ADR 0005](adr/0005-dropbox-app-folder-for-sync.md) |
| 19 | 2026-12-15 | Merge: per-device change files, latest edit per field wins (hybrid logical clocks), tombstones for deletes, photos stored by hash | Unrelated edits both survive; deterministic and testable. [ADR 0006](adr/0006-merge-rule-latest-edit-per-field-wins.md) |
| 20 | 2026-12-15 | Local data in IndexedDB via Dexie.js; our own fuzzy-search function | Mature library for storage; search is under 200 lines at this scale, so no dependency |
| 21 | 2026-12-15 | ASSUMPTION: manga Volume is optional (one-shots have none) | Not every manga has volumes |
| 22 | 2026-12-15 | ASSUMPTION: fuzzy (≥ 80 %) matching kicks in for words of 5+ letters; shorter text matches word starts | Matches the brief's "once the text gets longer" |
| 23 | 2026-12-15 | ASSUMPTION: delete asks to confirm and offers Undo for 10 s; laptop writes a weekly backup file to a chosen folder | Safe deletes; the online copy is never the only one |
| 24 | 2026-12-15 | Build order: local skeleton → publish and install → Dropbox sync spike → features. See spec section 6 | Thinnest slice first, and the riskiest part (sync on iPhone) tested early |
| 25 | 2026-12-15 | Default look is prototype A "Clean Shelf"; B and C become the Gothic and Pop Arcade themes | Owner's pick. Token values are in design.md section 4 |
| 26 | 2026-12-15 | Offline and install support through vite-plugin-pwa (Workbox): app files are cached on the device, and updates install themselves on the next online start | Mature, widely used; hand-writing a service worker is error-prone. Icons are generated from one SVG |
| 27 | 2026-12-15 | Fonts are self-hosted (Fontsource packages) instead of loaded from Google Fonts | They work offline, and no request leaves the app |
| 28 | 2026-12-15 | Browser tests with Playwright at laptop and phone size, against the real build | Offline behaviour exists only in the build; jsdom cannot test it |
| 29 | 2026-12-15 | GitHub Actions publishes to GitHub Pages only after types, unit tests, browser tests and the build pass | A broken version never reaches the owner's devices |
| 30 | 2026-12-15 | ASSUMPTION: delete still uses the browser's own "are you sure?" box until the in-app version arrives with Undo (F1) in slice 4 | Keeps slice 2 thin; the browser box works on Windows and iPhone |
| 31 | 2026-12-15 | Slice 3 split: 3a, the sync core (change log, merge, sync against a pretend Dropbox), built now; 3b, the Dropbox connection, built once the owner has an account | The owner is busy and can't test slice 2 or create the account yet. The core is the riskiest logic and needs no owner input. Building it before more features means every new feature records its changes from the start, so nothing has to be reworked |
| 32 | 2026-12-15 | ASSUMPTION: in slice 4, Series is a text field on figures and Funko Pops, with suggestions from names already used. A manga's name is its series title | Keeps slice 4 thin. Slice 5 (series page, missing volumes) decides whether Series becomes its own record |
| 33 | 2026-12-15 | ASSUMPTION: an item's type can't be changed in Edit; delete and re-add instead | Each type has different fields; changing type mid-edit would silently drop data |
| 34 | 2026-12-15 | Photos are shrunk on the device (longest side 1600 px, JPEG) and stored once per content hash (ADR 0006), as raw bytes | Phone photos are 3–5 MB; shrunk ones are about 0.3 MB, so 1000 items with covers fit easily. Raw bytes store reliably on every iPhone |
| 35 | 2026-12-15 | ASSUMPTION: prices show as "9,99 €" (comma, € after the number, ",00" dropped) | Matches the prototypes and the euro default (decision 16) |
| 36 | 2026-12-15 | Delete keeps the "are you sure?" box and adds a 10-second Undo (decision 23). Replaces decision 30 | Undo is the real safety net; restoring is a newer "not deleted" change, so it also syncs |
| 37 | 2026-12-15 | ASSUMPTION: Mark as bought makes the item Owned at once, keeps its price as the price paid, and offers a field to correct it | One tap in the shop (design flow 2); the price is optional |
| 38 | 2026-12-15 | The add form has "Save and add next volume" for manga: it keeps name, author and publisher and adds 1 to the volume | Entering a whole series quickly (design.md, Add / Edit screen) |
| 39 | 2026-12-15 | Slice 4 layout: laptop has type tabs on the left, grid in the middle, details or the form in a side panel; phone has scrolling tabs on top and the panel full screen. The phone's bottom bar comes with the Series and Settings screens | Those screens don't exist yet, so a bottom bar would hold dead buttons |
