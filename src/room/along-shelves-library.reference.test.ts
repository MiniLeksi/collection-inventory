// @vitest-environment node
// New wall shelves until the wall is full, then plinths, in the Library, give exactly what the approved prototype gives
// (package P4b stage 4b; along.reference.test.ts has the rest). A file of its own: it is one of the slowest tests, and
// the GitHub checks split the unit tests by file over several machines (decision 173).
import { expect, it } from 'vitest';
import { shelvesUntilFull } from './reference/wallcuts';

it('new wall shelves until the wall is full, then plinths, in the Library', { timeout: 300_000 }, async () => {
  expect(await shelvesUntilFull('lib')).toContain('No free wall for another shelf. Move one, or add a bookcase.');
});
