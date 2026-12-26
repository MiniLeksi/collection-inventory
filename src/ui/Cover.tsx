// An item's cover: its first photo, or a drawn cover (as in the Clean Shelf prototype) when it has none.
import { useEffect, useRef, useState } from 'react';
import { pictureShape, type Item } from '../domain/item';
import { usePhotoUrl } from './photoUrl';

/** The same item always gets the same colour, picked from 6 tones (tokens.css). */
function tone(id: string): number {
  let sum = 0;
  for (const ch of id) sum = (sum + ch.charCodeAt(0)) % 6;
  return sum;
}

/** The big text on a drawn cover: volume number, "POP", "FIG", or the creator's initials. */
function bigText(item: Item): string {
  if (item.type === 'Manga') return item.volume !== undefined ? String(item.volume).padStart(2, '0') : '1'; // vol. 0 shows 00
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

/**
 * True once the element is on screen or close to it (600 px ahead). A long list then reads only the photos that
 * are about to be seen, instead of every photo at once, which an iPhone may not have the memory for.
 * Where the browser can't tell (the test environment), everything counts as on screen.
 */
export function useNearScreen<T extends Element>(): [React.RefObject<T | null>, boolean] {
  const ref = useRef<T>(null);
  const [near, setNear] = useState(() => typeof IntersectionObserver === 'undefined');
  useEffect(() => {
    if (near || !ref.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '600px' },
    );
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [near]);
  return [ref, near];
}

export function Cover({ item, large = false }: { item: Item; large?: boolean }) {
  const [ref, near] = useNearScreen<HTMLDivElement>();
  // The big cover in the details is always on screen; list covers load when they come near it.
  const url = usePhotoUrl(large || near ? item.photos?.[0] : undefined);
  const kind = `cover--${pictureShape(item.type)} ${large ? 'cover--large' : ''}`;
  // Decorative: the title is always written next to it, so screen readers skip it.
  if (url) return <img className={`cover cover--photo ${kind}`} src={url} alt="" decoding="async" />;
  return (
    <div ref={ref} className={`cover cover--drawn cover--tone-${tone(item.id)} ${kind}`} aria-hidden="true">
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
