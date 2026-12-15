# Development standards

The working rules for code in this repo. CLAUDE.md points here.

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs the tools (once, and after `package.json` changes) |
| `npm run dev` | Starts the app at http://localhost:5173 (changes reload live) |
| `npm test` | Runs all automated tests once |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run check` | Typecheck plus tests: must pass before every commit |
| `npm run build` | Builds the finished app into `dist/` (with the offline helper and icons) |
| `npm run test:e2e` | Browser tests (Playwright) against the real build, at laptop and phone size. First time: `npx playwright install chromium` |
| `npm run check:all` | Everything: typecheck, unit tests and browser tests |
| `npm run test:live` | The same browser tests against the published site (https://minileksi.github.io/collection-inventory/). Run after each publish |

Note: the Claude desktop app's built-in browser panel cannot register the offline helper for the published site ("unknown error when fetching the script"), although every file is served fine. This is a limit of that panel. Use `npm run test:live` (real Chrome) to check offline behaviour instead.

Publishing: every push to `main` runs [.github/workflows/deploy.yml](../../.github/workflows/deploy.yml). It publishes to GitHub Pages only if all checks pass.

## Layout

| Folder | Holds |
|---|---|
| `src/domain/` | The rules of the collection (items, validation, titles). No screens, no database |
| `src/data/` | The local database (Dexie / IndexedDB) and the functions that read and write it. Every write also records its changes (ADR 0006), so always write through `itemsRepo.ts`, never straight to `db.items` |
| `src/sync/` | Sync: the hybrid clock, the merge rule, one sync round (`sync.ts`), photos by hash (`photoSync.ts`), the `RemoteStore` interface with `DropboxRemote` (real) and `MemoryRemote` (tests), the Dropbox sign-in (`dropboxAuth.ts`), and `controller.ts`, which runs sync by itself and reports its status. `SyncStatus` and `SyncSection` in `src/ui/` show it |
| `src/ui/` | Screen pieces (React components): `ItemGrid`, `ItemDetail`, `ItemForm` (+ `PhotoPicker`), `Cover`, `UndoToast`, `FilterBar`, `SeriesViews`, `SettingsView` (+ `LooksSection`, `ZoomControl`, `saveFile`, which shares or downloads a file), `Backdrop` (the background picture). `DbContext` hands them the database |
| `src/domain/search.ts` | Forgiving search and the duplicate check (pure functions) |
| `src/domain/series.ts`, `src/domain/filters.ts` | Series grouping, missing volumes, and filters (pure functions) |
| `src/data/photos.ts` | Shrinking, hashing and storing photos |
| `src/looks/` | Looks (slice 7): `themes.ts` (the six token sets, checked by `themes.test.ts` for contrast), `contrast.ts`, `looks.ts` (saved settings and putting them on the page), `fx.ts` (sounds and confetti), `background.ts`. A new theme goes in `themes.ts` and must pass the test |
| `src/data/backup.ts`, `src/data/autoBackup.ts` | Backup files (ZIP: data.json + photos), import by merging, and the weekly folder backup |
| `src/styles/` | `tokens.css` (design tokens, the only place colours and sizes are defined) and `app.css` |
| `src/test/` | Test setup (in-memory database, cleanup) |
| `e2e/` | Browser tests (Playwright), one file per slice or flow |
| `public/icon.svg` | The app icon; all icon sizes are generated from it (`pwa-assets.config.ts`) |

Tests sit next to the file they test: `item.ts` is tested by `item.test.ts`.

## How a feature is built

1. Write the tests from the spec's check (Given / when / then) and run them: they must fail (red).
2. Write the smallest code that makes them pass (green).
3. Run `npm run check` and `npm run build`, then run the app in a browser at laptop and phone size.
4. Update the docs (status, decisions, requests), commit with both co-author lines, and push.

## Bugs

Add the bug to [../bugs.md](../bugs.md) and write a regression test before fixing it. Confirm red, green, red, green: undo the fix on a copy, never by stashing files.

## Code style

- TypeScript with `strict`. No `any`.
- Comments explain *why*, in plain words, for a non-technical reader where possible.
- Screens get their data through props (for example `db`, `confirm`), so tests can pass stand-ins.
- Colours, fonts, spacing and timing come only from `tokens.css`.
