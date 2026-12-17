// Finding covers for one item (spec C1 to C3, decision 115): every service that has pictures for its kind is asked
// at once; what worked is kept even when another failed; and when the owner searches again, the newest search wins.
import { CoverSearchError, type CoverCandidate, type CoverProblem, type CoverQuery, type CoverSource } from './coverTypes';
import { uniqueBy } from './shape';

/** A service that failed while others worked, for a small note under the matches. */
export interface SourceProblem {
  source: string;
  problem: CoverProblem;
}

/** Every way a search can end. Screens show one state per kind (loading is the time before it ends). */
export type CoverResult =
  | { kind: 'needs-title' }
  | { kind: 'unsupported' }
  | { kind: 'ready'; candidates: CoverCandidate[]; problems: SourceProblem[] }
  | { kind: 'error'; problem: CoverProblem };

type Outcome = { source: string; candidates: CoverCandidate[] } | SourceProblem;

/** When every service failed, the problem named is the one that best says what to do. */
const MOST_USEFUL_FIRST: readonly CoverProblem[] = ['cancelled', 'offline', 'busy', 'timeout', 'failed'];

function problemOf(error: unknown): CoverProblem {
  return error instanceof CoverSearchError ? error.problem : 'failed';
}

async function askOne(source: CoverSource, query: CoverQuery, signal: AbortSignal): Promise<Outcome> {
  try {
    return { source: source.name, candidates: await source.search(query, signal) };
  } catch (error) {
    return { source: source.name, problem: problemOf(error) };
  }
}

function combine(outcomes: Outcome[]): CoverResult {
  const problems = outcomes.filter((outcome): outcome is SourceProblem => 'problem' in outcome);
  if (problems.length === outcomes.length) {
    const named = MOST_USEFUL_FIRST.find((problem) => problems.some((each) => each.problem === problem));
    return { kind: 'error', problem: named ?? problems[0]?.problem ?? 'failed' };
  }
  const candidates = outcomes.flatMap((outcome) => ('candidates' in outcome ? outcome.candidates : []));
  return { kind: 'ready', candidates: uniqueBy(candidates, (match) => match.pictureUrl), problems };
}

/** Asks the services that have pictures for the item's kind, all at once, and keeps their order. Never throws. */
export async function findCovers(query: CoverQuery, sources: readonly CoverSource[], signal: AbortSignal): Promise<CoverResult> {
  if (!query.title.trim()) return { kind: 'needs-title' };
  const asked = sources.filter((source) => source.supports(query.type));
  if (asked.length === 0) return { kind: 'unsupported' };
  return combine(await Promise.all(asked.map((source) => askOne(source, query, signal))));
}

/** The result of a search that a newer one has replaced: the screen ignores it. */
export type LatestResult = CoverResult | { kind: 'superseded' };

export interface LatestSearch {
  /** Starts a search and cancels the one before. Gives "superseded" if a newer search started meanwhile. */
  search(query: CoverQuery): Promise<LatestResult>;
  /** Cancels the running search, for example when the screen closes. */
  stop(): void;
}

/** Wraps a search so that only the newest one's answer is ever shown (C3), even if an old answer arrives late. */
export function createLatestSearch(find: (query: CoverQuery, signal: AbortSignal) => Promise<CoverResult>): LatestSearch {
  let current: AbortController | null = null;
  return {
    async search(query) {
      current?.abort();
      const mine = new AbortController();
      current = mine;
      const result = await find(query, mine.signal).catch((error: unknown): CoverResult => ({ kind: 'error', problem: problemOf(error) }));
      return current === mine && !mine.signal.aborted ? result : { kind: 'superseded' };
    },
    stop() {
      current?.abort();
      current = null;
    },
  };
}
