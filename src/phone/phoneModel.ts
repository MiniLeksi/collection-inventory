// What a thing is called and says on the phone (spec P2 to P5, decisions 93, 110 and 118). Pure functions, no screen:
// which page an item belongs on, its one details line, the row in a list, and the item page. The phone only
// looks, so nothing here describes a button that changes anything (decision 110).
import { displayTitle, FIELDS, formatPrice, pictureShape, type Item, type PictureShape } from '../domain/item';

export type Page = 'books' | 'cds' | 'figs';

/** Manga and books share a page, figures and Funko Pops share another (decision 93). */
export function pageOf(item: Item): Page {
  if (item.type === 'CD') return 'cds';
  return item.type === 'Figure' || item.type === 'Funko Pop' ? 'figs' : 'books';
}

const joined = (parts: (string | number | undefined)[]) => parts.filter((p) => p !== undefined && p !== '').join(' · ');

/** The one line under a name: author, artist and year, series and maker, or series and Pop number. */
export function metaOf(item: Item): string {
  if (item.type === 'CD') return joined([item.creator, item.year]);
  if (item.type === 'Funko Pop') return joined([item.series, item.number ? `Pop ${item.number}` : undefined]);
  if (item.type === 'Figure') return joined([item.series, item.publisher]);
  return item.creator ?? '';
}

export interface PhoneRow {
  id: string;
  title: string;
  meta: string;
  have: boolean;
  /** The words on the mark: Have or Missing. Colour alone never says it. */
  mark: 'Have' | 'Missing';
  /** "up to 12 €" for a wanted thing with a top price, otherwise empty. */
  price: string;
  photo: string | undefined;
  /** How its picture is shown (spec F18). */
  shape: PictureShape;
}

/** One line of a list page. */
export function rowOf(item: Item): PhoneRow {
  const have = item.status === 'Owned';
  const title = displayTitle(item);
  const meta = metaOf(item);
  return {
    id: item.id,
    title,
    meta,
    have,
    mark: have ? 'Have' : 'Missing',
    price: !have && item.price !== undefined ? `up to ${formatPrice(item.price)}` : '',
    photo: item.photos?.[0],
    shape: pictureShape(item.type),
  };
}

export interface ItemPage {
  title: string;
  meta: string;
  have: boolean;
  /** The big answer: "You have it", "You don’t have it. Pay up to 12 €". */
  answer: string;
  /** A CD is drawn with its disc beside the case. */
  cd: boolean;
  facts: { label: string; value: string }[];
  photo: string | undefined;
}

/** Everything about one thing, as plain facts; empty details are left out. */
export function itemFacts(item: Item): ItemPage {
  const have = item.status === 'Owned';
  const fields = FIELDS[item.type];
  const pairs: [string, string | number | undefined][] = [
    ['Kind', item.type],
    ['Series', item.type === 'Manga' && item.volume !== undefined ? item.names[0] : item.series],
    ['Volume', item.volume],
    [fields.creator ?? '', item.creator],
    ['Edition', item.edition],
    [fields.publisherLabel, item.publisher],
    ['Genre', item.genre],
    ['Pop number', item.number],
    ['Year', item.year],
    ['Paid', have && item.price !== undefined ? formatPrice(item.price) : undefined],
  ];
  const wanted = item.price !== undefined ? `You don’t have it. Pay up to ${formatPrice(item.price)}` : 'You don’t have it';
  return {
    title: displayTitle(item),
    meta: metaOf(item),
    have,
    answer: have ? 'You have it' : wanted,
    cd: item.type === 'CD',
    facts: pairs.filter(([label, value]) => label && value !== undefined && value !== '').map(([label, value]) => ({ label, value: String(value) })),
    photo: item.photos?.[0],
  };
}
