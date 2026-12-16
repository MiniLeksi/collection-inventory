# CLAUDE.md: router

This file is a router, not a manual. It points to the file that holds each rule or piece of knowledge. Keep it short. When a new standard or how-to is agreed, write it in its own file under `docs/` and add one line here.

## Project in one line

Collection Inventory: an app to track the manga, CDs, figures, Funko Pops and books the owner has and wants, so they never buy the same thing twice. The owner is non-technical: never ask them stack or framework questions. Decide, record the decision, and explain it in plain words.

## Where things are

| Need | File |
|---|---|
| Original brief from the owner (source of truth for intent) | [docs/original-brief.md](docs/original-brief.md) |
| Product spec (features, checks, restrictions, build order) | [docs/spec.md](docs/spec.md) |
| Design (screens, flow, states, tokens, themes) | [docs/design.md](docs/design.md) |
| Tech research with sources | [docs/research/](docs/research/) |
| Look-and-feel prototypes (canvas sources) | [prototypes/README.md](prototypes/README.md) |
| Commands, folder layout, how to build a feature, code style | [docs/standards/development.md](docs/standards/development.md) |
| Bugs found, causes, fixes and their regression tests | [docs/bugs.md](docs/bugs.md) |
| How the owner installs the app (Windows, iPhone) and checks offline | [docs/how-to/install.md](docs/how-to/install.md) |
| Every keyboard shortcut, in the app and in the prototype | [docs/reference/keyboard-shortcuts.md](docs/reference/keyboard-shortcuts.md) |
| One-line log of every important choice | [docs/decisions.md](docs/decisions.md) |
| Tradeoffs, one decision per file (ADR) | [docs/adr/](docs/adr/) |
| Everything the owner asked or wished for | [docs/requests.md](docs/requests.md) |
| Domain words and what they mean | [docs/glossary.md](docs/glossary.md) |
| Where the project stands and what comes next | [docs/status.md](docs/status.md) |
| What is not built, not yet tried, or rough | [docs/whats-missing.md](docs/whats-missing.md) |

## Working rules (from the brief)

- Spec first. If the plan changes, update the spec, then the code.
- One feature at a time, thinnest end-to-end slice first. Run and test it before the next one.
- Bugs get a regression test: red, green, red, green.
- Say "done" only after running it and showing the result.
- Unclear and important: ask the owner. Minor: choose, and mark it `ASSUMPTION` in `docs/decisions.md`.
- Log every owner question or wish in `docs/requests.md`.
- Write documentation as you go, without being asked.
- The collection's data and the owner's photos never go into this public repo (see `.gitignore`). The only exception is the sample pictures in `prototypes/round-4/pictures/` (decision 75).

## Commits (mandatory, copied from the brief)

Every commit must credit Stefan Marinkov as co-author. End every commit message with this exact line, with an empty line above it:

```text
Co-authored-by: Stefan Marinkov <85111694+StefanMarinkov05@users.noreply.github.com>
```

Always commit with the trailer flag so the line is never forgotten:

```bash
git commit -m "Your message" --trailer "Co-authored-by: Stefan Marinkov <85111694+StefanMarinkov05@users.noreply.github.com>"
```

- This applies to every commit: the first one, fixes, docs, merge and squash commits, and commits made by subagents.
- Before each push, check that no new commit is missing the line:

```bash
git log origin/main..HEAD --format='%H %s' --invert-grep --grep='Co-authored-by: Stefan Marinkov'
```

  The command must print nothing. If it prints a commit, fix it before pushing.
- Commit and push on your own; the owner does not need to ask.
