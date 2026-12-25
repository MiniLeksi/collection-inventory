// The Search page (spec P1 and P9): type, and the big answer comes while typing. What it looks in is on the page,
// so a "Not in your list" can never hide a thing that sits in a category that is switched off.
import { forwardRef } from 'react';
import { CATEGORIES, type Category, type SearchResult } from './phoneSearch';
import { GroupList } from './PhoneParts';

interface HeadProps {
  query: string;
  onQuery: (text: string) => void;
  cats: readonly Category[];
  onToggle: (cat: Category) => void;
}

/** The search field and the categories, which stay on screen above the answer. */
export const SearchHead = forwardRef<HTMLInputElement, HeadProps>(function SearchHead({ query, onQuery, cats, onToggle }, ref) {
  const names = cats.map((c) => CATEGORIES.find(([k]) => k === c)![1]);
  return (
    <>
      <input
        ref={ref}
        className="ph-field"
        type="search"
        aria-label="Search everything you own or want"
        placeholder="Title, author, artist, character"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
      />
      <div className="ph-cats" role="group" aria-label={`Looking in ${names.join(', ')}`}>
        {CATEGORIES.map(([key, name]) => (
          <button key={key} type="button" className="ph-chip" aria-pressed={cats.includes(key)} onClick={() => onToggle(key)}>
            {name}
          </button>
        ))}
      </div>
    </>
  );
});

interface BodyProps {
  result: SearchResult;
  /** What to say before anything is typed (phoneStart.ts). */
  start: readonly string[];
  pictures: boolean;
  onOpen: (id: string) => void;
  onSwitchOn: (cats: Category[]) => void;
}

const nameOf = (c: Category) => CATEGORIES.find(([k]) => k === c)![1];

/** The answer, the volumes, and every match. */
export function SearchBody({ result, start, pictures, onOpen, onSwitchOn }: BodyProps) {
  if (!result.asked) {
    return (
      <div className="ph-hint">
        {start.map((words) => <p key={words}>{words}</p>)}
      </div>
    );
  }
  return (
    <>
      <div className={`ph-big ph-big--${result.verdict || 'maybe'}`} role="status">
        <p className="ph-big__answer">{result.big}</p>
        {result.line && <p className="ph-big__line">{result.line}</p>}
      </div>
      {result.volumes && (
        <ul className="ph-chips" aria-label={`Volumes of ${result.volumes.name}`}>
          {result.volumes.chips.map((chip) => (
            <li key={chip.id} className={`ph-vol ${chip.have ? 'ph-vol--have' : 'ph-vol--miss'} ${chip.current ? 'ph-vol--current' : ''}`}>
              <span className="ph-vol__number">{chip.label}</span>
              <span className="visually-hidden">{chip.have ? ', you have it' : ', you do not have it'}</span>
            </li>
          ))}
        </ul>
      )}
      {result.offered.length > 0 && (
        <button type="button" className="ph-btn ph-offer" onClick={() => onSwitchOn(result.offered)}>
          Search {result.offered.map(nameOf).join(', ')} too
        </button>
      )}
      <GroupList groups={result.groups} pictures={pictures} onOpen={onOpen} />
    </>
  );
}
