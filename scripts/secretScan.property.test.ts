// Random "promise" tests for the secret scan (spec G3 and G6, principles section 1, point 3).
// fast-check makes thousands of random lines; when one breaks a promise it prints the seed and the shortest
// failing line, so the failure can be replayed. This file is also the working example of fast-check for later packages.
// TRAP: in fast-check 5, `fc.assert` always returns a promise. Every test must be `async` and `await` it; without
// the await a failing property shows up only as a stray background error and the test still reads as passed.
import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { findSecretsInDiff, findSecretsInLines } from './secretScan.mjs';

const NAMES = ['api' + '_key', 'sec' + 'ret', 'tok' + 'en', 'pass' + 'word'];
const RUNS = 2_000;

/** A value that looks like a key: 20 to 60 letters and digits, with at least one digit. */
const realLookingValue = fc
  .stringMatching(/^[A-Za-z0-9]{19,59}$/)
  .map((letters) => `${letters}7`);

describe('G3 secret scan: promises that hold for any input', () => {
  it('never crashes, whatever the line says', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 500 }), (text) => {
        findSecretsInLines([{ file: 'x.ts', line: 1, text }]);
      }),
      { numRuns: RUNS },
    );
  });

  it('never crashes on any text given as a diff', async () => {
    await fc.assert(
      fc.property(fc.string({ unit: 'binary', maxLength: 1_000 }), (diff) => {
        findSecretsInDiff(diff);
      }),
      { numRuns: RUNS },
    );
  });

  it('always reports a secret name followed by a real-looking quoted value, and never shows the value', async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...NAMES), realLookingValue, fc.constantFrom('=', ':', ' = ', ': '), (name, value, sign) => {
        const hits = findSecretsInLines([{ file: 'x.ts', line: 1, text: `${name}${sign}"${value}"` }]);
        expect(hits).toHaveLength(1);
        expect(hits[0]?.preview).not.toContain(value);
      }),
      { numRuns: RUNS },
    );
  });

  it('never reports a line that has no secret name and no bearer header', async () => {
    const plain = fc.string({ maxLength: 200 }).filter((text) => !/api|secret|token|password|bearer/i.test(text));
    await fc.assert(
      fc.property(plain, (text) => {
        expect(findSecretsInLines([{ file: 'x.ts', line: 1, text }])).toEqual([]);
      }),
      { numRuns: RUNS },
    );
  });

  it('gives the same answer for a line alone and for the same line inside a diff', async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...NAMES), realLookingValue, fc.nat({ max: 5_000 }), (name, value, start) => {
        const text = `${name} = "${value}"`;
        const diff = ['--- a/x.ts', '+++ b/x.ts', `@@ -0,0 +${start + 1},1 @@`, `+${text}`].join('\n');
        expect(findSecretsInDiff(diff)).toEqual(findSecretsInLines([{ file: 'x.ts', line: start + 1, text }]));
      }),
      { numRuns: RUNS },
    );
  });
});
