// How a CD looks in the Choir (package P11a, spec CH7 and CH8; the prototype's caseFace and parts): its case on the
// wheel, seen from either side, and the parts it comes apart into (back, discs, booklet, lid). The cover is the CD's first photo; without
// one, a plain cover in its colour with its name. The disc carries the owner's photo of it, or else the cover
// picture, cut round, with the hole and the clear ring drawn over it (decisions 81 and 175). The back shows the owner's
// photo of it whole, else the tray with the cover faint behind it (decision 191).
import { memo, type CSSProperties, type ReactNode } from 'react';
import type { Item } from '../../domain/item';
import { usePhotoUrl } from '../../ui/photoUrl';
import { spineOf } from '../spines';
import { partsApart } from './choirParts';

/**
 * The cover: the photo, or the album's name and the artist on its colour. The words are drawn by the style sheet
 * from data attributes, so they are not text of the case's button, whose own name says the same once (axe's
 * label-content-name-mismatch: the drawn words are repeated on both sides of the case and on the disc).
 */
export function Cover({ item, url }: { item: Item; url?: string }) {
  if (url) return <img className="cd__photo" src={url} alt="" draggable={false} />;
  return (
    <span className="cd__plain" style={{ background: spineOf(item, {}).colour }}>
      <span className="cd__title" data-text={item.names[0] ?? ''} />
      {item.creator && <span className="cd__by" data-text={item.creator} />}
    </span>
  );
}

/** The disc: the cover picture cut round, and the hole and ring over it. */
export function Disc({ item, url, style }: { item: Item; url?: string; style?: CSSProperties }) {
  return (
    <span className="cd__disc" style={style}>
      <Cover item={item} url={url} />
      <span className="cd__ring" />
    </span>
  );
}

/** One side of a case on the wheel: the case with its cover, and the disc a little way out of it. */
function Face({ item, url, discUrl, back }: { item: Item; url?: string; discUrl?: string; back: boolean }) {
  return (
    <span className={`cd__face${back ? ' cd__face--back' : ''}`} aria-hidden="true">
      <Disc item={item} url={discUrl ?? url} />
      <span className="cd__case">
        <span className="cd__cover">
          <Cover item={item} url={url} />
        </span>
        <span className="cd__shine" />
      </span>
      <span className="cd__shade" />
    </span>
  );
}

export interface SpokeProps {
  item: Item;
  /** The owner's own photos of the case and the disc (spec CH14). */
  cover?: string;
  disc?: string;
  /** Where it is on the wheel now: degrees round the pole. */
  angle: number;
  near: boolean;
  dark: number;
  /** Not the owner's (a CD only wished for): drawn faint. */
  faint: boolean;
  /** Looked for in the Summoning: it glows. */
  called?: boolean;
  onOpen: (id: string) => void;
  onFocus: (id: string) => void;
}

/**
 * One case on its spoke: a button the size of the case, turned round the pole. Only the two in front take a click,
 * but every one takes the focus (Tab), and the wheel turns to the one that has it (spec CH6).
 */
export const Spoke = memo(function Spoke({ item, cover, disc, angle, near, dark, faint, called, onOpen, onFocus }: SpokeProps) {
  const url = usePhotoUrl(cover ?? item.photos?.[0]);
  const discUrl = usePhotoUrl(disc);
  const label = `${[item.names[0] ?? '', item.creator].filter(Boolean).join(', ')}${faint ? ', not yours yet' : ''}. Open the case`;
  const style = { transform: `rotateY(${(angle - 90).toFixed(2)}deg) translateX(var(--hub))`, pointerEvents: near ? 'auto' : 'none', '--dark': dark.toFixed(2) } as CSSProperties;
  return (
    <button type="button" className={`cd${faint ? ' cd--faint' : ''}${called ? ' cd--called' : ''}`} data-called={called || undefined} data-cd={item.id} data-front={near || undefined} aria-label={label} style={style} onClick={() => onOpen(item.id)} onFocus={() => onFocus(item.id)}>
      <span className="cd__grow">
        <Face item={item} url={url} discUrl={discUrl} back={false} />
        <Face item={item} url={url} discUrl={discUrl} back />
      </span>
    </button>
  );
});

/** The back: the owner's photo of it, whole, so its list of songs can be read; else the tray, the cover faint behind it. */
function BackPart({ item, url, backUrl }: { item: Item; url?: string; backUrl?: string }) {
  if (backUrl) return <img className="part__own" src={backUrl} alt="" draggable={false} />;
  return (
    <>
      <Cover item={item} url={url} />
      <span className="part__hub" />
    </>
  );
}

/** A disc of the open case: its own photo, or else the cover. */
function DiscPart({ item, hash, url }: { item: Item; hash?: string; url?: string }) {
  const own = usePhotoUrl(hash || undefined);
  return <Disc item={item} url={own ?? url} />;
}

export interface PartsProps extends Pick<SpokeProps, 'item' | 'cover'> {
  back?: string;
  /** Each disc's own photo, '' without one; at least one disc (spec CH17). */
  discs: readonly string[];
  /** The disc the buttons are about, from 1: it stands out of the row. */
  picked: number;
  apart: boolean;
}

/** The open case: back, discs, booklet and lid, together or taken apart side by side (spec CH8 and CH17). */
export function Parts({ item, cover, discs, back, picked, apart }: PartsProps) {
  const url = usePhotoUrl(cover ?? item.photos?.[0]);
  const backUrl = usePhotoUrl(back);
  const { places, scale } = partsApart(discs.length);
  const part = ({ name, tag = name, kind, n, art }: { name: string; tag?: string; kind: string; n: number; art: ReactNode }) => (
    <div key={name} className={`part part--${kind}`} style={{ '--n': n, '--x': places[n]!.toFixed(3) } as CSSProperties} data-part={name} data-picked={(kind === 'disc' && discs.length > 1 && n === picked) || undefined}>
      {art}
      <span className="part__tag">{tag}</span>
    </div>
  );
  return (
    <div className={`parts${apart ? ' parts--apart' : ''}${discs.length > 1 ? ' parts--several' : ''}`} data-apart={apart} aria-hidden="true">
      <div className="parts__in" style={{ '--fit': scale.toFixed(3) } as CSSProperties}>
        {part({ name: 'Back', kind: 'back', n: 0, art: <span className="part__frame"><BackPart item={item} url={url} backUrl={backUrl} /></span> })}
        {discs.map((hash, i) => part({ ...discName(i + 1, discs.length), kind: 'disc', n: i + 1, art: <DiscPart item={item} hash={hash} url={url} /> }))}
        {part({ name: 'Booklet', kind: 'booklet', n: discs.length + 1, art: <span className="part__frame"><Cover item={item} url={url} /></span> })}
        {part({ name: 'Lid', kind: 'lid', n: discs.length + 2, art: <span className="part__lid" /> })}
      </div>
    </div>
  );
}

/** A disc's name, and what is written under it: with many side by side only the number fits. */
function discName(n: number, count: number): { name: string; tag?: string } {
  if (count === 1) return { name: 'Disc' };
  return { name: `Disc ${n}`, ...(count > 5 ? { tag: String(n) } : {}) };
}
