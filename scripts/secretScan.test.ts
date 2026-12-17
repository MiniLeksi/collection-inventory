// Tests for the secret scan (spec G3, decision 114). The fake secrets are built from pieces, so this file
// never contains a line the scan itself would flag.
import { describe, expect, it } from 'vitest';
import { findSecretsInDiff, findSecretsInLines } from './secretScan.mjs';

const KEY = 'api' + '_key';
const SECRET = 'sec' + 'ret';
const TOKEN = 'tok' + 'en';
const PASSWORD = 'pass' + 'word';
const REAL_VALUE = 'a1b2c3d4e5f6g7h8i9j0';

/** Wraps lines into a one-file diff that adds them, starting at line `start`. */
function diffAdding(file: string, lines: string[], start = 1): string {
  return [
    `diff --git a/${file} b/${file}`,
    `--- a/${file}`,
    `+++ b/${file}`,
    `@@ -0,0 +${start},${lines.length} @@`,
    ...lines.map((line) => `+${line}`),
    '',
  ].join('\n');
}

function scanOne(line: string) {
  return findSecretsInLines([{ file: 'x.ts', line: 1, text: line }]);
}

describe('G3 secret scan: what it reports', () => {
  it('reports a quoted api key with a real-looking value', () => {
    const hits = scanOne(`const ${KEY} = "${REAL_VALUE}";`);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ file: 'x.ts', line: 1, name: KEY });
  });

  it.each([SECRET, TOKEN, PASSWORD])('reports a quoted %s in object style', (name) => {
    expect(scanOne(`  ${name}: '${REAL_VALUE}',`)).toHaveLength(1);
  });

  it('reports names with a prefix, such as access_token and DROPBOX_SECRET', () => {
    expect(scanOne(`access_${TOKEN}="${REAL_VALUE}"`)).toHaveLength(1);
    expect(scanOne(`DROPBOX_${SECRET.toUpperCase()}: ${REAL_VALUE}`)).toHaveLength(1);
  });

  it('is not fooled by upper case or spaces around the sign', () => {
    expect(scanOne(`${KEY.toUpperCase()}   =   '${REAL_VALUE}'`)).toHaveLength(1);
  });

  it('reports an unquoted long key, as in a .env or yaml file', () => {
    expect(scanOne(`${TOKEN}=${REAL_VALUE}`)).toHaveLength(1);
  });

  it('reports a bearer header with a long value', () => {
    expect(scanOne(`headers: { Authorization: 'Bearer ${REAL_VALUE}' }`)).toHaveLength(1);
  });

  it('never prints the whole secret, only a short hint', () => {
    const [hit] = scanOne(`${KEY} = "${REAL_VALUE}"`);
    expect(hit?.preview).not.toContain(REAL_VALUE);
  });
});

describe('G3 secret scan: what it lets through', () => {
  it('lets the public Dropbox app key through', () => {
    expect(scanOne(`const DROPBOX_${KEY.toUpperCase()} = 'kjk37oeuikny6e8';`)).toEqual([]);
  });

  it.each(['', '...', 'xxxxxxxxxx', '<your key here>', '${SOME_VARIABLE}', 'changeme', 'your-key-here'])(
    'lets the placeholder "%s" through',
    (placeholder) => {
      expect(scanOne(`${KEY} = "${placeholder}"`)).toEqual([]);
    },
  );

  it('lets a name with no value through (a type, a label, a parameter)', () => {
    expect(scanOne(`  ${TOKEN}: string;`)).toEqual([]);
    expect(scanOne(`function sign(${PASSWORD}: string) {}`)).toEqual([]);
    expect(scanOne(`<label>${PASSWORD}</label>`)).toEqual([]);
  });

  it('lets code that reads a value from elsewhere through', () => {
    expect(scanOne(`const ${TOKEN} = await getAccessToken();`)).toEqual([]);
    expect(scanOne(`${TOKEN}: tokens.access,`)).toEqual([]);
    expect(scanOne(`${KEY}: process.env.SOME_VARIABLE_NAME_HERE,`)).toEqual([]);
  });

  it('lets a plain web address through (such as the address of a sign-in step)', () => {
    expect(scanOne(`const ${TOKEN.toUpperCase()} = 'https://api.example.com/oauth2/${TOKEN}';`)).toEqual([]);
  });

  it('still reports a web address that carries a password or a key in it', () => {
    expect(scanOne(`${SECRET} = "https://user:${REAL_VALUE}@example.com/x"`)).toHaveLength(1);
    expect(scanOne(`${SECRET} = "https://example.com/x?key=${REAL_VALUE}"`)).toHaveLength(1);
  });

  it('lets a sentence in a string through', () => {
    expect(scanOne(`message: '${PASSWORD}: please type it again later'`)).toEqual([]);
  });

  it('lets a short quoted value through (under 8 letters)', () => {
    expect(scanOne(`${PASSWORD} = "abc123"`)).toEqual([]);
  });
});

