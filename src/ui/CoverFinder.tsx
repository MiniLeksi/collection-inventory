// "Find a picture" on the add and edit form (spec C6, decision 115): a button, then a grid of matches with their credits,
// with the loading, empty and error states in plain words. Using a match saves it as one of the item's photos.
// All the searching is in src/covers/; this file only draws it (state: useCoverFinder.ts).
import { useState } from 'react';
import { COVER_PROBLEM_TEXT, type CoverCandidate, type CoverQuery } from '../covers/coverTypes';
import type { FoundPhoto, ItemInput, ItemType } from '../domain/item';
import { useCoverFinder, type FinderView } from './useCoverFinder';

const TYPES_WITH_PICTURES: readonly ItemType[] = ['Book', 'Manga', 'CD'];

/** What the form describes, as a search: first name, author or artist, and a manga's volume (0 counts). */
export function coverQueryOf(input: ItemInput): CoverQuery {
  const volume = Number(input.volume.trim());
  const hasVolume = input.type === 'Manga' && input.volume.trim() !== '' && Number.isInteger(volume) && volume >= 0;
  const creator = input.creator.trim();
  return { type: input.type, title: (input.names[0] ?? '').trim(), ...(creator ? { creator } : {}), ...(hasVolume ? { volume } : {}) };
}

interface Props {
  query: CoverQuery;
  onFound: (found: FoundPhoto) => void;
}

/** One preview. If it cannot be loaded, the label still tells what it is. */
function MatchPicture({ match }: { match: CoverCandidate }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="match__missing">No preview</span>;
  return <img className="match__image" src={match.previewUrl} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />;
}

interface MatchesProps {
  matches: CoverCandidate[];
  using: string | null;
  used: string | null;
  onUse: (match: CoverCandidate) => void;
}

function Matches({ matches, using, used, onUse }: MatchesProps) {
  return (
    <ul className="matches">
      {matches.map((match) => (
        <li key={match.id}>
          <button type="button" className="match" disabled={using !== null} onClick={() => onUse(match)}>
            <MatchPicture match={match} />
            <span className="match__label">
              <span className="visually-hidden">Use</span> {match.label}
            </span>
            <span className="match__credit">{match.credit}</span>
            {using === match.id && <span className="match__state">Saving…</span>}
            {used === match.id && <span className="match__state">Added</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** The sentence for every way a search can end, besides a list of matches. */
function Message({ view, title }: { view: FinderView; title: string }) {
  switch (view.kind) {
    case 'loading':
      return <p role="status">Looking for pictures…</p>;
    case 'needs-title':
      return <p role="status">Type a name first, then look for its picture.</p>;
    case 'unsupported':
      return <p role="status">There is no free picture service for this kind of item. Add your own photo instead.</p>;
    case 'error':
      return <p role="alert">{COVER_PROBLEM_TEXT[view.problem]}</p>;
    case 'ready':
      return view.candidates.length === 0 ? <p role="status">No pictures found for “{title}”. Try a shorter name, or add your own photo.</p> : null;
    default:
      return null;
  }
}

export function CoverFinder({ query, onFound }: Props) {
  const { view, using, used, useError, search, use } = useCoverFinder(query, onFound);
  const label = view.kind === 'error' ? 'Try again' : view.kind === 'idle' ? 'Find a picture' : 'Search again';
  return (
    <section className="finder" aria-label="Find a picture">
      <button type="button" className="button button--secondary" onClick={() => void search()}>
        {label}
      </button>
      <Message view={view} title={query.title.trim()} />
      {view.kind === 'ready' && (
        <>
          <Matches matches={view.candidates} using={using} used={used} onUse={(match) => void use(match)} />
          {view.problems.map((p) => (
            <p key={p.source} className="muted" role="status">
              {p.source}: {COVER_PROBLEM_TEXT[p.problem]}
            </p>
          ))}
        </>
      )}
      {used && <p role="status">Picture added to the photos above.</p>}
      {useError && <p role="alert">{useError}</p>}
    </section>
  );
}

/** For types without a picture service, a line that says so, instead of a button that could only fail. */
export function NoPictureService() {
  return <p className="muted finder__none">There is no free picture service for this kind of item. Add your own photo above.</p>;
}

export const hasPictureService = (type: ItemType) => TYPES_WITH_PICTURES.includes(type);
