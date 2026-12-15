# Bugs found and fixed

Every bug gets a regression test first: it fails on the buggy code (red), passes with the fix (green), fails again when the fix is undone on purpose (red), and passes once the fix is back (green). This proves the test really guards the bug.

| Id | Found | What happened | Cause | Fix | Regression test |
|---|---|---|---|---|---|
| B-001 | 2026-12-15, slice 1 browser run | Typing the next manga quickly, while the previous one was still saving, got wiped. One entry was lost, and the next picked up leftover text ("Gege AkutamiTatsuki Fujimoto", vol. 21) | The add form cleared itself only after the save finished, erasing anything typed in the meantime | Clear the form as soon as a valid entry is submitted. If saving fails, put the old text back, unless something new is already being typed | `src/ui/AddMangaForm.test.tsx`. Red, green, red, green confirmed |
| B-002 | 2026-12-15, slice 2 pre-commit check | The app's database code (`src/data/`) was never uploaded to GitHub in slice 1. A fresh copy of the repo would not build | The `.gitignore` rule `data/`, meant for the owner's private collection data, matched every folder named `data`, including `src/data/` | Rules anchored to the repo root (`/data/`, `/photos/`, `/backups/`) | The GitHub Actions run builds and tests from a fresh checkout on every push, so a missing file fails it. Before the fix, `git check-ignore src/data/persist.ts` matched the rule (red); after it, nothing under `src/` is ignored (green) |
