# ADR 0003: Sync through a private online account

- Status: accepted (the provider is chosen in step 2 tech research)
- Date: 2026-12-15

## Context

The laptop and the phone can both change the collection (decision 10), so they have to exchange changes. Duplicate buys happen in shops, often with weak signal, so the phone must work offline.

## Options considered

- **Only the owner's devices:** each device keeps a full copy, and they swap changes on the home Wi-Fi when the laptop app runs. It's free, needs no account and is fully private. But the copies drift apart while the laptop is off.
- **Plus a private online account:** each device keeps a full offline copy, and changes sync through an online storage space that only the owner can access. Sync works from anywhere and gives an off-site backup. Downsides: it depends on an outside service, needs an account, free plans can change, and photos sit on someone else's servers.

## Decision

Use the private online account. The owner chose it after seeing both options.

## Consequences

- **Offline first:** every device reads and writes its own copy, and sync runs in the background when there is a connection. The app must never need the internet to look something up.
- **Merging:** changes from both devices are merged. When the same field of the same item was changed on both devices before a sync, the rule must be predictable and covered by tests (to be fixed in the spec).
- **Access:** only the owner's account can read or write. Secrets and keys never go into the public repo.
- **Provider requirements for step 2:** a free plan that covers about 1000 items plus their photos; a way to export everything; no lock-in, meaning the app keeps working from its local copy if the service disappears.
- **Backups:** the automatic local backup copy (decision 8) stays, so the online account is never the only copy.
- **Privacy:** photos are stored online. The owner accepted this.
