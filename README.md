<p align="center"><img src="docs/reference/brand/banner-nevermore.png" alt="Nevermore: never buy the same thing twice. Manga, books, CDs, figures." width="100%"></p>

# Nevermore

Collection Inventory, now called **Nevermore** (until December 2026: Shelf). An app to track the manga, CDs, figures, Funko Pops and books I own and want, so I never buy the same thing twice. It runs on Windows and works on the phone for quick checks in shops.

**Use it:** **https://minileksi.github.io/collection-inventory/**. Install it on Windows or iPhone with [docs/how-to/install.md](docs/how-to/install.md).

**Status:** every build slice is done, including Dropbox sync. You can add manga, CDs, figures, Funko Pops and books with photos, edit and delete them (with Undo), keep a wishlist, search with typos, filter, see each series together with its missing volumes, export or import a backup file (weekly backups to a folder on the laptop), and make it yours with seven themes, fonts, zoom, a background picture and fun effects. The app installs and works offline, and keeps the laptop and the phone in step through your own Dropbox. The final whole-app check passed; what is still missing or waiting for you to try is in [docs/project/whats-missing.md](docs/project/whats-missing.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer. Then, in this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173 in your browser.

To run the automated tests: `npm test` (unit tests) or `npm run check:all` (everything, including the browser tests). All commands are listed in [docs/reference/development.md](docs/reference/development.md).

## Keyboard shortcuts

| Key | What it does |
|---|---|
| `Ctrl` `+` / `Ctrl` `-` / `Ctrl` `0` | Bigger, smaller, normal size |
| `Esc` | Closes the open panel |

The room prototype has more, such as `Ctrl` `Z` and `Ctrl` `Y` for undo and redo. All of them: [docs/reference/keyboard-shortcuts.md](docs/reference/keyboard-shortcuts.md).

## Where things are explained

All docs, sorted by what you want to do: [docs/README.md](docs/README.md).

- What the app does: [docs/reference/spec.md](docs/reference/spec.md). How it looks: [docs/reference/design.md](docs/reference/design.md)
- How decisions were made: [docs/project/decisions.md](docs/project/decisions.md) and [docs/explanation/adr/](docs/explanation/adr/)
- Bugs found and fixed: [docs/project/bugs.md](docs/project/bugs.md)
- What is missing: [docs/project/whats-missing.md](docs/project/whats-missing.md)
- The original brief: [docs/project/original-brief.md](docs/project/original-brief.md)
