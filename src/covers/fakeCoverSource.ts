// A fake picture service for tests and for the screen's browser test (P1b): no network, answers on command.
// It keeps the same promises as the real ones (coverSourceContract.test.ts).
import type { ItemType } from '../domain/item';
import { CoverSearchError, type CoverCandidate, type CoverProblem, type CoverQuery, type CoverSource } from './coverTypes';

/** A match with a valid Open Library address, for tests. */
export function fakeCandidate(id: string, pictureUrl = `https://covers.openlibrary.org/b/id/${encodeURIComponent(id)}-L.jpg`): CoverCandidate {
  return { id, source: 'Fake', side: 'cover', pictureUrl, previewUrl: pictureUrl, label: `Match ${id}`, credit: 'Cover: Fake' };
}

export interface FakeOptions {
  name: string;
  types: readonly ItemType[];
  /** The matches to give, a problem to fail with, or an unexpected error to throw. */
  answer: CoverCandidate[] | CoverProblem | Error;
  /** When true, each answer waits until the test calls release(index). */
  held?: boolean;
  /** When true, a held answer still arrives after it was cancelled, like a slow network that answers anyway. */
  ignoresCancel?: boolean;
}

export interface FakeCoverSource extends CoverSource {
  /** Every question asked, in order, with its cancel signal. */
  questions: { query: CoverQuery; signal: AbortSignal }[];
  /** Lets held answer number `index` arrive. */
  release(index: number): void;
}

function answerOf(answer: FakeOptions['answer']): CoverCandidate[] {
  if (answer instanceof Error) throw answer;
  if (typeof answer === 'string') throw new CoverSearchError(answer);
  return [...answer];
}

/** A fake service that records its questions and gives the scripted answer. */
export function createFakeCoverSource(options: FakeOptions): FakeCoverSource {
  const releases: (() => void)[] = [];
  const questions: FakeCoverSource['questions'] = [];
  const supports = (type: ItemType) => options.types.includes(type);

  const heldUntilReleased = (index: number, signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      releases[index] = resolve;
      if (!options.ignoresCancel) signal.addEventListener('abort', () => reject(new CoverSearchError('cancelled')), { once: true });
    });

  return {
    name: options.name,
    supports,
    questions,
    release: (index) => releases[index]?.(),
    async search(query, signal) {
      if (!supports(query.type)) return [];
      questions.push({ query, signal });
      if (options.held) await heldUntilReleased(questions.length - 1, signal);
      return answerOf(options.answer);
    },
  };
}
