// Small pieces the phone's pages share: a row of choices, a picture with a drawn stand-in, and the grouped list.
// Nothing here changes the collection (decision 110): every button only changes what is shown.
import { usePhotoUrl } from '../ui/photoUrl';
import type { PhoneRow } from './phoneModel';

/** A heading with its rows: a list page's group or a Search result's. A group with no `open` is open. */
export interface ShownGroup {
  key: string;
  heading: string;
  count: string;
  summary?: string;
  open?: boolean;
  rows: readonly PhoneRow[];
}

interface SegmentedProps<T extends string> {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}

/** A row of exclusive choices, each a full-size button (44 px or more). The label is read out, not shown. */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  return (
    <div className="ph-seg" role="group" aria-label={label}>
      {options.map(([key, name]) => (
        <button key={key} type="button" className="ph-seg__button" aria-pressed={key === value} onClick={() => onChange(key)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** A small cover: the saved photo, or a plain tile with the first letter until there is one. */
export function PhoneThumb({ photo, title, tall = true }: { photo: string | undefined; title: string; tall?: boolean }) {
  const url = usePhotoUrl(photo);
  const shape = tall ? 'ph-thumb' : 'ph-thumb ph-thumb--square';
  if (url) return <img className={`${shape} ph-thumb--photo`} src={url} alt="" decoding="async" />;
  return (
    <span className={shape} aria-hidden="true">
      {title.trim().charAt(0).toUpperCase()}
    </span>
  );
}

interface RowsProps {
  rows: readonly PhoneRow[];
  /** False when the owner chose "Off" for pictures. */
  pictures: boolean;
  /** CD covers are square, books and figures are tall. */
  square: boolean;
  onOpen: (id: string) => void;
}

/** The rows of one group: cover, name, details, and the Have or Missing mark with the top price if wanted. */
export function Rows({ rows, pictures, square, onOpen }: RowsProps) {
  return (
    <ul className="ph-rows">
      {rows.map((row) => (
        <li key={row.id}>
          <button type="button" className="ph-row" onClick={() => onOpen(row.id)}>
            {pictures && <PhoneThumb photo={row.photo} title={row.title} tall={!square} />}
            <span className="ph-row__text">
              <span className="ph-row__title">{row.title}</span>
              {row.meta && <span className="ph-row__meta">{row.meta}</span>}
              {row.price && <span className="ph-row__price">{row.price}</span>}
            </span>
            <span className={`ph-mark ${row.have ? 'ph-mark--have' : 'ph-mark--miss'}`}>{row.mark}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}

interface GroupsProps {
  groups: readonly ShownGroup[];
  pictures: boolean;
  onOpen: (id: string) => void;
  /** Folds or unfolds a group; leave out where groups cannot fold (Search). */
  onFold?: (key: string) => void;
}

const isCdGroup = (key: string) => key.startsWith('cds:') || key === 'find:cds';

/** Headings with their counts, each folding its rows away; a page with no headings is just its rows. */
export function GroupList({ groups, pictures, onOpen, onFold }: GroupsProps) {
  return (
    <div className="ph-groups">
      {groups.map((group) => (
        <section key={group.key} aria-label={group.heading || undefined}>
          {group.heading && (
            <button type="button" className="ph-group" aria-expanded={group.open ?? true} onClick={() => onFold?.(group.key)} disabled={!onFold}>
              <span className="ph-group__name">{group.heading}</span>
              <span className="ph-group__count">{group.count}</span>
              {group.summary && <span className="ph-group__summary">{group.summary}</span>}
            </button>
          )}
          {(group.open ?? true) && <Rows rows={group.rows} pictures={pictures} square={isCdGroup(group.key)} onOpen={onOpen} />}
        </section>
      ))}
    </div>
  );
}
