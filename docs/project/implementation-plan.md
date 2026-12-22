# Implementation plan for the agents

The detailed, step-by-step plan for building the approved design into Nevermore: tools, code, tests, publishing. Written 2026-12-17 for MiniLeksi's Claude agents (request 98, decision 113). [The plan](plan-round-4-into-app.md) is the short version for people; this page is the working one.

Before any run: read [the handoff](handoff.md) and [the engineering principles](../reference/engineering-principles.md). This page assumes both.

## 0. How to use this page

- The work is cut into **runs**. One run is one Claude Code session with a fresh context that does one package below, from reading to a green GitHub run. Packages are small on purpose: a run that tries two packages loses the thread.
- Each package names its **model**: Opus for work that needs deep reasoning, Sonnet for work whose behaviour is already fully pinned down by tests or a clear spec. Section 2 says why.
- Each package lists its **steps**, the **edge cases** that must become tests, and when it is **done**. Do them in order; the order matters (section 3).
- At the end of every run: tick the package in the table of section 9, update [status](status.md), commit, push, and check the GitHub run. Only green states are committed. If a run cannot finish, it writes what is left under "In progress" in [the handoff](handoff.md) and commits the docs only.

## 1. Setting up a machine

| Step | Command or action | Notes |
|---|---|---|
| Node | Node 22.12 or newer (CI uses 24) | `node -v` |
| The app's tools | `npm ci` | after every pull that changes `package-lock.json` |
| The test browser | `npx playwright install chromium` | Playwright's own Chromium, about 200 MB, once per Playwright version. Without it every browser test fails with "Executable doesn't exist" |
| Python 3 with Pillow | `pip install pillow` | only for the prototype tools and the banner script. On Windows the command is `py` instead of `python3` |
| GitHub CLI (optional) | `gh auth login` | to watch the runs: `gh run list --limit 1`, `gh run watch` |
| Check it works | `npm run check:all` | types, lint, 258+ unit tests and the browser tests must pass before any change |
| Prototype tests (when porting) | in `prototypes/round-4/`: `node unit.mjs 1500` and the others | the behaviour being carried over |

Claude Code: start Opus runs with `claude --model opus` (or `/model opus`), Sonnet runs with `/model sonnet`. Opus packages begin in plan mode: think, write the design into the package's notes, then build.

## 2. Which model does what

| Opus (reasoning) | Sonnet (clear, pinned-down work) |
|---|---|
| Data model and database versions | React screens from a written spec and existing tests |
| Sync: new kinds of saved things, merging, conflicts | Porting a function whose tests are already written and red |
| The room rules: placing, gravity, piles, no overlap, sizes, carpentry | Styling, tokens, icons on buttons |
| Random promise tests and their invariants | Playwright tests from a written list of steps |
| Speed work: profiling, rendering only what moves | Docs, glossary, keyboard shortcuts, plain-word messages |
| Network code: time limits, retries, stale answers, rate limits | Test fixtures and sample data |
| Debugging a failing or flaky test whose cause is unclear | Small, local changes with an obvious test |
| Review of a Sonnet package that touches data, sync or the room rules | |

Rules of thumb:

- If getting it wrong could lose or corrupt the owner's data, or the rule has many interacting states, it is **Opus**.
- If the tests already say exactly what must happen and only the code is missing, it is **Sonnet**.
- After a Sonnet package that touches data, sync or the rooms, a short **Opus review run** reads the diff against the principles' checklist (section 10 there) and fixes what it finds.
- Haiku is not used for code here: the rules are too easy to break quietly.

## 3. Order and dependencies

```text
P0 guard rails
 ├─ P1 Find a picture (1a Opus, 1b Sonnet)
 ├─ P2 Phone (2a Sonnet, 2b Sonnet)  ──► milestone M1: the phone in a real shop
 │    └─ P3 Templates + sharing (3a Opus, 3b Sonnet)
 └─ P4 Room foundation (4a Opus data, 4b Opus rules, 4c Opus promise tests)
      └─ P5 Library, looking only (5a Sonnet view, 5b Opus speed)
           └─ P6 Moving (Opus) ─► P7 Bookcases (7a Opus, 7b Sonnet) ─► P8 Book look (Sonnet) ─► P9 Box (Sonnet + Opus review)
                └─ milestone M2: the Library replaces the old laptop screen
                     ├─ P10 Crypt (10a Opus, 10b Sonnet)
                     ├─ P11 Choir (11a Opus, 11b Sonnet)
                     └─ P12 Summoning (Sonnet + Opus review)
                          └─ P13 Decorations (13a Opus, 13b Sonnet) ─► P14 Whole check (Opus) ─► milestone M3
```

P1, P2 and P4 can start in any order after P0; the phone (M1) is first in value, because it is used in shops.

## 4. The approach (applies to every package)

### Where code goes

