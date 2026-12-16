# Research: how to build it (2026-12-15)

The tech choices for the decisions in ADR 0004 to 0006, with sources. Facts were checked on 2026-12-15. Where sources disagreed, that is noted; recheck before relying on exact numbers.

## Hard constraints

- Windows is the main platform. The iPhone is required (decision 2) and can edit (decision 10).
- The owner has a Windows PC and **no Mac**.
- Each device keeps a full offline copy. Changes sync through a private online account (ADR 0003).
- Free for about 1000 items plus photos, with full export and no lock-in.
- The owner's other app (spotify-theme-studio) uses React 19, TypeScript, Vite, Vitest and Playwright, so the owner's projects already know this toolset.

## Platform: how the app reaches Windows and iPhone

| Option | Strength | Killer risk | Verdict |
|---|---|---|---|
| Native iPhone app (Swift, Tauri iOS, Flutter, React Native) | Full phone features | Building and installing on iPhone needs a Mac with Xcode; a free Apple ID install expires after 7 days; distribution costs $99/year | **Rejected**: no Mac |
| Laptop as a server, opened in a browser | One copy of data, simple | Phone needs the laptop on and nearby; useless in shops | **Rejected**: fails the shop moment |
| Two native apps that sync when both run | Fast native feel | Two codebases; iPhone part has the Mac problem | **Rejected** |
| **One installable web app (PWA)** hosted on GitHub Pages; installed from Edge on Windows (own window, Start-menu icon) and added to the iPhone Home Screen | One codebase, free HTTPS hosting, offline, no Mac needed, auto-updates | iPhone web storage can be evicted; mitigated because the online copy restores it | **Chosen** |

iPhone storage: WebKit gives Home Screen web apps the same storage quota as Safari and may grant persistent storage based on heuristics, for example when the site is opened as a Home Screen web app. Sites that are not installed lose storage after 7 days without use. The app calls `navigator.storage.persist()`, and sync restores anything lost. Sources: [WebKit storage policy](https://webkit.org/?p=14403), [Apple forum thread](https://developer.apple.com/forums/thread/710157), [Habr 2026](https://habr.com/en/articles/989862).

## Sync: where the private online copy lives

| Option | Strength | Killer risk | Verdict |
|---|---|---|---|
| Supabase free | Real database and auth | Free projects **pause after about a week of low activity**, so sync silently stops after a quiet week; 1 GB of file storage. [docs](https://supabase.com/docs/guides/platform/free-project-pausing) | Rejected |
| Firebase (Firestore + Storage) | Built-in offline sync | Cloud Storage needs the **Blaze plan with a billing account** since 2024. [FAQ](https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024) | Rejected |
| Dexie Cloud | Made for offline-first IndexedDB apps | Free plan has **100 MB** storage, too small for photos. [pricing](https://dexie.org/cloud/pricing) | Rejected |
| OneDrive (Microsoft Graph) | Owner likely has it; 5 GB | Browser-app refresh tokens last a **fixed 24 h**, and Safari blocks silent renewal, so a **daily sign-in** on the iPhone. [Microsoft docs](https://learn.microsoft.com/en-us/entra/msal/javascript/browser/token-lifetimes) | Rejected |
| Google Drive | 15 GB | Browser apps get no refresh token, so sign-in popups recur | Rejected |
| **Dropbox, App Folder** | Browser sign-in with PKCE gives a **long-lived refresh token** that needs no secret ([Dropbox](https://dropbox.tech/developers/now-available--scoped-apps-and-enhanced-permissions), [forum](https://www.dropboxforum.com/discussions/101000014/using-refresh-token-without-client-secret/584036)); the app sees only its own folder; data stays plain files in the owner's own account | Free Basic plan is **2 GB** ([Dropbox](https://help.dropbox.com/storage-space/over-quota)); third-party sites report a **3-device limit** for the Dropbox apps (not confirmed for API access) | **Chosen** |

Space check: 1000 items × 2 photos × about 250 KB (compressed to 1600 px) plus thumbnails is about 0.6 GB, so it fits in 2 GB.

**To verify in the first sync slice:** API sign-in on the iPhone Home Screen app and on Edge does not count against the 3-device limit, and the refresh token survives restarts on both.

## Other choices (cheap to change)

- **UI:** React + TypeScript + Vite, the same as the owner's other app.
- **Local database:** IndexedDB through the open-source Dexie.js library (not Dexie Cloud). Photos are stored as Blobs.
- **Fuzzy search:** our own small function (normalize, then a similarity score), under 200 lines and fully tested. It doesn't need a library at under 1000 items.
- **Tests:** Vitest (unit), Testing Library (screens), Playwright (end to end, including a phone-sized viewport), and a fake Dropbox for sync tests.
- **Sounds and effects:** synthesized with Web Audio like the other app, so there are no sound files or licences.
