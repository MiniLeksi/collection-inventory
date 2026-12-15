# Bugs found and fixed

Every bug gets a regression test first: it fails on the buggy code (red), passes with the fix (green), fails again when the fix is undone on purpose (red), and passes once the fix is back (green). This proves the test really guards the bug.

| Id | Found | What happened | Cause | Fix | Regression test |
|---|---|---|---|---|---|
| B-001 | 2026-12-15, slice 1 browser run | Typing the next manga quickly, while the previous one was still saving, got wiped. One entry was lost, and the next picked up leftover text ("Gege AkutamiTatsuki Fujimoto", vol. 21) | The add form cleared itself only after the save finished, erasing anything typed in the meantime | Clear the form as soon as a valid entry is submitted. If saving fails, put the old text back, unless something new is already being typed | `src/ui/AddMangaForm.test.tsx`. Red, green, red, green confirmed |