| Folder | Holds | May import |
|---|---|---|
| `src/domain/` | item rules (exists) | nothing outside `domain/` |
| `src/room/` | **new**: the room rules, pure: geometry, object kinds, placing, gravity, carpentry, history | `domain/` only |
| `src/covers/` | **new**: `CoverSource` interface, one file per source, the rate limiter, a fake | `domain/` |
| `src/data/` | database, repositories, backup (exists) | `domain/`, `room/` |
| `src/sync/` | sync (exists) | `domain/`, `data/` |
| `src/phone/` | **new**: the phone's pages | everything above, not `room/ui` |
| `src/room/ui/` | **new**: the room's React pieces | everything above |
| `src/looks/` | looks and templates (exists, grows) | `domain/` |

### Carrying over the prototype

The prototype describes the behaviour; it is not code to paste ([principles](../reference/engineering-principles.md), section 9). For each part:

1. Read the prototype file and its tests (table in [the prototypes README](../../prototypes/README.md)).
2. Write the cases as named Vitest tests in TypeScript, with the spec check ID in the name. Run them: red.
3. Write the rule in small TypeScript functions with glossary names (`pl` becomes `phoneSettings`, `hs` becomes `searchHits`).
4. Green. Then the random promise tests (P4c) for anything in `room/`.

### Techniques the rooms need

- **The state is one value.** The room is an immutable object; every action is a pure function `(room, action) → room`, applied through a reducer. That makes undo a stack of earlier values (with shared, unchanged parts), and makes every rule testable without a browser.
- **Undo history survives a reload** (as in the prototype): the last 100 states (or the actions that make them) are saved with the room.
- **Invalid is shown, not rewritten.** After a sync merge, two valid layouts can make an invalid one (two books on one spot). The app does not "fix" it by writing new changes, which two devices would do at once and then fight over. Instead, the view puts anything that breaks a rule into the unpacking box, and nothing is written until the owner moves something. Same result on every device, no ping-pong.
- **Drawing:** HTML elements placed with CSS `transform` (as in the prototype), not a canvas, so every object stays reachable by keyboard and screen reader. While dragging, only the dragged element changes (`translate3d`, `will-change` during the drag, updates once per frame with `requestAnimationFrame`). Bookcases outside the window are not drawn (`IntersectionObserver`). The prototype's speed lesson: the whole wall must never be worked out again on each mouse move.
- **Dragging:** pointer events with `setPointerCapture`; every drag has a keyboard twin (select, arrows, Enter); touch works the same way.
- **Linking to the items:** a room object that shows an item stores only the item's id. An item with no place appears in the unpacking box. A deleted item leaves the room (gravity settles what stood on it), and undoing the delete puts it back where it was.

### Techniques for saving and sync

- **Database versions:** add `this.version(4)` in `src/data/db.ts` with the new tables and an upgrade; never edit versions 1 to 3. Test the upgrade from version 3 with data in it.
- **The change log is per item today** (`itemId` in `src/sync/change.ts`). The rooms and templates need changes too. P4a decides how (for example a general `entity` and `entityId`, with old changes read as items) and proves old change files from Dropbox still read.
- **Backup:** the ZIP gets the rooms and templates; a backup from before must still import (keep test fixtures of old backups, made from sample data only).
- **Never revert a database version bump.** An old version of the app cannot open a database that a newer one has upgraded. Fix forward instead.

### Techniques for testing (all packages)

| Technique | Where | Tool |
|---|---|---|
| Examples from the spec and the prototype | every package | Vitest |
| Random promise tests (property tests) with shrinking, the seed printed on failure | `room/`, `sync/`, backup | `fast-check` (added in P0) |
| A simple reference model checked against the real code after each random action | the room rules (P4c) | `fast-check` model-based commands |
| Same result both ways (metamorphic): save then open equals before; undo then redo equals before; moving a whole bookcase keeps its books' places relative to it | `room/`, `data/` | Vitest |
| Break a rule on purpose and see the tests catch it (mutation testing) | `room/`, after P4c and P14 | `StrykerJS`, run by hand, score written in status |
| Random broken input never crashes and falls back | saved rooms, templates, backups, picture-service answers | `fast-check` |
| Contract tests: every version behind an interface passes the same tests | `RemoteStore`, `CoverSource` | Vitest, one shared test list |
| Recorded answers, no live network in tests | picture sources | saved JSON fixtures; one optional live check by hand |
| Screens as a person uses them | every screen | Testing Library, by role and label |
| The real browser, laptop and phone size | every slice | Playwright (`page.mouse` with steps for drags, the keyboard, touch emulation) |
| Pictures of the screen compared | each room, the phone | Playwright `toHaveScreenshot`, made on Linux in CI (fonts differ on Windows; do not make them locally on Windows) |
| Accessibility | every screen | `@axe-core/playwright` (added in P0) |
| Speed | rooms with 200, 1,000 and 2,000 items | Playwright measuring frame times while dragging; budget in section 7 |
| Two devices | sync of rooms and templates | two browser contexts with the fake Dropbox (as `e2e/slice3b-sync.spec.ts`) |

## 5. The packages

Each package: goal, steps, edge cases that must be tests, done when. The checks go into [the spec](../reference/spec.md) first (`R` for room, `C` for covers, `P` for phone, as they come).

### P0. Guard rails (Sonnet, one run)

