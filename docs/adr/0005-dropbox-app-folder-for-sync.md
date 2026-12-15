# ADR 0005: Sync through the owner's Dropbox (App Folder)

- Status: accepted. Sign-in and file storage verified against the owner's real Dropbox on 2026-12-15 (slice 3b). Still to verify on the owner's iPhone and laptop: the code sign-in in the Home Screen app, and the device limit
- Date: 2026-12-15

## Context

ADR 0003 requires a private online account: free for about 1000 items plus photos, exportable, and with no lock-in. The app is a web app on both devices (ADR 0004), so sign-in must keep working inside Safari on the iPhone without daily logins.

## Options considered

All details and sources are in [research/2026-12-15-tech-options.md](../research/2026-12-15-tech-options.md).

- **Supabase:** free projects pause after about a week of low activity. Rejected.
- **Firebase:** photo storage needs a billing account. Rejected.
- **Dexie Cloud:** 100 MB free, too small for photos. Rejected.
- **OneDrive:** sign-in in a web app expires every 24 h and Safari blocks silent renewal. Rejected.
- **Google Drive:** web apps get no long-lived sign-in. Rejected.
- **Dropbox App Folder:** PKCE sign-in gives a long-lived refresh token with no secret. The app only sees its own folder, and the free plan has 2 GB.

## Decision

Sync through a Dropbox App Folder in the owner's own free Dropbox account. The data is stored as plain files: JSON change files plus photo files.

## Consequences

- The owner needs a free Dropbox account and signs in once per device. The owner creates the account and does the sign-in, never Claude.
- **No lock-in:** everything is readable files in the owner's account, and the app also has an Export button.
- Photos are compressed on the device (1600 px long side plus a small thumbnail) to stay well under 2 GB.
- **Risk:** third-party sites report a 3-device limit on free Dropbox. This is expected to apply to the Dropbox apps, not to API sign-ins. The first sync slice tests this on the real iPhone and Windows.
- If Dropbox fails the spike, the fallback is the "only my devices" sync (ADR 0003, option 1). The owner will be asked first.
