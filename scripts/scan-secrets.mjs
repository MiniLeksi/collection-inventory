// Command: npm run scan:secrets [-- <base> | --all]   (spec G3 and G4, decision 114)
// Looks at the lines added since <base> (default origin/main) and fails if one looks like a key or password.
// --all (or an unknown base, as on a first push) looks at every file in the repo instead.
// Only this file touches git and the disk; the rules live in secretScan.mjs.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { addedLinesOfDiff, findSecretsInLines } from './secretScan.mjs';

const DEFAULT_BASE = 'origin/main';
const MAX_FILE_BYTES = 2_000_000; // bigger files are pictures or data, not code
const MAX_GIT_OUTPUT_BYTES = 256 * 1024 * 1024;

function git(...args) {
  return execFileSync('git', ['-c', 'core.quotepath=off', ...args], {
    encoding: 'utf8',
    maxBuffer: MAX_GIT_OUTPUT_BYTES,
  });
}

function baseExists(base) {
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
    return true;
  } catch {
    return false;
  }
}

/** Every line of every tracked text file, as if it had all just been added. */
function everyLineInRepo() {
  const lines = [];
  for (const file of git('ls-files', '-z').split('\0').filter(Boolean)) {
    const bytes = readFileSync(file);
    if (bytes.length > MAX_FILE_BYTES || bytes.includes(0)) continue; // a picture or other binary file
    bytes
      .toString('utf8')
      .split(/\r?\n/)
      .forEach((text, index) => lines.push({ file, line: index + 1, text }));
  }
  return lines;
}

function linesToScan(argument) {
  if (argument === '--all') return { lines: everyLineInRepo(), what: 'every file' };
  const base = argument ?? DEFAULT_BASE;
  if (!baseExists(base)) {
    console.warn(`Secret scan: "${base}" is not known here, so every file is scanned instead.`);
    return { lines: everyLineInRepo(), what: 'every file' };
  }
  const diff = git('diff', '--unified=0', '--no-color', '--no-ext-diff', base, '--', '.');
  return { lines: addedLinesOfDiff(diff), what: `the lines added since ${base}` };
}

const { lines, what } = linesToScan(process.argv[2]);
const hits = findSecretsInLines(lines);
if (hits.length === 0) {
  console.log(`Secret scan: nothing found in ${what}.`);
} else {
  console.error(`Secret scan: ${hits.length} line(s) in ${what} look like a key or password. This repo is public.`);
  for (const hit of hits) console.error(`  ${hit.file}:${hit.line}  ${hit.preview}`);
  console.error('Remove the value (keep it out of the repo) and scan again. A real key that was pushed must be replaced.');
  process.exitCode = 1;
}
