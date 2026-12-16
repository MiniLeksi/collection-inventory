# Collection Inventory ("Shelf.")

An app to track the manga, CDs, figures, Funko Pops and books I own and want, so I never buy the same thing twice. It runs on Windows and works on the phone for quick checks in shops.

**Use it:** **https://minileksi.github.io/collection-inventory/**. Install it on Windows or iPhone with [docs/how-to/install.md](docs/how-to/install.md).

**Status:** every build slice is done, including Dropbox sync. You can add manga, CDs, figures, Funko Pops and books with photos, edit and delete them (with Undo), keep a wishlist, search with typos, filter, see each series together with its missing volumes, export or import a backup file (weekly backups to a folder on the laptop), and make it yours with seven themes, fonts, zoom, a background picture and fun effects. The app installs and works offline, and keeps the laptop and the phone in step through your own Dropbox. The final whole-app check passed; what is still missing or waiting for you to try is in [docs/whats-missing.md](docs/whats-missing.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer. Then, in this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173 in your browser.

To run the automated tests: `npm test` (unit tests) or `npm run check:all` (everything, including the browser tests). All commands are listed in [docs/standards/development.md](docs/standards/development.md).

## Keyboard shortcuts

| Key | What it does |
|---|---|
| `Ctrl` `+` / `Ctrl` `-` / `Ctrl` `0` | Bigger, smaller, normal size |
| `Esc` | Closes the open panel |

The room prototype has more, such as `Ctrl` `Z` and `Ctrl` `Y` for undo and redo. All of them: [docs/reference/keyboard-shortcuts.md](docs/reference/keyboard-shortcuts.md).

## Where things are explained

- What the app does: [docs/spec.md](docs/spec.md). How it looks: [docs/design.md](docs/design.md)
- How decisions were made: [docs/decisions.md](docs/decisions.md) and [docs/adr/](docs/adr/)
- Bugs found and fixed: [docs/bugs.md](docs/bugs.md)
- What is missing: [docs/whats-missing.md](docs/whats-missing.md)
- The original brief: [docs/original-brief.md](docs/original-brief.md)
