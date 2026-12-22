# Development reference

Commands, folder layout and code style for this repo. CLAUDE.md points here. The steps for building a feature or fixing a bug are in [../how-to/build-a-feature.md](../how-to/build-a-feature.md).

## Commands

| Command | What it does |
|---|---|
| `npm install` | Installs the tools (once, and after `package.json` changes) |
| `npm run dev` | Starts the app at http://localhost:5173 (changes reload live) |
| `npm test` | Runs all automated tests once |
| `npm run typecheck` | Checks the TypeScript types |
| `npm run lint` | Measures the size limits and finds mistakes (oxlint, rules in `.oxlintrc.json`). Warnings are listed and never fail it; errors fail it |
| `npm run check` | Typecheck, lint and tests: must pass before every commit |
| `npm run coverage` | Runs the unit tests and prints how much of `src/` they run. `src/room/` must reach 90 % |
| `npm run scan:secrets` | Fails if a line added since `origin/main` looks like a key or password (this repo is public). `-- --all` reads every file. Run it before every push |
| `npm run build` | Builds the finished app into `dist/` (with the offline helper and icons) |
| `npm run test:e2e` | Browser tests (Playwright) against the real build, at laptop and phone size. The speed tests (tag `@speed`) run last, one at a time; to run one file without the rest, add `--no-deps` and `--project=laptop-speed` (decision 133). First time: `npx playwright install chromium` |
| `npm run check:all` | Everything: typecheck, unit tests and browser tests |
| `npm run test:live` | The same browser tests against the published site (https://minileksi.github.io/collection-inventory/). Run after each publish |

Note: the Claude desktop app's built-in browser panel cannot register the offline helper for the published site ("unknown error when fetching the script"), although every file is served fine. This is a limit of that panel. Use `npm run test:live` (real Chrome) to check offline behaviour instead.

Publishing: every push to `main` runs [.github/workflows/deploy.yml](../../.github/workflows/deploy.yml). It publishes to GitHub Pages only if all checks pass. The checks run side by side on separate machines (decision 173): the scan, types, lint and build; the unit tests in four parts, whose coverage is then added up and held to the limits; the laptop browser tests in three parts and the phone ones in one; and the speed tests on three machines of their own, one test at a time on each. To try another split, run the workflow by hand from a branch other than `main` (`gh workflow run deploy.yml --ref <branch> -f browser_shards=4 -f unit_shards=5 -f speed_shards=3 -f fully_parallel=false`); only `main` is ever published.

## Layout

| Folder | Holds |
|---|---|
| `src/domain/` | The rules of the collection (items, validation, titles). No screens, no database |
| `src/data/` | The local database (Dexie / IndexedDB) and the functions that read and write it. Every write also records its changes (ADR 0006), so always write through `itemsRepo.ts`, never straight to `db.items` |
| `src/sync/` | Sync: the hybrid clock, the merge rule, one sync round (`sync.ts`), photos by hash (`photoSync.ts`), the `RemoteStore` interface with `DropboxRemote` (real) and `MemoryRemote` (tests), the Dropbox sign-in (`dropboxAuth.ts`), and `controller.ts`, which runs sync by itself and reports its status. `SyncStatus` and `SyncSection` in `src/ui/` show it |
| `src/ui/` | Screen pieces (React components): `ItemGrid`, `ItemDetail`, `ItemForm` (+ `PhotoPicker`), `Cover`, `UndoToast`, `FilterBar`, `SeriesViews`, `SettingsView` (+ `LooksSection`, `ZoomControl`, `saveFile`, which shares or downloads a file), `Backdrop` (the background picture). `DbContext` hands them the database |
| `src/domain/search.ts` | Forgiving search and the duplicate check (pure functions) |
| `src/domain/series.ts`, `src/domain/filters.ts` | Series grouping, missing volumes, and filters (pure functions) |
| `src/ui/CoverFinder.tsx`, `useCoverFinder.ts`, `CoverServices.ts` | The Find a picture panel on the form (spec C6): the drawing, its state (search, keeping a match, cancelling on close) and the picture services handed down like the database, so tests use a fake one |
| `src/domain/template.ts` | Own template rules (spec T2 to T6): the limit of six, checking an edit, the choice that falls back to Crypt, showing what a newer version stored |
| `src/room/things.ts`, `bookcase.ts`, `wall.ts`, `support.ts` | The room rules, stage 1 (P4b): sizes, the shape of a bookcase, the wall's boards, and what stands on what. Carried over from the prototype; `*.reference.test.ts` compare them with the prototype itself |
| `src/room/place.ts`, `actions.ts` | The room rules, stage 2 (P4b): placing and taking (`Placer`), and what the owner does: to a shelf, drop, pack, pose, lean, nudge, settle in. Each action gives the room after it and the sentence to show, and never changes the room it was given |
| `src/room/size.ts` | The room rules, stage 3 (P4b): changing a thing's size (`resize`, as far as it fits, with what stopped it) and going back to its first look (`plain`) |
| `src/room/carpentry.ts`, `rows.ts`, `dividers.ts`, `gaps.ts` | The room rules, stage 4a (P4b): carpentry on one bookcase. `carpentry.ts` holds what every change shares (the wood's limits, the check `sound`, "as far as it goes", what goes in the box); the others are the rows and the bookcase's size, the dividers, and the gaps on a row |
| `src/room/along.ts`, `shelves.ts` | The room rules, stage 4b (P4b): bookcases along the wall (a step, going past, trading places, taking away, Compact) and wall shelves and plinths |
| `src/room/home.ts`, `look.ts` | The room rules, stage 4c (P4b): the two rooms and their shared box (walking, carrying over), and a bookcase's look (a coffin only when everything fits) |
| `src/room/reference/wallcuts.ts` | Tests only: the changes along the wall made on the prototype and on ours |
| `src/room/reference/carpentry.ts`, `cuts.ts` | Tests only: the same carpentry made on the prototype and on ours, and the room, sentence, question and wished divider compared after each |
| `src/room/reference/prototype.ts`, `steps.ts`, `compare.ts` | Tests only: loads the approved prototype so the room rules can be compared with it; `steps.ts` makes the same move on both sides, `compare.ts` compares the rooms and sentences after each move |
| `src/room/parts.ts` | The rooms' saved parts and their ids, and the edits that turn one set of parts into another (ADR 0009). No placing rules yet (P4b) |
| `src/room/library.ts`, `shelving.ts`, `drawable.ts` | What the Library shows (P5a): `libraryOf` turns the collection and the saved rooms into things with their place, in reading order; `shelving.ts` puts the books up when nothing was arranged yet; `drawable.ts` leaves out saved places that cannot be drawn. Pure: they never write |
| `src/room/spines.ts`, `itemThings.ts` | What is written on a spine or cover (words, number, colour, size of the letters), and what kind of thing each item is in a room |
| `src/room/ui/` | The room on screen (React): `LibraryRoom` (the screen), `RoomStage` (scaling and walking along), `BookButton` (one thing, as a button), `BookcaseArt` and `woodDrawing.ts`, `Scenery` (window, chest, box, door), `room.css` |
| `src/room/carpenter.ts`, `joinery.ts`, `onWood.ts` | Carpentry on screen (P7a): every piece of carpentry as an action for the room session (`session.act`), so it is saved and undone like a step. `onWood.ts` finds the bookcase, row, divider or shelf on what is stored (gone: refused in words) and asks again when the room changed since the owner's yes |
| `src/room/woodPanel.ts`, `bookcasePanel.ts` | What the Carpentry panel offers for the wall, a bookcase, a row, a divider or a wall shelf, as plain data (each control a kind, label, value and action). Pure: P7b can draw it differently without touching it |
| `src/room/ui/WoodPanel.tsx`, `WoodControls.tsx`, `WoodPicture.tsx`, `wood.css`, `WoodButtons.tsx`, `LibraryWood.tsx`, `useWoodWork.ts`, `woodOrder.ts` | The carpentry's screen (P7a, looks P7b): the panel with its picture buttons; bookcase plates and wall shelves as buttons; the panel's state, the asking and the keys on the wood; the reading order of plates, shelves and books |
| `src/room/reference/appWood.ts` | Tests only: the app's carpentry actions as random moves, for the promise runs of `session.promises.test.ts` |
| `src/looks/roomsChoice.ts` | "Try the new rooms", kept on this device (`shelf-rooms`). The switch is `src/ui/RoomsSection.tsx` |
| `src/looks/roomZoom.ts`, `src/room/ui/closer.ts` | How close the rooms are (spec Z1 to Z7), kept on this device (`shelf-room-zoom`); keeping the place zoomed to, Shift and the wheel, dragging the bare wall |
| `src/data/roomRepo.ts` | Saving the rooms: records only what changed as room changes, then rebuilds the touched parts from the change log |
| `src/data/fixtures/` | A backup made by an older version, from sample data only, so later versions are always tested against it |
| `src/data/templatesRepo.ts` | Making, changing and deleting own templates; every write records template changes (`entity: "template"`, ADR 0008) |
| `src/phone/` | The phone (decision 118). Rules without screens: `phoneModel.ts` (a row, the item page), `phoneList.ts` (Show, Group, Sort, the page's own search), `phoneMatch.ts` (what a typed word finds), `phoneFilter.ts` (Filter and "All of ..."), `phoneSearch.ts` (the big answer, categories), `phonePrefs.ts` (kept choices), `phoneStyle.ts` (the chosen template as colours and fonts). Templates: the screens `ui/TemplateStudio.tsx` and `ui/TemplateEditor.tsx` (both used by the phone and the laptop), `ui/useTemplates.ts`, `looks/phoneTheme.ts` (colour rules), `looks/phoneFonts.ts`, `looks/templateDrafts.ts` (saving after a pause). Screens: `PhoneApp.tsx` and its pages, `phone.css`. `usePhoneLayout.ts` picks the phone under 700 px |
| `src/looks/phoneLook.ts` | The phone's look choice on this device (`shelf-phone-look`): template, text size, picture size. Never synced |
| `src/data/photos.ts` | Shrinking, hashing and storing photos. `pictureSaver` stores a found picture the same way |
| `src/covers/` | Find a picture (spec C1 to C5): one file per picture service (`openLibrary.ts`, `aniList.ts`, `musicBrainz.ts`), each with a pure address builder and answer reader; `http.ts` (time limit, retries, offline) on `rateLimiter.ts` (one question at a time per service); `pictureAddress.ts` (only https on the services' hosts); `findCovers.ts` (all sources, the newest search wins); `downloadCover.ts`; `fakeCoverSource.ts` for tests. Imports only `domain/`: saving is handed in |
| `src/looks/` | Looks (slice 7): `themes.ts` (the six token sets, checked by `themes.test.ts` for contrast), `contrast.ts`, `looks.ts` (saved settings and putting them on the page), `fx.ts` (sounds and confetti), `background.ts`. A new theme goes in `themes.ts` and must pass the test |
| `src/data/backup.ts`, `src/data/autoBackup.ts` | Backup files (ZIP: data.json + photos), import by merging, and the weekly folder backup |
| `src/styles/` | `tokens.css` (design tokens, the only place colours and sizes are defined) and `app.css` |
| `src/test/` | Test setup (in-memory database, cleanup) |
| `e2e/` | Browser tests (Playwright), one file per slice or flow. `accessibility.spec.ts` runs axe on the main screens; shared helpers are in `e2e/helpers/` |
| `scripts/` | Tools that are not part of the app: the secret scan (`secretScan.mjs` holds the rules, `scan-secrets.mjs` runs them on git's changes, both tested next to them) and `coverage-summary.mjs` (the table CI shows). Plain `.mjs`, so CI runs them with no build step |
| `public/icon.png` | The app icon (approved Nevermore symbol, decision 104); all icon sizes are generated from it at build time (`pwa-assets.config.ts`). It must stay in `public/`, because the generator writes the sizes next to it, and it is left out of the offline copy (`globIgnores` in `vite.config.ts`) because no page uses it |

Tests sit next to the file they test: `item.ts` is tested by `item.test.ts`.

## Code style

- TypeScript with `strict`. No `any`.
- Comments explain *why*, in plain words, for a non-technical reader where possible.
- Screens get their data through props (for example `db`, `confirm`), so tests can pass stand-ins.
- Colours, fonts, spacing and timing come only from `tokens.css`.
