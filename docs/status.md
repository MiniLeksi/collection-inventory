# Status

Where the project stands, so a new session can pick up without rereading the chat.

## Workflow position

- [x] Step 1: brainstorm. Direction B "Pocket Check" chosen (ADR 0001)
- [x] Step 1.5: grilling. Decisions 10 to 16 settled (phone edits, private online sync, edition and duplicate warning, wishlist status, price). Waiting for the owner to confirm the plan summary
- [x] Step 2a: `docs/spec.md` and `docs/design.md` written and approved by the owner (2026-12-15); tech ADRs 0004 to 0006
- [x] Step 2b: three prototypes built; owner picked A "Clean Shelf" (decision 25)
- [ ] Step 3: build, one slice at a time (spec section 6)
  - [x] Slice 1, walking skeleton: add, list and delete a manga on this device, with empty, loading and error states. 26 tests green, build OK, checked in the browser at laptop and phone size. Bug B-001 found and fixed
  - [ ] Slice 2: publish to GitHub Pages, install on Windows (Edge) and iPhone (Home Screen), work offline. **Owner test needed**
  - [ ] Slice 3: Dropbox sync spike. **Owner needs a free Dropbox account**
  - Not yet in slice 1, but in the spec: Undo for 10 s after a delete (F1), an in-app confirm instead of the browser's own dialog, other item types, photos
- [ ] Step 3: build one feature at a time
- [ ] Step 4: whole-app test, README with how to run, list of what is missing

## Next action

Slice 2: make the app installable and offline (web app manifest, icons, service worker, self-hosted fonts), publish it to GitHub Pages from the public repo, then ask the owner to install it on the Windows PC and the iPhone and check it opens with no internet.
