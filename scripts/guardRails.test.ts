// @vitest-environment node
// The guard rails (package P0, spec G1, G2, G4 and G5), checked on the real tools and files: the lint limits on a
// file written for the test, the order of the check, and where the GitHub run scans and adds up coverage.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';

const folder = mkdtempSync(join(tmpdir(), 'guard-'));
afterAll(() => rmSync(folder, { recursive: true, force: true }));

/** oxlint with the project's own settings on one file: its exit code and what it printed. */
function lint(name: string, code: string): { failed: boolean; out: string } {
  const file = join(folder, name);
  writeFileSync(file, code);
  const run = spawnSync(process.execPath, ['node_modules/oxlint/bin/oxlint', '-c', '.oxlintrc.json', file], { encoding: 'utf8' });
  return { failed: run.status !== 0, out: `${run.stdout}${run.stderr}` };
}

const lines = (n: number) => Array.from({ length: n }, (_, i) => `  total += ${i};`).join('\n');

describe('G1, G2: the lint limits', () => {
  it('a long function, deep nesting, many parameters and a high complexity are each named, as warnings that do not fail', () => {
    const code = [
      `export function long(a: number, b: number, c: number, d: number): number {`,
      `  let total = a + b + c + d;`,
      lines(42),
      `  if (a) { if (b) { if (c) { if (d) { total += 1; } } } }`,
      ...Array.from({ length: 10 }, (_, i) => `  if (total === ${i}) total += 1;`),
      `  return total;`,
      `}`,
    ].join('\n');
    const { failed, out } = lint('long.ts', code);
    expect(failed).toBe(false);
    for (const rule of ['max-lines-per-function', 'max-depth', 'max-params', 'complexity']) expect(out).toContain(rule);
  });

  it('a file over 300 lines is named', () => {
    const code = `let total = 0;\n${Array.from({ length: 305 }, (_, i) => `total += ${i};`).join('\n')}\nexport { total };\n`;
    expect(lint('big.ts', code).out).toContain('max-lines');
  });

  it('the type any is an error, which fails', () => {
    const { failed, out } = lint('any.ts', 'export const x: any = 1;\n');
    expect(failed).toBe(true);
    expect(out).toContain('no-explicit-any');
  });

  it('the check runs the types, then the lint, then the unit tests, and stops at the first that fails', () => {
    const scripts = JSON.parse(readFileSync('package.json', 'utf8')).scripts as Record<string, string>;
    expect(scripts.check).toBe('npm run typecheck && npm run lint && npm test');
  });
});

describe('G4, G5: the GitHub run', () => {
  const run = readFileSync('.github/workflows/deploy.yml', 'utf8');

  it('G4: the secret scan runs in the checks, and nothing is published unless the checks passed', () => {
    const checks = run.slice(run.indexOf('\n  checks:'), run.indexOf('\n  unit:'));
    expect(checks).toContain('scripts/scan-secrets.mjs');
    const publish = run.slice(run.indexOf('\n  publish:'));
    expect(publish).toMatch(/needs: \[[^\]]*\bchecks\b/);
  });

  it('G5: the coverage of the parts is added up, the summary shown on the run, and src/room/ must stay at 90 %', () => {
    expect(run).toContain('vitest run --merge-reports --coverage');
    expect(run).toContain('coverage-summary.mjs >> "$GITHUB_STEP_SUMMARY"');
    expect(readFileSync('vite.config.ts', 'utf8')).toContain("'src/room/**': { lines: 90, functions: 90, branches: 90, statements: 90 }");
  });
});
