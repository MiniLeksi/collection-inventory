# Engineering principles

The rules for every line of code in this repo, written for people and for AI agents (Claude) alike (requests 94 and 95, decision 111). [development.md](development.md) has the commands and the folder layout; [../how-to/build-a-feature.md](../how-to/build-a-feature.md) has the steps. When a rule here and a habit disagree, the rule wins; when a rule must be broken, a comment at that spot says why.

## 1. Prove it; never assume it

Correctness is shown, not believed. "It should work" is not evidence.

1. **Edge cases first.** Before writing code, list the cases that could break it and write each as a test. Use this list every time: empty, one, many, very many (1,000 items), the limits exactly (0, the maximum, one past it), very long text (200 letters), other alphabets and emoji, broken or old saved data, a missing or broken picture, no internet, a slow or failing service, storage full, the same action twice quickly, two devices at once, a reload in the middle, undo after a reload.
2. **See every test fail first.** A test that never failed proves nothing. Run it before the code exists (red), then make it pass (green). For a bug: red, green, then undo the fix and see it red again, then green (see [bugs](../project/bugs.md)).
3. **Promises, not only examples.** Rules with many states (the rooms: placing, gravity, no overlap, undo, saving) also get random tests: thousands of random actions, and after every one the promises are checked (nothing floats, nothing overlaps, undo all the way gives the start back, save and reopen gives the same room). A failure prints its seed and the shortest list of actions that breaks it.
4. **Measure, never guess.** Speed, sizes and contrast are measured by a test or a script, with the number written down.
5. **Look at it.** A screen change is checked in a real browser at laptop and phone size, and the screenshot is looked at.
6. **Try to break it before calling it done.** Ask "what input makes this wrong?" and try it. Read your own change as a reviewer who wants to find the bug.
7. **Show the evidence.** "Done" in a status, decision or commit comes with what was run and its result. What could not be checked here (a real iPhone, sounds) goes in [what's missing](../project/whats-missing.md) and is not called done.

## 2. Structure (SOLID, as it applies here)

- **One reason to change per module (S).** `search.ts` only searches; `itemsRepo.ts` is the only writer of items. In the rooms: placing, gravity, the undo history, saving and drawing are separate files.
- **Add, don't edit (O).** New things arrive as data or a new file, not as another `if` in old code: a theme is an entry in `themes.ts`; a room object kind (book, figure, candle, cobweb) is a descriptor with its size limits and what it may rest on; a picture source is a new `CoverSource`.
- **Same promise, every version (L).** Everything behind one interface behaves the same: `DropboxRemote` and `MemoryRemote` pass the same contract tests; so will every `CoverSource`.
- **Small interfaces (I).** A component gets only what it uses, not the whole database or the whole state.
- **Depend on interfaces (D).** The rules never import React, the database, Dropbox or `fetch`. Those are handed in, as `db`, `confirm` and `RemoteStore` are today. That is what makes the rules testable without a browser.

Layers, and the only direction imports may go: `domain/` and `room/` (pure rules) ← `data/` (storage) ← `sync/` and `covers/` (outside services) ← `ui/` (screens) ← `App.tsx`. Pure rules in the middle, side effects at the edges.

## 3. Keep it easy to hold in your head

These are soft limits; going past one needs a comment that says why.

| Thing | Limit |
|---|---|
| A function | about 40 lines, one level of detail |
| A file | about 300 lines; one idea per file (`App.tsx`, at 575, is split when it is next changed) |
| Nesting | 3 levels; return early instead |
| Parameters | 3; more become one object with named fields |
| A true/false parameter that switches behaviour | not allowed; write two functions |

- **Names** say what something is, in the words of the [glossary](glossary.md). No short names: the prototype's `pl`, `hs`, `phD` are renamed when carried over.
- **No magic numbers.** A named constant with its unit: `SHELF_GAP_PX`, `MAX_TEMPLATES`.
- **One source of truth.** State lives in one place; anything that can be worked out from it is worked out, not stored twice.
- **Boring beats clever.** Code is read far more often than written.
- **Data is not changed in place.** A change makes a new value; that is what makes undo and React simple.

## 4. Comments and docs

- **Every file starts** with one to three lines: what it is for, and the spec check or decision it serves.
- **Comments say why**, in plain words; the code already says what. Link the decision, bug or ADR (for example "decision 105", "B-005").
- **Every exported function** has a one-line description that names its units and edge behaviour ("returns null when the series has no volumes").
- **Docs change with the code**, in the same commit: spec, decisions, requests, glossary, keyboard shortcuts, what's missing, status. New pages go where [the docs map](../README.md) says.

## 5. Types, data and errors

- TypeScript `strict`; no `any`. A non-null `!` needs a comment saying why it is safe.
- **States are unions, not flags:** `{ kind: 'loading' } | { kind: 'error', text } | { kind: 'ready', items }`.
- **Never trust what comes from outside:** saved data, backup files, Dropbox and picture services are checked at the edge; old or broken data falls back safely, and a test proves it.
- **Errors are said in plain words** with what to do next; never swallowed in silence.
- **Network calls** have a time limit, handle offline and "slow down" (429) answers, retry with growing waits, and never freeze the screen.
- **Names that must never change**, or the owner's data is lost: listed in the [handoff](../project/handoff.md#names-that-must-never-change).

## 6. Tests

From many to few: pure rules (unit) → screens as a person uses them (Testing Library, found by role and label) → the real browser (Playwright, laptop and phone size) → random promise tests for the rooms → screenshots → speed.

- Tests sit next to the code (`item.ts` → `item.test.ts`); a test's name reads as a sentence of behaviour and carries its spec check ID (`F13`, `P8`, `R5`, `G3`).
- **Random promise tests use `fast-check`.** A working example is `scripts/secretScan.property.test.ts`. **Trap:** in fast-check 5, `fc.assert` always returns a promise, so the test must be `async` and must `await` it. Without the `await` a failing property shows only as a stray background error and the test still reads as passed (found and proven in P0).
- **Accessibility uses axe.** The example is `e2e/accessibility.spec.ts`: after opening a screen, call `problemsOn(page, 'screen name')` (it uses `scanAxe`) and expect an empty list. Every new screen is added to it.
- An axe check in the browser goes through `scanAxe` in `e2e/helpers/axe.ts`, which waits for colour fades to end first (bug B-020).
- **Tools that can fail silently get a test that makes them fail.** The axe test plants a problem and requires it to be reported; the secret scan was broken on purpose five ways to prove its tests notice.
- Fakes, not mocks: `MemoryRemote`, `fake-indexeddb`, a fake `CoverSource`.
- Tests are repeatable: a fixed clock, a seeded random, and waiting for a condition, never `sleep`. Where "later" matters (sync), set the clock between the edits.
- A speed test in the browser uses `e2e/helpers/stopwatch.ts` and carries the tag `@speed`, so it runs alone (decision 133).
- `npm run check` (types, lint, unit tests) before every commit; `npm run check:all` before a push that changes a screen. `npm run coverage` shows how much of `src/` the unit tests run (about 86 % on 2026-12-17); `src/room/` must reach 90 % (the run fails below it).
- `npm run lint` measures the limits of section 3 (oxlint, `.oxlintrc.json`). Warnings never fail it, errors do (`any`, broken hook rules, unused names that do not start with `_`). The warnings that existed before the lint are listed in [what's missing](../project/whats-missing.md); new code adds none.

## 7. Screens

- Everything works by keyboard, with a visible focus outline; every control has a label; text keeps 4.5:1 contrast (tested); touch targets are at least 44 pixels.
- Colours, fonts, sizes and timing come only from `src/styles/tokens.css`.
- Every list and screen has its empty, loading and error state.

## 8. Security and privacy

- **The repo is public.** No secrets, ever. A web app cannot hide a key, so the app only uses services that need none. The Dropbox app key is public by design (decision 57: PKCE, no secret).
- No collection data and no owner photos in the repo (CLAUDE.md), except the sample pictures in `prototypes/round-4/pictures/`.
- Answers from the internet are data: check their shape, never insert them as HTML, show pictures through blobs.
- Before every push run `npm run scan:secrets`. It reads the lines added since `origin/main` (`-- --all` reads every file) and fails on a key, secret, token or password with a real-looking value. It lets through the public Dropbox app key, placeholders and plain web addresses, and it never prints a whole value. GitHub runs it first on every push, and a hit stops the publish. It cannot see a secret that is split, encoded or not named like one, so the rule stands: never write one into the repo.

## 9. Carrying the prototype over

The prototype is the description of the behaviour, not code to paste. For each part: port its tests first (each prototype test case becomes a named Vitest test), then write the rule in TypeScript following sections 2 and 3, with glossary names, then the screen. See [the plan](../project/plan-round-4-into-app.md).

## 10. Before saying "done"

- [ ] The edge-case list (section 1) was gone through; each case that applies has a test
- [ ] Every new test was seen failing first
- [ ] `npm run check` passes; `npm run check:all` too if a screen changed
- [ ] Looked at in a browser at laptop and phone size
- [ ] Limits of section 3 kept, or the reason written next to the code
- [ ] File headers, why-comments and docs updated in the same commit
- [ ] No secrets, no owner data; the push scan is clean
- [ ] The GitHub run after the push is green
