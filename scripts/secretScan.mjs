// The rules of the secret scan (spec G3, decision 114). This repo is public, so a key must never be added.
// Pure functions only: the command that feeds them a git diff is scan-secrets.mjs.
// Written as plain .mjs so CI can run it with no build step; secretScan.d.mts gives it types for the tests.

/** The Dropbox app key is public by design (decision 57: sign-in uses PKCE, which has no secret). */
const ALLOWED_VALUES = new Set(['kjk37oeuikny6e8']);

/** Files that hold hashes, not keys, and would only make noise. */
const SKIPPED_FILES = new Set(['package-lock.json']);

const MIN_QUOTED_LETTERS = 8; // shorter quoted values are words, not keys
const MIN_UNQUOTED_LETTERS = 20; // an unquoted value must be long and unbroken to look like a key
const PREVIEW_LETTERS = 2; // how much of a value may be shown, so the log never leaks it

// The suffix is capped at 40 letters so a very long line cannot make the search slow.
const NAME_PATTERN = /(api[_-]?key|secret|token|password)[A-Za-z0-9_-]{0,40}["']?\s*[:=]\s*/gi;
const BEARER_PATTERN = /(bearer)\s+([A-Za-z0-9._~+/=-]{16,})/i;
const QUOTED_VALUE = /^(["'`])([^"'`]*)\1/;
const UNQUOTED_VALUE = /^([A-Za-z0-9_\-+/=]+)/;
// A web address with no password in front of the host and no query after the path holds no key (the sign-in addresses).
const PLAIN_WEB_ADDRESS = /^https?:\/\/[^\s@?#]*$/i;
const PLACEHOLDER = /^(\.+|x+|\*+|<.*>|\$\{.*\}|changeme|your[-_ ].*|example.*|placeholder.*)$/i;
const HUNK_HEADER = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/;

/** Counts letters the way a person does, so an emoji is one letter, not two. */
function letterCount(text) {
  return [...text].length;
}

function isPlaceholder(value) {
  return value === '' || PLACEHOLDER.test(value) || PLAIN_WEB_ADDRESS.test(value);
}

/** A quoted value is a secret when it is one unbroken word of 8 or more letters and not a placeholder. */
function realQuotedValue(value) {
  const looksReal = !/\s/.test(value) && letterCount(value) >= MIN_QUOTED_LETTERS;
  return looksReal && !isPlaceholder(value) && !ALLOWED_VALUES.has(value) ? value : null;
}

/** An unquoted value is a secret when it is long, holds a digit, and is not the start of a call or a property. */
function realBareValue(value, after) {
  const looksReal = value.length >= MIN_UNQUOTED_LETTERS && /\d/.test(value) && !/^[.(]/.test(after);
  return looksReal && !ALLOWED_VALUES.has(value) ? value : null;
}

/** Decides whether the text just after "name =" is a real-looking secret. Returns the value, or null. */
function realValueAfter(rest) {
  const quoted = QUOTED_VALUE.exec(rest);
  if (quoted) return realQuotedValue(quoted[2]);
  const bare = UNQUOTED_VALUE.exec(rest);
  return bare ? realBareValue(bare[1], rest.slice(bare[1].length)) : null;
}

function preview(name, value) {
  return `${name} with a value of ${letterCount(value)} letters, starting "${[...value].slice(0, PREVIEW_LETTERS).join('')}"`;
}

/** Looks at one line of text and returns the first secret in it, or null. */
function findInText(text) {
  for (const match of text.matchAll(NAME_PATTERN)) {
    const value = realValueAfter(text.slice(match.index + match[0].length));
    if (value !== null) return { name: match[1], preview: preview(match[1], value) };
  }
  const bearer = BEARER_PATTERN.exec(text);
  return bearer ? { name: bearer[1], preview: preview(bearer[1], bearer[2]) } : null;
}

/**
 * Scans lines that were added: [{ file, line, text }]. Returns one hit per line that holds a real-looking
 * secret: [{ file, line, name, preview }]. The preview never contains the whole value.
 */
export function findSecretsInLines(lines) {
  const hits = [];
  for (const { file, line, text } of lines) {
    if (SKIPPED_FILES.has(file.split('/').pop())) continue;
    const found = findInText(text);
    if (found) hits.push({ file, line, ...found });
  }
  return hits;
}

/** The file named by a "+++ b/path" header, or null for a deleted file. */
function fileOfHeader(text) {
  const path = text.slice(4);
  return path === '/dev/null' ? null : path.replace(/^b\//, '');
}

/**
 * Reads one line of a diff and keeps track of where we are in `state` (file, next new line number, inside a hunk).
 * Returns the text if the line was added, otherwise null.
 */
function readDiffLine(text, state) {
  if (text.startsWith('diff --git ')) {
    state.inHunk = false;
    return null;
  }
  const hunk = HUNK_HEADER.exec(text);
  if (hunk) {
    state.inHunk = true;
    state.newLine = Number(hunk[1]);
    return null;
  }
  if (!state.inHunk) {
    if (text.startsWith('+++ ')) state.file = fileOfHeader(text);
    return null;
  }
  if (text.startsWith(' ')) state.newLine++;
  return text.startsWith('+') && state.file !== null ? text.slice(1) : null;
}

/** Reads a unified git diff and returns only its added lines, with the file and the new line number. */
export function addedLinesOfDiff(diff) {
  const added = [];
  const state = { file: null, newLine: 0, inHunk: false };
  for (const raw of diff.split('\n')) {
    const text = raw.endsWith('\r') ? raw.slice(0, -1) : raw;
    const addedText = readDiffLine(text, state);
    if (addedText !== null) added.push({ file: state.file, line: state.newLine++, text: addedText });
  }
  return added;
}

/** Scans a git diff. Lines that are only removed are never reported. */
export function findSecretsInDiff(diff) {
  return findSecretsInLines(addedLinesOfDiff(diff));
}
