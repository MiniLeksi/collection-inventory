# CLAUDE.md: router

This file is a router, not a manual. It points to the file that holds each rule or piece of knowledge. Keep it short. When a new standard or how-to is agreed, write it in its own file under `docs/` and add one line here.

## Project in one line

Collection Inventory: an app to track the manga, CDs, figures, Funko Pops and books the owner has and wants, so they never buy the same thing twice. The owner is non-technical: never ask them stack or framework questions. Decide, record the decision, and explain it in plain words.

## Where things are

**New here (person or agent)? Read [docs/project/handoff.md](docs/project/handoff.md) first.**

| Need | File |
|---|---|
| Handoff: where it stands, what to read, the traps | [docs/project/handoff.md](docs/project/handoff.md) |
| How code is written and proven (SOLID, limits, edge cases, prove it) | [docs/reference/engineering-principles.md](docs/reference/engineering-principles.md) |
| Plan for bringing the approved design into the app (short, for people) | [docs/project/plan-round-4-into-app.md](docs/project/plan-round-4-into-app.md) |
| Implementation plan for agents: setup, packages, models, tests, publishing, progress | [docs/project/implementation-plan.md](docs/project/implementation-plan.md) |
| Map of all docs (Diátaxis: how-to, reference, explanation, project records) | [docs/README.md](docs/README.md) |
| Original brief from the owner (source of truth for intent) | [docs/project/original-brief.md](docs/project/original-brief.md) |
| Product spec (features, checks, restrictions, build order) | [docs/reference/spec.md](docs/reference/spec.md) |
| Design (screens, flow, states, tokens, themes) | [docs/reference/design.md](docs/reference/design.md) |
| Tech research with sources | [docs/explanation/research/](docs/explanation/research/) |
| Look-and-feel prototypes (canvas sources) | [prototypes/README.md](prototypes/README.md) |
| Commands, folder layout, code style | [docs/reference/development.md](docs/reference/development.md) |
| How to build a feature or fix a bug | [docs/how-to/build-a-feature.md](docs/how-to/build-a-feature.md) |
| App icon, banners, brand colours (approved pictures live here, not in a cache) | [docs/reference/brand/README.md](docs/reference/brand/README.md) |
| Bugs found, causes, fixes and their regression tests | [docs/project/bugs.md](docs/project/bugs.md) |
| What was tried to break the app (P14) and what it found | [docs/project/adversarial-pass.md](docs/project/adversarial-pass.md) |
| How the owner installs the app (Windows, iPhone) and checks offline | [docs/how-to/install.md](docs/how-to/install.md) |
| Where each of the prototype's own room tests went | [docs/reference/room-tests-map.md](docs/reference/room-tests-map.md) |
| Every keyboard shortcut, in the app and in the prototype | [docs/reference/keyboard-shortcuts.md](docs/reference/keyboard-shortcuts.md) |
| One-line log of every important choice | [docs/project/decisions.md](docs/project/decisions.md) |
| Tradeoffs, one decision per file (ADR) | [docs/explanation/adr/](docs/explanation/adr/) |
| Everything the owner asked or wished for | [docs/project/requests.md](docs/project/requests.md) |
| Domain words and what they mean | [docs/reference/glossary.md](docs/reference/glossary.md) |
| Where the project stands and what comes next | [docs/project/status.md](docs/project/status.md) |
| What is not built, not yet tried, or rough | [docs/project/whats-missing.md](docs/project/whats-missing.md) |

## Working rules (from the brief)

- Spec first. If the plan changes, update the spec, then the code.
- One feature at a time, thinnest end-to-end slice first. Run and test it before the next one.
- Bugs get a regression test: red, green, red, green.
- Say "done" only after running it and showing the result.
- Prove it, never assume it: list the edge cases first, see every test fail before it passes, and follow [the engineering principles](docs/reference/engineering-principles.md).
- The repo is public: no secrets, ever; only services that need no key. Run `npm run scan:secrets` before every push (CI runs it too).
- Unclear and important: ask the owner. Minor: choose, and mark it `ASSUMPTION` in `docs/project/decisions.md`.
- Log every owner question or wish in `docs/project/requests.md`.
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
