// Types for secretScan.mjs, so the TypeScript tests can import it (spec G3).
export interface AddedLine {
  file: string;
  line: number;
  text: string;
}

export interface SecretHit {
  file: string;
  line: number;
  name: string;
  preview: string;
}

export function findSecretsInLines(lines: AddedLine[]): SecretHit[];
export function addedLinesOfDiff(diff: string): AddedLine[];
export function findSecretsInDiff(diff: string): SecretHit[];
