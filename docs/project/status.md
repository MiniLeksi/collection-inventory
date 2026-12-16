# Status

Where the project stands, so a new session can pick up without rereading the chat.

## Workflow position

- [x] Step 1: brainstorm. Direction B "Pocket Check" chosen (ADR 0001)
- [x] Step 1.5: grilling. Decisions 10 to 16 settled (phone edits, private online sync, edition and duplicate warning, wishlist status, price). Waiting for the owner to confirm the plan summary
- [x] Step 2a: `docs/reference/spec.md` and `docs/reference/design.md` written and approved by the owner (2026-12-15); tech ADRs 0004 to 0006
- [x] Step 2b: three prototypes built; owner picked A "Clean Shelf" (decision 25)
- [x] Step 3: build, one slice at a time (spec section 6)
  - [x] Slice 1, walking skeleton: add, list and delete a manga on this device, with empty, loading and error states. 26 tests green, build OK, checked in the browser at laptop and phone size. Bug B-001 found and fixed
  - [x] Slice 2 (built): installable and offline (manifest, icons, service worker, self-hosted fonts, persistent-storage request); published to https://minileksi.github.io/collection-inventory/ by GitHub Actions. 30 unit tests and 8 browser tests (laptop and phone size) green, locally, in GitHub Actions, and against the live site (`npm run test:live`)
  - [ ] Slice 2 (owner test): install on Windows (Edge) and iPhone (Safari) and check offline, following [how-to/install.md](../how-to/install.md). **Waiting for the owner's report**
  - [x] Slice 3a (built): sync core. Every add, edit and delete is recorded as changes; two devices merge through a pretend Dropbox (later edit per field wins, deletes spread, nothing lost if the upload fails). Devices that already hold items are upgraded without losing them. 62 unit tests and 8 browser tests green
  - [x] Slice 3b: the real Dropbox connection (decisions 57–62). Sign-in on Dropbox's own page with PKCE (redirect on a computer, pasted code on an iPhone Home Screen app), the App Folder as the RemoteStore, photos copied by hash. Connected to the owner's real Dropbox on 2026-12-15 from a separate empty test copy on this computer (the owner signed in): sign-in, first sync, uploading a change file, and uploading a photo and reading it back byte for byte all worked; the test item was then deleted (synced as a delete marker) and the test copy disconnected. Left in the owner's Dropbox: that test device's two tiny change files and a 767-byte test photo
  - [x] Slice 4: all five types with their own fields, alternative names, edit (saves only changed fields), delete with 10 s Undo, wishlist with "Mark as bought" and price, forgiving search, duplicate warning while typing, photos (shrunk on the device, first is the cover), "Save and add next volume". New layout: tabs, cover grid, side panel (full screen on the phone). Decisions 32 to 39. 121 unit tests and 12 browser tests green; checked in the browser at laptop and phone size
  - [x] Slice 5: filters per tab (F4), series list and series page with manga in volume order, figures and Funko Pops (F7), missing volumes shown as ranges on the series page, the series list and a manga's details (F15). Series is a shared name (ADR 0007, decisions 40–43). Phone bottom bar: Collection · Add · Series. 140 unit tests and 16 browser tests green; checked in the browser at laptop and phone size
  - [x] Slice 6a: backup (F17). Settings screen with "Your data": Export makes one ZIP file (readable data.json plus the photos as pictures; share sheet on the phone, download on the laptop); Import merges it by the sync rule and never wipes; weekly backup into a folder the owner picks on the laptop, keeping the newest 4, with a "Back up now" reminder when Edge wants permission again (decisions 44–49). 154 unit tests and 17 browser tests green (export, then import into a fresh browser profile with a photo); checked in the browser at laptop, phone and 320 px width
  - [x] Slice 6b: automatic sync (F16): on open, 5 s after a change, every minute, on reconnect; status line (Synced, Syncing, Offline, Sync problem with Retry) and a Settings section. 200 unit tests and 22 browser tests green, including two browser profiles syncing through a pretend Dropbox at laptop and phone size
  - [x] Slice 7: looks (F8 to F12), in Settings → Looks, per device (decision 50). Six themes (Clean Shelf, Gothic, Pop Arcade, Sakura, Vinyl, Midnight), each checked by a test at 4.5:1 contrast, also over a background picture; eight fonts; zoom 50–200 % with Ctrl + / − / 0 and sidebar buttons; background picture under a 90 % veil; Effects switch (hover glow and grow, confetti on Mark as bought, a silly sound about 1 action in 8). Decisions 50–56. 177 unit tests and 20 browser tests green; checked in the browser at laptop and phone size, at 50–200 % zoom, and over a busy picture
