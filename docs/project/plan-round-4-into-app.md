# Plan: bringing the approved design into the app

Written 2026-12-17 for MiniLeksi and Stefan (request 90). The two prototypes are approved (decision 100): the laptop's gothic rooms and the look-only iPhone. This page says how they become the real app, Nevermore, one slice at a time, and how each slice is tested. Each slice gets its checks written into [the spec](../reference/spec.md) before its code, as always. The agents work from the detailed [implementation plan](implementation-plan.md).

## The short answers

- **The pictures:** yes for books, manga, CDs and disc photos; the app can look them up and download them by itself, free and without any key. Not for figures and Funko Pops: there is no open picture service for them, so those come from your own photos or a picture you copy from a web page. Details below.
- **How much work:** a lot, but it is mostly carrying over, not inventing. The prototype already holds every rule and about 1,500 tested cases. About 13 slices; the rooms are most of it.
- **The tests:** yes, many. The rules move over with their tests, then thousands of random moves are checked against fixed promises (nothing floats, nothing overlaps, undo always returns), plus browser tests for dragging and keys, and a speed test.

## 1. The pictures

The prototype's pictures are samples in `prototypes/round-4/pictures/`, gathered by hand (decision 75). In the app, each item gets its own picture, found like this. Checked on 2026-12-17 from the app's own web address, so a browser is allowed to fetch them:

| For | Where from | Works from the app? | Key needed? |
|---|---|---|---|
| Books, and manga volumes in English | Open Library (search and covers, by title or ISBN) | yes | no |
| Manga series cover (when a volume has none) | AniList | yes | no |
| Manga volume covers | MangaDex | **no**: it blocks other web pages and does not allow it | (not used) |
| CDs | MusicBrainz (find the album) and the Cover Art Archive (the cover) | yes | no |
| The disc itself | the Cover Art Archive has disc photos for some albums; otherwise the app draws the disc from the cover, as the prototype does | yes | no |
| Book spines | almost never online; the app draws them from the template (name, volume, colours you choose), as the prototype does | (drawn) | no |
| Figures and Funko Pops | no open service exists. Take a photo, or copy a picture on any web page (right click, Copy image) and paste it into the item | (your own) | no |

How it feels: on an item, **Find a picture** shows a few matches; you tap one. It is then saved as that item's own photo, on the device and in your Dropbox, so it keeps working offline and on the phone. Pictures never go into this public repo (the rule in CLAUDE.md). The services ask apps to go slowly (MusicBrainz: one question a second), so the app looks up one item at a time and never in bulk.

## 2. How much code

| | Size today | Written for |
|---|---|---|
| The prototype | about 356 KB of script in 20 files, plus 6 test files | the design canvas, one big page |
| The app | about 300 KB of TypeScript, 200+ unit tests, 25 browser tests | the real installed app (React, local database, Dropbox sync) |

The rooms are the big part. The way to do it safely is to **carry the rules over, not rewrite them**: placing, gravity, leaning, the no-overlap rule, undo and redo, and saving are already separate pieces in the prototype (`logic.js`, `rooms.js`, `save.js` and others) and already tested. They move into `src/room/` as TypeScript, with the same tests, and only the drawing is new (React pieces instead of the canvas template). A guess: the app grows to roughly twice its size.

## 3. How it is tested

1. **The rules, one by one.** Every case of the prototype's tests (`unit.mjs`, `unit-extras.mjs`, `unit-rooms.mjs`, `unit-save.mjs`, `unit-cases.mjs`, `unit-phone.mjs`) becomes a unit test. They must pass before any drawing is built.
2. **Random testing with fixed promises.** A test makes thousands of random moves, resizes, deletions and undos, and after each one checks the promises: nothing floats, nothing overlaps, nothing goes through the ceiling, undo all the way gives back the start, saving and opening again gives the same room. A failure prints the shortest list of moves that breaks it.
3. **Browser tests at laptop size** for each room: drag with the mouse, the keys (Delete, Ctrl Z, Ctrl Y, arrows), the box, and reloading the page.
4. **Pictures of the screen** compared with approved ones, so a change that breaks the look is caught.
5. **Speed:** 200 books, 150 figures and 50 CDs with real-size pictures; dragging must stay smooth (the prototype's numbers after its speed fix are the bar).
6. **Sync and backup of the rooms:** two laptops moving the same book, a backup made before the rooms existed, a full device.
7. **The phone at 390 pixels wide**, and the real iPhone and Windows test by the owner at the end.

Edge cases written down now, each to get a test: an empty room; one book; 1,000 items; a title of 200 letters; a missing or broken picture; no internet while finding a picture; a picture service that is down or slow; a bookcase made smaller than its books; a shelf removed under books; a divider moved through a book; two items dropped on the same spot; undo after a reload; a saved room from an older version; storage full; two devices changing the same room at once (after merging, anything that would overlap goes into the box instead of overlapping).

## 4. Where the room lives in the data

New: where each item stands (room, bookcase, shelf, position, angle, size, colours, Roman numerals per series) and the room itself (bookcases, shelves, dividers, decorations, stickers, posters). Saved in the local database and synced through Dropbox like the items, by the same rule (the latest edit of each detail wins), so a new laptop gets the same rooms. The phone does not show rooms and ignores this. Your own sticker and poster pictures are stored like photos.

## 5. The slices, in order

| # | Slice | What you see when it is done |
|---|---|---|
| B0 | **Name and icon** (done 2026-12-17) | The app is called Nevermore and has the new icon |
| 1 | Find a picture | "Find a picture" on books, manga and CDs |
| 2 | Phone: the approved phone | The four pages, the search with categories, search per page, Filter, the item page |
| 3 | Phone templates | The eight templates and your own; templates made on the laptop show on the phone (decisions 103, 105) |
| 4 | Library, looking only | Your real books on the bookcases, spines drawn, covers where they face out |
| 5 | Moving books | Drag, Move left and right, leaning, gravity, undo and redo, saved by itself |
| 6 | Bookcases | Wider, higher, rows added or removed, shelves and dividers with their own size |
| 7 | How a book looks | Thickness, height, colours, Roman numerals for a whole series |
| 8 | The unpacking box | New items arrive in it; preview, reorder, delete |
| 9 | The Crypt | Figures and Funko Pops on plinths, room for 150 |
| 10 | The Choir | The CD wheel, taking a case apart, the list to reorder, your own case and disc photos |
| 11 | The Summoning | The search room, empty each time |
| 12 | Decorations | Candles, cobwebs, posters, stickers, the haunting with its off switches, the sounds |
| 13 | Whole check | Speed, every check, and the owner's test on Windows and the iPhone |

The phone comes early because it is the part used in shops, and it is mostly lists the app already has. Each slice is published when its checks pass; the old screens stay until the new one replaces them.

## 6. Secrets

This repo is public. A web app cannot hide a key (anyone can read it in the browser), so the app only uses services that need none. The Dropbox app key in the code is public by design (decision 57): sign-in uses PKCE, which has no secret. Before every push, the changes are scanned for anything that looks like a password or key.
