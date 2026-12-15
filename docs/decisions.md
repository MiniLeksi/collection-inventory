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
| 8 | 2026-12-15 | ASSUMPTION: collection data and photos live on the owner's devices with an automatic backup copy to a folder they choose; they never go into the public repo | The repo is public; the collection is private |
| 9 | 2026-12-15 | ASSUMPTION: GitHub repo is named `collection-inventory` | Plain, descriptive name; easy to rename later |
| 10 | 2026-12-15 | The phone can add, edit and mark wishlist items as bought, not only look things up | If buys can only be entered at home, a forgotten entry causes the very duplicate the app exists to prevent. Costs two-way sync; see ADR 0001 |
