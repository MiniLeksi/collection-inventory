# ADR 0004: One installable web app for Windows and iPhone

- Status: accepted
- Date: 2026-12-15

## Context

Windows is the main platform and the iPhone is required. The owner has no Mac. Each device must work offline. Research and sources are in [research/2026-12-15-tech-options.md](../research/2026-12-15-tech-options.md).

## Options considered

- **Native iPhone app** (Swift, Tauri for iOS, Flutter, React Native): installing on an iPhone needs a Mac with Xcode, or $99/year. Rejected.
- **Laptop as a server, opened in the phone's browser:** the phone only works near a running laptop, so it fails in shops. Rejected.
- **Two separate apps that sync when both run:** two codebases, and the iPhone side has the same Mac problem. Rejected.
- **One installable web app (PWA):** one codebase hosted free on GitHub Pages over HTTPS. Installed from Edge on Windows, it gets its own window and Start-menu icon. Added to the iPhone Home Screen, it gets its own icon, runs full screen and works offline.

## Decision

Build one installable web app with React, TypeScript and Vite, hosted on GitHub Pages from this repo. Data lives on each device in IndexedDB (Dexie.js) and is never part of the hosted files.

## Consequences

- The app's code is public; the collection is not. It lives on the devices and in the owner's Dropbox (ADR 0005).
- The iPhone may clear web storage under pressure. The app asks for persistent storage, and sync restores the data from Dropbox if it is lost.
- Updates arrive automatically when the app is next opened online.
- A Windows installer (Tauri, as in spotify-theme-studio) can wrap the same app later if the Edge install feels too "web". Logged as a later idea, not v1.
