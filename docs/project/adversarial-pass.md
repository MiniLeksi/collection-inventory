# The "try to break it" pass (P14)

Written on 2026-12-21 for package P14, the whole check. The aim was to break the app on purpose instead of checking that it works: feed it what nobody should feed it, and see whether it falls over, loses data or says nothing useful. Each problem found became a bug in [bugs.md](bugs.md), with a test that fails without the fix.

## What was tried, and what happened

| Tried | What happened | Now |
|---|---|---|
| Every page of the laptop app in every one of the seven themes, through the accessibility checker (axe) | In six themes some text was too faint: a Settings button in the three dark themes, the small type word on drawn covers in Pop Arcade, a note under a font choice in Sakura | **B-036**, fixed. `e2e/p14-axe-sweep.spec.ts` checks all seven themes on every push |
| A 5,000-letter word pasted into Search, with 1,000 items | Each key press took about 2.7 seconds on this computer (slower on a phone): the long word was compared letter by letter with every word of every item | **B-037**, fixed: words whose lengths alone are too far apart to be a typo are passed over before comparing. Same results as before (checked on 3,000 random pairs); now a few milliseconds |
| A backup or change file whose item has names that are not a list (for example the number 5) | **The whole app stayed blank, at every opening**, until the browser's data was wiped | **B-039**, fixed: when an item is rebuilt from its changes, a value of the wrong kind for its field (names, numbers, photos, picture credits, text) is passed over and the last sound value stays. A type, status or field this version does not know is still kept, for a newer version |
| A change file with a detail named `__proto__` (a special word in JavaScript) | The item quietly inherited made-up details, lost again when saved. Nothing outside that item was touched | **B-038**, fixed: that name is left out |
| A backup whose list of photos is damaged (text, numbers, empty entries) | Import stopped with a technical error instead of importing the items | **B-040**, fixed: the damaged entries are passed over, like a damaged photo already was |
| A change file in the sync folder that is not readable, or has rubbish among sound changes | **Sync stopped for good** on that file, with an error, on every device that read it | **B-041**, fixed: the sound changes count, the rest is passed over, and sync goes on |
| A stored item with an unknown type or status, text where a number belongs, or text where the photo list belongs | The app opened and showed the rest normally | Nothing to fix |
| Pressing Save twice quickly (double click, then Enter) | One item, not two | Nothing to fix |
| Received HTML: does any text from items, backups or sync files reach the page as code? | No. The only places that put drawing code on the page use the app's own drawings, never the owner's text | Nothing to fix |
| A template colour that is not a colour, from a damaged file | Already shown as the Crypt's colour (decision 117) | Nothing to fix |
| Spoilt saved room parts (numbers that are not numbers, places that cannot be drawn) | Already tried one detail at a time by `src/room/saving.test.ts` (spec R10); a part that cannot be drawn goes to the unpacking box (decision 160) | Nothing to fix |
| Random lists of every room action, with undo, redo and saving | Run 250 times per promise during P14: all passed. Earlier runs found B-034 and B-035 | Nothing new |
| The two speed promises that had no test: the phone opening with 1,000 items, and the size of the offline copy | Phone: a search answers about 0.2 s after opening (promise: 2 s). Offline copy: 0.85 MB without fonts (promise: 2 MB) | Both now have a test (`e2e/p14-budgets.spec.ts`) |

## Known and accepted, not fixed

- **One broken item can still blank the app if it got in before B-039.** Items saved before this fix were rebuilt without the check. Nothing is known to have such an item (the owner's data came only from this app), and a fresh sync or import rebuilds it soundly. A guard that shows the rest of the app around a broken item (an "error boundary") is listed in [what's missing](whats-missing.md).
- **A huge backup file** (one that unpacks to many gigabytes) would make the browser run out of memory while reading it. Backups are the owner's own files; the browser tab closes and nothing stored is touched.
- **A device whose clock is far in the future** wins every clash of the same detail until the others catch up (the sync rule, ADR 0006). The clock is moved forward when changes arrive, so a device never stays behind for long.