Goal: the tools enforce the principles, so no run can slip.

1. Add ESLint with `typescript-eslint` and `eslint-plugin-react-hooks`. Rules as warnings first: `max-lines-per-function` 40, `max-lines` 300, `max-depth` 3, `max-params` 3, `complexity` 10, `no-explicit-any` as an error. Add `npm run lint`, and add it to `npm run check`.
2. Fix what is cheap; list the rest (for example `App.tsx`) in [what's missing](whats-missing.md) instead of hiding it with disable comments.
3. Add `fast-check`, `@vitest/coverage-v8` (`npm run coverage`; thresholds 90% for `src/room/` once it exists) and `@axe-core/playwright`.
4. CI (`.github/workflows/deploy.yml`): run lint; upload the coverage summary.
5. A secret scan step in CI that fails on `api_key=`, `secret=`, `token=`, `password=` patterns in new lines (the Dropbox app key is allowed by name).

Done when: `npm run check` runs lint, CI is green, and the principles page names the commands.

**What was actually done (2026-12-17, decision 114):** the linter is oxlint, not ESLint, because typescript-eslint does not work with TypeScript 7; the rules are the ones listed above, in `.oxlintrc.json`. The secret scan is `npm run scan:secrets` (rules in `scripts/secretScan.mjs`, 39 tests). The checks are named `G1` to `G6` in the spec. Warnings that existed before are listed in [what's missing](whats-missing.md). Later packages: run `npm run lint` before a commit and add no warning; use the `fast-check` and axe examples named in the principles (section 6) and `await fc.assert(...)`.

### P1. Find a picture

**1a (Opus): the sources.** `src/covers/`:

1. `CoverSource` interface: `search(query, kind, signal) → Promise<CoverCandidate[]>`, where a candidate has a picture address, a size and a credit line.
2. `openLibrary.ts` (books and English manga volumes, by ISBN or title), `aniList.ts` (manga series covers), `musicBrainz.ts` (CDs through the Cover Art Archive, disc photos where they exist), `fakeCoverSource.ts` for tests.
3. A shared rate limiter (MusicBrainz: at most one call a second; queue, never parallel bursts), a 10 second time limit through `AbortController`, retries with growing waits on 429 and 503, and a cancelled search when the owner types again (a late answer to an old query must never replace a newer one).
4. Downloading the chosen picture: fetch as a blob, shrink and store it with the existing `src/data/photos.ts` (so it syncs and works offline), with the credit kept on the item.
5. Answers are checked for shape; anything odd is skipped, never shown as HTML.

Edge cases: no internet; a service down or slow; 429 with `Retry-After`; an empty answer; a title in Japanese letters; a 200-letter title; an answer in the wrong shape; a picture that fails to load; the same picture picked twice; a picture over 10 MB; a search cancelled half-way; two searches racing.

**1a design notes (2026-12-17, decision 115).** Checked live from the app's own address first, with generic titles:

- Every service answers browsers (`Access-Control-Allow-Origin`), also on the redirects: Open Library covers go `covers.openlibrary.org` → `archive.org` → a numbered `*.archive.org` host; Cover Art Archive pictures go `coverartarchive.org` → `archive.org` → `*.archive.org`.
- MusicBrainz answered 503 "busy" with `Retry-After: 1` twice before a 200, so retrying is needed for real, not just in theory. AniList currently allows 30 questions a minute (its header says so), so it gets one every 2 seconds.
- The Cover Art Archive lists its pictures as `http://`; a secure page may not load those, so they are switched to `https://`.

Shape (`src/covers/`, each file one job): `coverTypes.ts` (query, candidate, `CoverSource`, the error kinds and their plain messages), `shape.ts` (reading untrusted JSON), `pictureAddress.ts` (only https, only the services' hosts), `rateLimiter.ts` (one question at a time per host, a minimum gap), `http.ts` (10 s limit, retries, offline, error kinds), one file per service with its address builder and answer reader kept pure, `findCovers.ts` (all sources for a type, partial results, the newest search wins), `downloadCover.ts`, `fakeCoverSource.ts`. Saving is handed in (`savePicture`), so `covers/` imports only `domain/`: that keeps both the plan's folder table and the principles' layers true. The credit is a new optional item field, `photoCredits` (photo hash → credit line): it syncs like any field and needs no database version, because the merge, backups and older app versions keep fields they do not know.

**1b (Sonnet): the screen.** "Find a picture" on the item form for books, manga and CDs; a grid of matches with the credit; tap to use; the loading, empty and error states in plain words. Playwright test with the fake source.

Done when: spec checks C1 to C4 pass; a real search works by hand on the live site (written in status with the date).

### P2. The phone (Sonnet, two runs)

Port `prototypes/round-4/phone.js` and the phone part of `logic.js`, with `unit-phone.mjs` as the test list.

- **2a:** the phone layout under 700 px; the four pages (Books, CDs, Figures, Search); Show (All, Have, Missing), Group, Sort; the item page (no buttons that change anything, decision 110); the search with categories (Manga, Figures and Funko Pops on at first), the "not in your categories, but there is…" hint.
- **2b:** search per page; Filter (CDs by artist or album, manga by series), typing or tapping; the counts ("34 · you have 34").

Edge cases: an empty collection; one item; 1,000 items (speed under 150 ms, as F6); a series with missing volumes; an artist with one CD; every category off; a search with no match anywhere; very long names; text size at 160%.

Done when: checks P1 to P10 pass at 390 px wide; an Opus review run reads the diff; the owner tries it in a shop (milestone M1).

### P3. Phone templates and sharing

- **3a (Opus):** templates as saved, synced things (decision 105): the data, the change log entry, the merge, the per-device choice that never syncs, background pictures sent only when picked, six own templates at most even after a merge of two devices.
- **3b (Sonnet):** the screens, ported from `phlook.js` (eight templates, make your own, colours with the contrast warning and Fix, fonts, background picture with darkening, text size). The colour maths (`phDerive`, contrast) moves into `src/looks/` with its tests.

Edge cases: the same template edited on two devices; a template deleted on one device while in use on the other; seven own templates after a merge; a picture too big for the phone's storage; a template whose fonts are unknown; the old `shelf-looks` settings (they must keep working).

### P4. The room foundation (Opus, three runs)

- **4a: data.** Database version 5 (4 went to templates, decision 117): tables for room objects (bookcases, shelves, dividers, decorations, stickers) and placements (which item stands where); the change log for them (section 4); the backup format; upgrade tests from version 4; old Dropbox change files still read.
- **4b: the rules.** Port `logic.js`, `cases.js` and the rules in `rooms.js` into `src/room/`: geometry (boxes, outlines), object kinds (book, figure, Pop, candle, cobweb… each with its size limits and what it may rest on), placing, gravity, piles across several books, leaning and tilt, sizes that keep proportions, the ceiling, carpentry (wider, higher, rows in and out, dividers through one row or several, thickness and length), Compact. Every case from `unit.mjs`, `unit-cases.mjs` and `unit-rooms.mjs` becomes a test first.
- **4c: the promises.** fast-check commands over all actions; after each: nothing floats, nothing overlaps, nothing is lost or doubled, nothing sticks through the ceiling or out of furniture, undo all the way equals the start, save and reopen equals now. A reference model where it helps. Then a StrykerJS run on `src/room/`, its score in status.

Edge cases: everything in the principles' list, plus: a bookcase made smaller than its books; a shelf removed under books; a divider moved through a book; two items dropped on one spot; the largest and smallest sizes; 2,000 books; a room saved by an older version.

### P5. The Library, looking only

- **5a (Sonnet):** the room view from real items: bookcases, spines drawn from the template (name, volume, colours; Arabic or Roman numerals per series), covers where a book faces out, the door. Keyboard focus moves through the books.
- **5b (Opus):** speed: only visible bookcases drawn, pictures loaded as they come into view, measured at 200, 1,000 and 2,000 books against section 7. Done 2026-12-20 (decision 134): every book stays a button for Tab and screen readers; only its drawing waits until it is near.

### P6. Moving things (Opus)

Drag with the mouse and by touch, Move left and right in small steps, the keyboard (Delete asks first for a book, Ctrl Z, Ctrl Y, arrows), the outline that shows where it lands, gravity on release, autosave after each change, undo and redo across a reload. Playwright drags with `page.mouse` in steps; the keyboard twin of every drag.

Done in two stages (decisions 135 to 137, spec M1 to M8). **Stage 1 (2026-12-20):** everything but the gestures: the state layer (`src/room/session.ts`, `editing.ts`, `undoSteps.ts`, `arranged.ts`, `moving.ts`; the store in `src/data/roomRepo.ts`), saving each change in one transaction on what is stored, undo steps kept per device across a reload that never take back another device's change, the first arrangement saved with the first change, the arrow keys, Delete with its question, Ctrl Z and Ctrl Y. Design: the handoff, "How P6 is built". **Stage 2:** dragging with the mouse and touch (pointer events, `setPointerCapture`, a dragged book always drawn), the outline where it lands, gravity on release through `session.act`, the Move left and Move right buttons, the room's own yes/no question, and the dragging budgets of section 7 with `e2e/helpers/stopwatch.ts`.

### P7. Bookcases

- **7a (Opus):** the carpentry actions on screen (the rules exist from 4b): resize, rows, dividers, thickness, length, move left and right, trade places; books in the way go to the box with a message.
- **7b (Sonnet):** the panels and buttons, with their pictures (as `buttons.js`).

### P8. How a book looks (Sonnet)

Thickness and height, colours of the book and its text, Roman numerals for a whole series with one tick. The rules exist from 4b; this is screens and tests.

### P9. The unpacking box (Sonnet, then an Opus review)

New items arrive in it; preview on click with a close button; reorder; delete with the Delete key; drag out into a room; decorations never go into it. Tests from `unit-cases.mjs`.

### P10. The Crypt

- **10a (Opus):** figures and Pops on plinths and in the coffin, poses, room for 150, carrying things between rooms, the outline used for "sticking out".
- **10b (Sonnet):** furniture drawings (wood, glass, stone, coffin, plinth), the door.

### P11. The Choir

- **11a (Opus):** the wheel (turning by scroll, drag and keys; the one under the mouse grows; 50 CDs all reachable), taking a case apart into back, disc, booklet and lid, and back.
- **11b (Sonnet):** the list to reorder by drag and drop (the quick way, request 76), own case and disc photos, "I don't have it".

### P12. The Summoning (Sonnet, then an Opus review)

The search room: empty every time it opens; spawns exactly what was found, books in volume order; the search kept when entering from another room, with Clear. Tests from `unit-save.mjs` (the 46 searches).

### P13. Decorations

- **13a (Opus):** cobwebs that hold on to wood, the window sill or the ceiling and follow it; stickers shaped by their picture's transparency; posters behind figures without the figures' hit boxes; nothing floats.
- **13b (Sonnet):** candles, the haunting (bat, smoke, the face at the window) with off switches, the sounds, `prefers-reduced-motion` respected, your own pictures as posters and stickers.

### P14. The whole check (Opus)

Every check has a test; speed at the sizes of section 7; accessibility with axe on every screen; screenshots approved; a StrykerJS run on `src/room/`; an adversarial pass ("try to break it") written up; the owner's test script for Windows and the iPhone in [what's missing](whats-missing.md). Milestone M3.

## 6. Publishing

- Every push to `main` runs `.github/workflows/deploy.yml`: types, unit tests, browser tests, the build; only then GitHub Pages publishes https://minileksi.github.io/collection-inventory/.
- After each publish: `npm run test:live` against the live site, and a look by hand at laptop and phone size.
- The installed apps update themselves within seconds (`src/data/appUpdate.ts`, B-005).
- **New screens arrive behind a switch** until they are complete: Settings → "Try the new rooms" (per device). The old screen stays the default until the new one replaces it at a milestone, so the owner always has a working app. Browser tests run both ways while both exist.
- **Going back:** `git revert` and push publishes the earlier version, except for database version bumps, which are fixed forward (section 4).
- The "desktop app" and the "iPhone app" are this same web app, installed (ADR 0004). There is no separate build.

## 7. Budgets (measured, in tests)

| What | Budget |
|---|---|
| Search answer with 1,000 items | under 150 ms (F6, exists) |
| Dragging a book, 200 books | about 60 frames a second; no frame over 50 ms |
| Dragging, 2,000 books | at least 45 frames a second (the prototype's number) |
| Jumping to the whole wall, 2,000 books | under 0.7 s |
| Opening the app, phone, 1,000 items | under 2 s to a usable list |
| The offline copy (precache) | under 2 MB, not counting fonts |
| Touch targets on the phone | at least 44 px (exists) |

## 8. Risks

| Risk | What protects against it |
|---|---|
| A merge makes an invalid room | invalid things are shown in the box, never rewritten (section 4) |
| An upgrade loses data | upgrade tests from every old version; never revert a version bump |
| Slow rooms with many pictures | 5b and the budgets; pictures load as they come into view |
| The iPhone runs out of storage | pictures shrunk on the way in (exists); background pictures only when picked |
| A picture service changes or closes | the `CoverSource` interface; each source can be removed alone; own photos always work |
| Tests pass but the rule is wrong | random promise tests, mutation testing, see every test fail first |
| Long files grow back | lint limits in `npm run check` |
| A secret slips into the public repo | key-free services only; the scan in CI and before each push |

## 9. Progress

| Package | Model | State | Run date and evidence |
|---|---|---|---|
| B0 Name and icon | Opus | done | 2026-12-17: 219 unit tests, build, icon measured (decision 108) |
| P0 Guard rails | Sonnet | done | 2026-12-17, commit e5bdab3: `npm run check:all` here (types, lint, 258 unit tests, 31 browser tests incl. axe) and the GitHub run (scan, check, coverage, browser tests, build, publish) green; `npm run test:live`: 29 passed, 5 skipped on purpose. The scan was proven on a fake key and with five deliberate breaks, the `any` and coverage rules each by making them fail. Coverage 86 % of lines |
| P1a Picture sources | Opus | done | 2026-12-17, commit 3215fb7: `npm run check:all` here (437 unit tests, 31 browser tests) and the GitHub run (run 50104634328) green and published; `npm run test:live`: 29 passed, 5 skipped on purpose; coverage 89 % of lines. 163 new tests in `src/covers/`, 8 for credits on items, 3 for sync and 1 for backup, each seen failing first; 22 deliberate breaks of the rules all caught. Live by hand from this PC with the real code: books (Dune, 12 matches, 1.3 s), manga in English and in Japanese (10 and 18 matches, under 0.5 s), each first picture downloaded. The CD search could not be checked from this PC (the music service refused the test tool, not a browser); the earlier check from the app's address answered, so P1b checks it in the browser |
| P1b Picture screen | Sonnet | done | 2026-12-17, commit 276a84b: `npm run check:all` here (473 unit tests, 39 browser tests incl. 4 new at laptop and phone size with an axe check on the open grid) and the GitHub run 50109444129 green and published. The cancel-on-close gap was found and fixed with a red test first; two deliberate breaks (credit dropped, error message hidden) were caught. **By hand on the live site, real services, a fresh browser:** Dune 12 matches in 1.4 s; Berserk 10 in 0.8 s (Open Library and AniList); ベルセルク 18 in 0.8 s; Abbey Road 2 in 8.5 s after the music service answered busy once and was retried; a nonsense album gives the plain "No pictures found" line; in each case the first match was kept as a photo and the real previews loaded |
| P2a Phone pages | Sonnet | done | 2026-12-17, commit 93ed1fa: `npm run check:all` here (652 unit tests, 58 browser tests) and the GitHub run 50127654936 green and published; `npm run test:live`: 56 passed, 18 skipped on purpose. 90 unit tests for the phone's rules (list, Search, choices, details; one promise test on every page, Show, Group and Sort, one on never saying "Not in your list" when it is somewhere), 14 browser tests at phone size (P1 to P5, P9, 160 % text, 44 px, axe, 1,000 things under 150 ms, switching with the window width); 15 deliberate breaks all caught |
| P2b Phone search and Filter | Sonnet | done | 2026-12-18, commit 9e3dc36: `npm run check:all` here (682 unit tests, 86 browser tests) and the GitHub run 50361410942 green and published; `npm run test:live`: 84 passed, 18 skipped on purpose. P8 and P10 in unit and browser tests, each seen failing first; 13 deliberate breaks: 12 caught, the other showed a line that did nothing (removed); with 1,000 things the page search and Filter each answer in about 50 ms on this computer (not measured on a phone); the Opus review (on the phone folder) found and fixed focus handling, Close out of reach with many artists, and an artist with a stray space; large text no longer splits "Figures" |
| P3a Templates data and sharing | Opus | done | 2026-12-17, commit 8f0e2c8: `npm run check:all` here (562 unit tests, 41 browser tests) and the GitHub run 50121092584 green and published; `npm run test:live`: 39 passed, 5 skipped on purpose, including the version-3 upgrade test against the published app. 39 rule tests (two promise tests), 12 merge tests (one promise test), 11 repository tests, 9 two-device sync tests, 1 sync timer test, 2 backup tests, 2 upgrade tests, 12 choice tests, each seen failing first; a real-browser upgrade test from version 3 at laptop and phone size; 18 deliberate breaks all caught; the live version's own code checked against what the new version sends (no new item, nothing lost) |
| P3b Templates screens | Sonnet | done | 2026-12-18: commit efcd372: `npm run check:all` here (723 unit tests, 116 browser tests) and the GitHub run 50366284641 green and published; `npm run test:live`: 114 passed, 18 skipped on purpose. P6 in unit, hook and browser tests (a template made on the laptop reaches the phone through a pretend Dropbox); 12 deliberate breaks all caught; an Opus review of the new data code found a repeated template name, fixed; with 1,000 things a colour change shows in about 30 ms and a text size change in about 80 ms on this computer; not tried on a real iPhone |
| P4a Room data | Opus | done | 2026-12-18: commit abb39df: `npm run check:all` here (762 unit tests, 118 browser tests), the GitHub run 50371349938 green and published, `npm run test:live` 116 passed, 18 skipped on purpose; `src/room/` fully covered (lines 100 %, branches 98 %). RD1 to RD8 in unit tests (with two promise tests), two browser upgrade tests and a check of the live app's own code against room changes; 16 deliberate breaks, all caught (two only after the tests were made sharper); with 2,000 books one move is worked out in about 4 ms and saved in about 6 ms in the test database, a new laptop receives all of it in about 0.4 s |
| P4b Room rules | Opus | done | 2026-12-19: commit 8f77457: `npm run check:all` here (819 unit tests, 118 browser tests), the GitHub run 50515466609 green and published, `npm run test:live` passes (116 passed, 18 skipped on purpose). Decisions 122 to 126; how it is built and proven: the handoff, "How P4b is built" |
| P4c Room promises | Opus | done | 2026-12-20: `npm run check:all` here (978 unit tests, 118 browser tests); decisions 127 to 130, spec R1 to R10. Random lists of every room action in both rooms, with undo, redo and saving through the database, checked after every step by a separate checker (28 planted mistakes, all found); the plan's edge cases in `src/room/edges.test.ts`; seven bugs found and fixed (B-008 to B-014); deliberate breaks: 13 of 13 caught by the room tests; StrykerJS 88.9 % on the first run, about 91 % after the saving tests; `src/room/` lines 100 %, branches 96.7 %. How it is built: the handoff, "How P4c is built". Commits 735a308 and f767261, the GitHub run 50558550551 green and published, `npm run test:live` 116 passed, 18 skipped on purpose |
| P5a Library view | Sonnet | done | 2026-12-20: `npm run check:all` here (1,030 unit tests, 127 browser tests, 9 of them new at laptop, narrow-window and phone size with an axe check); decisions 131 and 132, spec L1 to L10; behind Settings → "Try the new rooms". New tests seen failing first; 22 deliberate breaks, all caught (two only after the tests were made sharper); axe found that a book's spoken name did not hold the words written on it, fixed. Commit 6f20ab7, the GitHub run 50564398823 green and published, `npm run test:live` 125 passed, 27 skipped on purpose |
| P5b Library speed | Opus | done | 2026-12-20: `npm run check:all` here, twice (1,040 unit tests; 136 browser tests passed, 34 skipped on purpose); decision 134, spec L11 and L12, bug B-017. Measured first: 2,000 books in a saved room opened in 971 ms (every saved place tried against every other); now 194 ms, not arranged 126 ms, 1,000 books 129 and 92 ms, 200 books under 70 ms; walking 60 frames a second at every size; jumping to the far end under 50 ms (the plan's 0.7 s held for both). Dragging budgets wait for P6. New tests seen failing first on the P5a code; 8 deliberate breaks of the place index (three caught only after the random rooms were made sharper), 3 of the drawn stretch and 2 slowdowns, all caught. How it is built: the handoff, "How P5b is built" |
| P6 Moving | Opus | done, both stages | 2026-12-20: stage 2 (dragging by mouse and touch, the outline, Move and Undo buttons, the room's own question; decisions 139 to 143, spec M9 to M16): dragging 60 frames a second with 2,000 books, letting go 150 to 181 ms; a step with 2,000 books 193 → 124 ms, the first press never arranged 1.4 → 0.4 s (decision 143); slowed 2.5 times still up to 311 ms (step) and 393 ms (drop) against 300. stage 1 (keys, saving, undo across a reload, another device; decisions 135 to 138, spec M1 to M8). `npm run check:all` here (1,095 unit tests; 145 browser tests passed, 43 skipped on purpose); lint 36 old warnings, none new; 26 deliberate breaks all caught; random runs `ROOM_RUNS=150` green; bug B-018 found and fixed. Stage 2 (dragging) next |
| P7a Carpentry on screen | Opus | done | 2026-12-20: decisions 145 to 148, spec W1 to W12. Every carpentry action through `session.act` (saved, undone, another device safe); new names with a device mark and every stored id skipped (the spoilt-part clash solved); the room's question asks again if the room changed. Plates and wall shelves are buttons in reading order, a plain Carpentry panel (P7b restyles it), keys on the wood, Make a gap after it. Proven: unit tests (carpenter, UI with the real database), random promise runs with the app's carpentry alone and with another laptop doing carpentry under its own mark (`ROOM_RUNS=150` green), browser tests at laptop and narrow size with axe for each panel and the question; 11 deliberate breaks, all caught (one only after a test was made sharper). Speed with 2,000 books: a bookcase step 130 to 136 ms, a row space change 122 to 123 ms, an added row 172 to 186 ms (limit 300). `npm run check:all` here: 1,172 unit tests, 167 browser tests passed, 65 skipped on purpose; lint 36 old warnings, none new. Waits for review and commit |
| P7b Bookcase panels | Sonnet | done | 2026-12-20: decisions 149 to 151, spec W13 and W14. The prototype's panel with picture buttons drawn by the room's own drawing; the chosen book's bar keeps one height, so a narrow window no longer jumps. Looks only: no room rule or saving code changed. Dragging wood, the bookcase light and the wished-divider outline are not in this line and stay left for later (what's missing) |
| P8 Book look | Sonnet | built, to be reviewed | 2026-12-20: decisions 152 to 155, spec K1 to K10. The book panel (stand, tilt, move to a shelf, thickness, height, colours with a warning, words, number, the series' Roman tick, spine photo, back to how it came), every change through `session.act`; no room rule changed. Found and fixed B-023 and B-024 in the Carpentry panel. With 2,000 books a colour, a thickness and the Roman tick show in about 130 ms here |
| P9 Box | Sonnet + Opus review | built, to be reviewed | 2026-12-20: decisions 156 to 161, spec U1 to U8, bug B-028. New books arrive in the box of an arranged Library; card, order, drag out and in, put on a shelf, Delete from the collection with its question and undo. Tests: `unpacking.test.ts`, `session.box.test.ts`, `session.box.promises.test.ts`, `BoxPanel.test.tsx`, `e2e/p9-box.spec.ts`, `e2e/p9-box-speed.spec.ts` |
| P10a Crypt rules | Opus | done (poses and the outline for "sticking out" not done) | 2026-12-21: decisions 163 to 166, spec CR1 to CR8. The door both ways, the first Crypt filled by the placing rules (150 figures and 40 Pops fit), everything of the Library works there, Take to the Crypt / Library, 150 figures and 300 Pops: door about 50 ms, a step about 20 ms. Bug B-032 (a fault in the random test's checker). |
| P10b Crypt furniture | Sonnet | done (cutting figures out of photos, poses and hangings not done) | 2026-12-21: decision 167, spec CR9 and CR10. Figures and Pops drawn as themselves; the rose window and tomb. |
| P11a Choir wheel | Opus | done (the order list, own photos and dragging from the box onto the wheel are P11b's or not built) | 2026-12-21: decisions 168 to 172, spec CH1 to CH10. The wheel's order saved as one part; the rooms bar; turning by keys, scroll and drag; Tab reaches all 50; a case taken apart; moves, box and back, with Undo. 50 CDs and 2,000 books: to the Choir about 40 ms, a move about 40 ms. |
| P11b Choir list and photos | Sonnet | done (dragging from the box onto the wheel is not built) | 2026-12-21: decisions 174 to 176, spec CH11 to CH16. The order as a list with drag and ↑ ↓; one Undo for a run of moves of one CD; own photos of the case and the disc; I don't have it (keeps the place, moves it to the wish list, undoable). 14 deliberate breaks, all caught. |
| P12 Summoning | Sonnet + Opus review | done | 2026-12-21: decisions 177 to 180, spec SU1 to SU7. Rules in `room/summoning.ts`, screen `ui/SummoningRoom.tsx`, the kept search in `ui/useSeek.tsx`; 19 deliberate breaks, all caught; speed measured with 2,000 books (a name 30 to 70 ms after the typing pause, where it stands about 20 ms). Opus review: a name typed and the room left within the pause was dropped (now kept), and Enter now calls at once, as in the prototype; the screenshots showed the books piled on each other, which no test had seen (now a browser check that nothing covers anything). |
| P13a Decorations rules | Opus | done (the screens, and stickers cut out of your own pictures, are P13b's) | 2026-12-21: decisions 181 to 184, spec DE1 to DE8. Rules in `room/hangings.ts` (what hangs, posters free), `room/webs.ts` (webs hold on and go along), `room/stickers.ts` (stickers lie on things and boards), `room/wallSettle.ts` (after every change to the wood), `room/decorating.ts` (hang up, drag, step, size, turn, tilt, put away). The carpentry tests now keep the prototype's webs and stickers; `decorating.reference.test.ts` compares 1,600 random steps, drags all over both walls, a full wall and stickers at every edge with the prototype; the promises after every action now include that nothing floats. 29 of 32 deliberate breaks caught; the three missed change nothing that can happen (a search that stops early only saves time; the corner rules only matter where a shelf meets a bookcase's side, which a shelf is never allowed to reach). |
| P13b Decorations screens | Sonnet | done (dragging decorations with the mouse is in no package's line; see what's missing) | 2026-12-21: part 1, spec DE9 to DE13, decision 185. `room/decorActs.ts`, `room/ui/Hangings.tsx`, `DecorPanel.tsx`, `useDecor.ts`, `HangArt.tsx` (drawings in `hangSvg.ts`); `Decorate.test.tsx` and `e2e/p13b-decorate.spec.ts`. Part 2, spec HA1 to HA7, decision 186: `room/haunting.ts`, `room/ui/Haunt.tsx`, `hauntShow.ts`, `sound.ts`, `useHaunting.ts` (drawings in `hauntSvg.ts`). Part 4, spec DP1 to DP6, decision 188: `room/cutout.ts` (the prototype's cutOut), `room/ownPictures.ts` (Your pictures as parts of kind `picture`), `room/pictureActs.ts`, `room/ui/OwnPictures.tsx`, `readPicture.ts`, `HangPicture.tsx`; `OwnPictures.test.tsx`, `pictureActs.test.ts`, `cutout.test.ts` (held against the prototype's own code), `e2e/p13b-decorate.spec.ts`. Part 3, spec DD1 to DD6, decision 187: `room/decorations.ts`, `room/ui/Decorations.tsx` (drawings in `decoSvg.ts`), `RoomWall.tsx` split from `LibraryRoom.tsx`. |
| P14 Whole check | Opus | done, screenshots approved by the owner 2026-12-22 | 2026-12-21: decisions 189 and 190, bugs B-036 to B-042. Every spec check is named by a test and a test fails if one is not (`scripts/specChecks.test.ts`); the guard rails have their own test (`scripts/guardRails.test.ts`); section 7's last two budgets have tests (`e2e/p14-budgets.spec.ts`: phone opening with 1,000 items about 0.2 s, offline copy 0.85 MB); axe on every laptop page in all seven themes (`e2e/p14-axe-sweep.spec.ts`); the "try to break it" pass in [adversarial-pass.md](adversarial-pass.md); the owner's test script in [what's missing](whats-missing.md); StrykerJS 79.4 % of 11,255 breaks on the full run, about 87 % after new tests for the three weak panel files (98 %, 98 %, 100 %), see [status](status.md) |

## 10. A starting prompt for a run

Paste this, with the package filled in:

```text
You are working on Nevermore (this repo). Read docs/project/handoff.md, then
docs/reference/engineering-principles.md, then package <P?> in docs/project/implementation-plan.md
and only the files it names. Do package <P?> and nothing else.
Write its checks into docs/reference/spec.md first. List the edge cases, write them as tests and see
them fail before writing code. Keep to the principles' limits. When it is green: update the docs, the
progress table (section 9) and status, run npm run check:all, commit with the co-author line from
CLAUDE.md, push to main, and check that the GitHub run is green. Show the evidence for "done".
```
