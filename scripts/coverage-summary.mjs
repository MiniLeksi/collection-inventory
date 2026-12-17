// Prints the unit test coverage as a small table (spec G5). CI appends it to the run's page ($GITHUB_STEP_SUMMARY).
// Reads the file `npm run coverage` writes; says so plainly when that file is missing.
import { existsSync, readFileSync } from 'node:fs';

const SUMMARY_FILE = 'coverage/coverage-summary.json';
const KINDS = ['statements', 'branches', 'functions', 'lines'];

if (!existsSync(SUMMARY_FILE)) {
  console.error(`No ${SUMMARY_FILE}: run "npm run coverage" first.`);
  process.exit(1);
}
const { total } = JSON.parse(readFileSync(SUMMARY_FILE, 'utf8'));
console.log('### Unit test coverage\n');
console.log(`| ${KINDS.map((kind) => kind[0].toUpperCase() + kind.slice(1)).join(' | ')} |`);
console.log(`|${KINDS.map(() => '---').join('|')}|`);
console.log(`| ${KINDS.map((kind) => `${total[kind].pct} %`).join(' | ')} |`);
