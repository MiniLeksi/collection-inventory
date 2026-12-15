// An item's cover: its first photo, or a drawn cover (as in the Clean Shelf prototype) when it has none.
import { type Item } from '../domain/item';
import { usePhotoUrl } from './photoUrl';

/** The same item always gets the same colour, picked from 6 tones (tokens.css). */
function tone(id: string): number {
  let sum = 0;
  for (const ch of id) sum = (sum + ch.charCodeAt(0)) % 6;
  return sum;
}

/** The big text on a drawn cover: volume number, "POP", "FIG", or the creator's initials. */
function bigText(item: Item): string {
  if (item.type === 'Manga') return item.volume ? String(item.volume).padStart(2, '0') : '1';
  if (item.type === 'Funko Pop') return 'POP';
  if (item.type === 'Figure') return 'FIG';
  const source = item.creator ?? item.names[0] ?? '';
  return source
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function Cover({ item, large = false }: { item: Item; large?: boolean }) {
  const url = usePhotoUrl(item.photos?.[0]);
  const size = large ? 'cover--large' : '';
  // Decorative: the title is always written next to it, so screen readers skip it.
  if (url) return <img className={`cover cover--photo ${size}`} src={url} alt="" />;
  return (
    <div className={`cover cover--drawn cover--tone-${tone(item.id)} ${size}`} aria-hidden="true">
      <span className="cover__type">{item.type}</span>
      <span className="cover__title">{item.names[0]}</span>
      <span className="cover__big">{bigText(item)}</span>
    </div>
  );
}

/** A small photo by hash, for photo strips and the form. */
export function PhotoThumb({ hash, alt }: { hash: string; alt: string }) {
  const url = usePhotoUrl(hash);
  return url ? <img className="thumb" src={url} alt={alt} /> : <span className="thumb thumb--loading" role="img" aria-label={alt} />;
}
