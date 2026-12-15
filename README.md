# Collection Inventory ("Shelf.")

An app to track the manga, CDs, figures, Funko Pops and books I own and want, so I never buy the same thing twice. It runs on Windows and works on the phone for quick checks in shops.

**Status:** build slice 1 of 7 is done. You can add, list and delete manga on one device. Next: installing it on Windows and the iPhone. See [docs/status.md](docs/status.md).

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer. Then, in this folder:

```powershell
npm install
```

```powershell
npm run dev
```

Open http://localhost:5173 in your browser.

To run the automated tests: `npm test`. All commands are listed in [docs/standards/development.md](docs/standards/development.md).

## Where things are explained

- What the app does: [docs/spec.md](docs/spec.md). How it looks: [docs/design.md](docs/design.md)
- How decisions were made: [docs/decisions.md](docs/decisions.md) and [docs/adr/](docs/adr/)
- Bugs found and fixed: [docs/bugs.md](docs/bugs.md)
- The original brief: [docs/original-brief.md](docs/original-brief.md)
