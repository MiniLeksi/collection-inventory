# How to build a feature or fix a bug

For whoever writes code in this repo. Commands and the folder layout are in [../reference/development.md](../reference/development.md).

## Steps

1. Write the tests from the spec's check (Given / when / then) and run them: they must fail (red).
2. Write the smallest code that makes them pass (green).
3. Run `npm run check` (types, lint, tests) and `npm run build`, then run the app in a browser at laptop and phone size. Lint warnings that are not yours stay; yours are fixed.
4. Update the docs (status, decisions, requests), run `npm run scan:secrets`, commit with both co-author lines, and push.

## When it is a bug

Add the bug to the bug list ([../project/bugs.md](../project/bugs.md)) and write a regression test before fixing it. Confirm red, green, red, green: undo the fix on a copy, never by stashing files.