describe('G3 secret scan: reading a diff', () => {
  it('reports the right file and line, from the hunk header', () => {
    const diff = diffAdding('src/a.ts', ['const ok = 1;', `${KEY} = "${REAL_VALUE}";`], 40);
    const hits = findSecretsInDiff(diff);
    expect(hits).toHaveLength(1);
    expect(hits[0]).toMatchObject({ file: 'src/a.ts', line: 41 });
  });

  it('never reports a line that is only removed', () => {
    const diff = [
      'diff --git a/src/a.ts b/src/a.ts',
      '--- a/src/a.ts',
      '+++ b/src/a.ts',
      '@@ -3,1 +3,0 @@',
      `-${KEY} = "${REAL_VALUE}";`,
      '',
    ].join('\n');
    expect(findSecretsInDiff(diff)).toEqual([]);
  });

  it('does not count the +++ file header as an added line', () => {
    const diff = diffAdding(`${TOKEN}=${REAL_VALUE}.txt`, ['nothing here']);
    expect(findSecretsInDiff(diff)).toEqual([]);
  });

  it('keeps line numbers right across two files and two hunks', () => {
    const first = diffAdding('a.ts', [`${TOKEN}: "${REAL_VALUE}"`], 5);
    const second = diffAdding('b.ts', ['x', `${SECRET}: "${REAL_VALUE}"`], 10);
    const hits = findSecretsInDiff(first + second);
    expect(hits.map((hit) => [hit.file, hit.line])).toEqual([
      ['a.ts', 5],
      ['b.ts', 11],
    ]);
  });

  it('skips the package lock file', () => {
    const diff = diffAdding('package-lock.json', [`"${TOKEN}": "${REAL_VALUE}"`]);
    expect(findSecretsInDiff(diff)).toEqual([]);
  });

  it('reads a diff with Windows line endings', () => {
    const diff = diffAdding('a.ts', [`${KEY} = "${REAL_VALUE}"`]).replaceAll('\n', '\r\n');
    expect(findSecretsInDiff(diff)).toHaveLength(1);
  });

  it('copes with an empty diff', () => {
    expect(findSecretsInDiff('')).toEqual([]);
  });

  it('reports the same secret on two lines as two hits', () => {
    const line = `${KEY} = "${REAL_VALUE}"`;
    expect(findSecretsInDiff(diffAdding('a.ts', [line, line]))).toHaveLength(2);
  });
});

describe('G3 secret scan: awkward input', () => {
  it('handles a 100,000-letter line quickly and without a false alarm', () => {
    const started = performance.now();
    const hits = scanOne(`${KEY} = "${'a'.repeat(100_000)} spaces make this a sentence"`);
    expect(hits).toEqual([]);
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('handles a long line of repeated names quickly', () => {
    const started = performance.now();
    scanOne(`${TOKEN}`.repeat(20_000));
    expect(performance.now() - started).toBeLessThan(500);
  });

  it('reports a value written in other alphabets or emoji only when it is long and unbroken', () => {
    expect(scanOne(`${PASSWORD} = "пароль-пароль-пароль"`)).toHaveLength(1);
    expect(scanOne(`${PASSWORD} = "🔑🔑🔑🔑🔑🔑🔑🔑"`)).toHaveLength(1);
    expect(scanOne(`${PASSWORD} = "🔑"`)).toEqual([]);
  });
});
