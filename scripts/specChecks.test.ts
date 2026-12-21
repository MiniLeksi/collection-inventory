// @vitest-environment node
// Every check in the spec has a test (package P14): each rule's id in docs/reference/spec.md (F14, RD3, DP5…) is
// named by at least one test, or by the checker written for the tests (src/room/reference/). A range such as
// "DE1 to DE7" names each one in it. A new rule with no test fails here, with its id.
import { globSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** The ids of the spec's rules: the first cell of a table row, such as F14 or HA6. */
export function specIds(spec: string): string[] {
  return spec.split('\n').flatMap((line) => line.match(/^\|\s*([A-Z]{1,3}\d{1,2})\s*\|/)?.[1] ?? []);
}

/** Every id a text names, one by one or as a range ("R1 to R10", "M9-M12", "DE1–DE7"). */
export function namedIn(text: string): Set<string> {
  const named = new Set<string>();
  for (const m of text.matchAll(/(?<![A-Za-z0-9-])([A-Z]{1,3})(\d{1,2})(?:\s*(?:to|-|–)\s*\1?(\d{1,2}))?(?![0-9a-z])/g)) {
    const [from, to] = [Number(m[2]), Number(m[3] ?? m[2])];
    for (let n = from; n <= Math.min(to, from + 40); n++) named.add(`${m[1]}${n}`);
  }
  return named;
}

const TESTS = ['src/**/*.test.ts', 'src/**/*.test.tsx', 'e2e/**/*.spec.ts', 'scripts/*.test.ts', 'src/room/reference/*.ts'];

describe('every check in the spec has a test', () => {
  it('reads ids, ranges and leaves out longer words', () => {
    expect(specIds('| F14 | Duplicate warning | x |\n| # | Rule |\n|---|\n| DP5 | Forget | y |')).toEqual(['F14', 'DP5']);
    expect([...namedIn('it("R1 to R4: x"); // HA1 to HA7, M9-M10, DE1–DE3; P10a, B-033, CR8 and CR10x')].sort()).toEqual(
      ['CR8', 'DE1', 'DE2', 'DE3', 'HA1', 'HA2', 'HA3', 'HA4', 'HA5', 'HA6', 'HA7', 'M10', 'M9', 'R1', 'R2', 'R3', 'R4'].sort(),
    );
  });

  it('no rule of the spec is left without a test that names it', () => {
    const named = new Set(TESTS.flatMap((g) => globSync(g)).flatMap((f) => [...namedIn(readFileSync(f, 'utf8'))]));
    const ids = specIds(readFileSync('docs/reference/spec.md', 'utf8'));
    expect(ids.length).toBeGreaterThan(150);
    expect(ids.filter((id) => !named.has(id))).toEqual([]);
  });
});
