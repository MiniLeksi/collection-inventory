# What is missing

Written at the final whole-app check on 2026-12-15 (step 4 of the workflow). It lists what is not built, what is built but not yet tried by the owner, and the known rough edges. Update it when one of them is done.

## Result of the final check

- **Every spec check (F1 to F17) has an automated test.** 202 unit tests and 25 browser tests (laptop and phone size) pass, locally and against the live site. The browser tests now also cover F6 with 1,000 items (results update about 40 ms after typing; the promise is 150 ms) and the 44 px touch rule on every main phone screen.
- **No known security holes** in the libraries the app ships (`npm audit`: 0).
- **Two bugs found and fixed** in this check, each with a test that fails without the fix (B-003, B-004 in [bugs.md](bugs.md)):
  - The zoom buttons were too small to tap comfortably on the phone.
  - Opening the list read every photo at once. With hundreds of photos that could make an iPhone run out of memory. Now photos load as you scroll to them.
- **Checked by hand on the live site:** laptop and phone size, keyboard use (Tab moves through everything with a visible outline), every screen's empty state.

## Waiting for the owner (cannot be checked from here)

These need your devices or your ears. The steps for each are in [how-to/install.md](how-to/install.md).

| What | Why it matters |
|---|---|
| Install on Windows (Edge) and iPhone (Home Screen), then open it offline | The whole point of the phone is checking in a shop without signal |
| Connect Dropbox on the laptop and the iPhone | Sync was tested with your real Dropbox from a test copy, not yet from your two devices. Watch for: does the iPhone code sign-in work, do items and photos arrive on the other device, does Dropbox complain about a device limit |
| Weekly backup into a Google Drive folder (laptop) | Edge asks for permission; only you can press Allow |
| Export backup → Drive (iPhone) | The share sheet is the iPhone's own screen |
| Listen to the sounds (Settings → Looks, Effects on) | "Silly but not annoying" can only be judged by ear |

## In the spec but not built

| What | Where it stands |
|---|---|
| **Pick the currency in Settings** (spec section 2, decision 16) | Prices always show in €. Small to add; it needs one choice first: is the currency the same on both devices (synced) or per device? |

## Rough edges (known, small)

- **Typed on both devices before the first sync:** an item entered on the laptop and on the iPhone before they are connected shows twice. Delete the extra once (decision 62).
- **Renaming a series** means editing each item in it (ADR 0007).
- **High zoom on the laptop:** at 150 % and above the layout stays the laptop one, so the sidebar scrolls to reach its zoom buttons. Ctrl − always works.
- **Removed photos stay stored:** a photo removed from an item stays on the device and in Dropbox. It is small, and it can't safely be deleted while another device might still use it.
- **Dropbox keeps every change file.** Each sync adds a small file and old ones are never merged, so a new device's first sync reads them all. At under 1,000 items this is seconds, but over years it grows. A clean-up can come later if it ever feels slow.
- **The iPhone has no automatic backup.** iPhone browsers can't write to a folder by themselves, so on the iPhone it's Export by hand. Dropbox sync and the laptop's weekly backup cover it.
- **Use the Home Screen app on the iPhone, not a Safari tab.** Safari may clear a website's data after weeks without a visit; Home Screen apps are kept.

## Not in version 1 (agreed in the spec)

Barcode scanning, totals and statistics, more than one currency, sharing with other people, a Windows installer (.exe). They are logged as later ideas in [requests.md](requests.md) (rows 12 and 13) and spec section 5.