- [x] Round-4 prototypes **approved by the owner** (2026-12-16, decision 100): the laptop gothic room and the look-only iPhone. From now on corrections go into the app (decision 101). Next: plan how the app takes on the approved design, slice by slice, and agree it with the owner
- [x] Step 4: whole-app test (2026-12-15): every spec check F1–F17 has a test; 202 unit and 25 browser tests green locally and on the live site; 1,000-item speed test (about 40 ms, F6) and phone touch-target test added; bugs B-003 (small zoom buttons) and B-004 (every photo read at once) fixed with regression tests; README updated; the list of what is missing is [whats-missing.md](whats-missing.md)

## Next action

2026-12-17: the app icon and two README banners are approved (decisions 104 and 107) and kept in [reference/brand/](../reference/brand/README.md); the owner picks the name, Nevermore or Reliquary. Templates will be shared between desktop and phone (decision 105). The docs are sorted the Diátaxis way (decision 106, map in [../README.md](../README.md)).

Owner testing started 2026-12-15 and found B-005 (installed app stuck on an old version) and B-006 (iPhone Connect did nothing), both fixed and published. Each device must get the new version once by closing Shelf fully (install.md). Brave was checked with Playwright on this PC in a separate test profile: adding an item, the backup note, and Connect reaching Dropbox's sign-in page all work.
Then, with the owner's permission, Playwright attached to the owner's real Brave (remote debugging, turned on by the owner): both Shelf tabs were moved off the stuck old version onto the latest (one SKIP_WAITING message plus two reloads; from now on it updates itself), and Connect Dropbox connected at once (Dropbox remembered the earlier approval). The PC shows Synced. The iPhone Home Screen app connected after many tries (B-006, B-007 fixed on the way; the Safari copy is connected separately). **Sync checked for real, iPhone to PC:** the owner's first item (Jujutsu Kaisen vol. 1) arrived in Brave. PC to iPhone confirmed by the owner too (an edit in Brave appeared on the iPhone): **sync works both ways on the owner's real devices.** After the volume 0 change (decision 66), one reload moved both Brave tabs to the new version, so self-updating (B-005) works on the owner's PC.

The app is built and checked. Waiting for the owner to try it on their devices (the table in [whats-missing.md](whats-missing.md)): install and offline, Dropbox on the laptop and iPhone (iPhone code sign-in, items and photos arriving, any device-limit message), the Google Drive backup. Then fix what they report, each bug with a regression test. Prices stay in euros only (decision 64).

For the owner to try: Settings → Looks on both devices; the sounds can only be judged by ear (Effects on, then add a few items).

Known gaps from slice 7: at 150 % zoom and above on a laptop, the layout stays the laptop one (the browser decides layout by the real window width), so the sidebar scrolls to reach its zoom buttons; Ctrl − always works.

For the owner to try (cannot be automated here): on the laptop in Edge, Settings → Weekly backup → Choose a folder, and check a file appears there; on the iPhone, Settings → Export backup → Save to Files.

Known gaps from slice 5: renaming a series means editing each item (ADR 0007).

Known gaps: photos removed from an item, or picked and then cancelled, stay stored on the device (small; clean-up comes with sync, which must not delete a photo another device still uses). 
