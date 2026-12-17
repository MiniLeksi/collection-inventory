// The state of one Find a picture panel: the search (the newest one wins, spec C3), using a match (C5), and
// cancelling both when the panel closes. The component only draws what this says.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { pictureSaver } from '../data/photos';
import { downloadCover } from '../covers/downloadCover';
import { createLatestSearch, findCovers, type CoverResult } from '../covers/findCovers';
import { COVER_PROBLEM_TEXT, CoverSearchError, type CoverCandidate, type CoverQuery } from '../covers/coverTypes';
import type { FoundPhoto } from '../domain/item';
import { useCoverServices } from './CoverServices';
import { useDb } from './DbContext';

/** What the panel shows under its button. */
export type FinderView = { kind: 'idle' } | { kind: 'loading' } | CoverResult;

/** The plain sentence for anything that went wrong while keeping a picture. */
function sayWhy(error: unknown): string {
  return COVER_PROBLEM_TEXT[error instanceof CoverSearchError ? error.problem : 'not-saved'];
}

/** Searching: the view, and a search that cancels the one before it. Closing the panel cancels the running one. */
function useSearch(query: CoverQuery) {
  const services = useCoverServices();
  const [view, setView] = useState<FinderView>({ kind: 'idle' });
  const latest = useMemo(() => createLatestSearch((q, signal) => findCovers(q, services.sources, signal)), [services]);
  useEffect(() => () => latest.stop(), [latest]);

  const search = useCallback(async () => {
    setView({ kind: 'loading' });
    const result = await latest.search(query);
    if (result.kind !== 'superseded') setView(result);
  }, [latest, query]);
  return { view, search };
}

/** Keeping a match: download, shrink and save it, then hand it over. Closing the panel cancels it and hands over nothing. */
function useKeep(onFound: (found: FoundPhoto) => void) {
  const services = useCoverServices();
  const db = useDb();
  const [using, setUsing] = useState<string | null>(null); // the match being downloaded
  const [used, setUsed] = useState<string | null>(null); // the match just added
  const [useError, setUseError] = useState<string | null>(null);
  const download = useRef<AbortController | null>(null);
  useEffect(() => () => download.current?.abort(), []);

  const use = useCallback(
    async (match: CoverCandidate) => {
      download.current?.abort();
      const mine = new AbortController();
      download.current = mine;
      setUsing(match.id);
      setUseError(null);
      setUsed(null);
      try {
        const savePicture = services.savePicture ?? pictureSaver(db);
        const found = await downloadCover(match, { http: services.http, savePicture }, mine.signal);
        if (mine.signal.aborted) return;
        onFound(found);
        setUsed(match.id);
      } catch (error) {
        if (!mine.signal.aborted) setUseError(sayWhy(error));
      } finally {
        if (!mine.signal.aborted) setUsing(null);
      }
    },
    [services, db, onFound],
  );
  const forget = useCallback(() => (setUsed(null), setUseError(null)), []);
  return { using, used, useError, use, forget };
}

export function useCoverFinder(query: CoverQuery, onFound: (found: FoundPhoto) => void) {
  const { view, search } = useSearch(query);
  const { forget, ...keeping } = useKeep(onFound);
  // A new search clears the notes about the last picture used.
  return { view, ...keeping, search: () => (forget(), search()) };
}
