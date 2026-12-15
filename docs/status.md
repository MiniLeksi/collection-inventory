# Status

Where the project stands, so a new session can pick up without rereading the chat.

## Workflow position

- [x] Step 1: brainstorm. Direction B "Pocket Check" chosen (ADR 0001)
- [x] Step 1.5: grilling. Decisions 10 to 16 settled (phone edits, private online sync, edition and duplicate warning, wishlist status, price). Waiting for the owner to confirm the plan summary
- [x] Step 2a: `docs/spec.md` and `docs/design.md` written and approved by the owner (2026-12-15); tech ADRs 0004 to 0006
- [x] Step 2b: three prototypes built; owner picked A "Clean Shelf" (decision 25)
- [ ] Step 3: build, one slice at a time (spec section 6)
  - [x] Slice 1, walking skeleton: add, list and delete a manga on this device, with empty, loading and error states. 26 tests green, build OK, checked in the browser at laptop and phone size. Bug B-001 found and fixed
  - [x] Slice 2 (built): installable and offline (manifest, icons, service worker, self-hosted fonts, persistent-storage request); published to https://minileksi.github.io/collection-inventory/ by GitHub Actions. 30 unit tests and 8 browser tests (laptop and phone size) green, locally, in GitHub Actions, and against the live site (`npm run test:live`)
  - [ ] Slice 2 (owner test): install on Windows (Edge) and iPhone (Safari) and check offline, following [how-to/install.md](how-to/install.md). **Waiting for the owner's report**
  - [x] Slice 3a (built): sync core. Every add, edit and delete is recorded as changes; two devices merge through a pretend Dropbox (later edit per field wins, deletes spread, nothing lost if the upload fails). Devices that already hold items are upgraded without losing them. 62 unit tests and 8 browser tests green
  - [ ] Slice 3b: the real Dropbox connection, plugged into the same core. **Owner needs a free Dropbox account**
  - [x] Slice 4: all five types with their own fields, alternative names, edit (saves only changed fields), delete with 10 s Undo, wishlist with "Mark as bought" and price, forgiving search, duplicate warning while typing, photos (shrunk on the device, first is the cover), "Save and add next volume". New layout: tabs, cover grid, side panel (full screen on the phone). Decisions 32 to 39. 121 unit tests and 12 browser tests green; checked in the browser at laptop and phone size
  - [ ] Slice 5: filters, series page (superselection), missing volumes (F4, F7, F15). Decides whether Series becomes its own record (decision 32)
- [ ] Step 4: whole-app test, README with how to run, list of what is missing

## Next action

Wait for the owner's install report (Windows and iPhone, offline). Fix anything found, with regression tests. Then slice 3b: connect the sync core to the real Dropbox, including copying photos by hash (the owner will need a free Dropbox account). Slice 5 can be built before that.

Known gaps: photos removed from an item, or picked and then cancelled, stay stored on the device (small; clean-up comes with sync, which must not delete a photo another device still uses). The phone has no bottom bar yet (decision 39).
