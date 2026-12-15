// The Filters button and panel (spec F4, decision 41): one dropdown per field of the current tab, listing only
// values that exist, plus chips for the active filters and "Clear filters".
import { useId, useState } from 'react';
import { filterFields, filterOptions, type FilterTab, type Filters } from '../domain/filters';
import type { Item } from '../domain/item';

interface Props {
  tab: FilterTab;
  /** The items of the current tab, before filtering: the dropdowns offer their values. */
  items: Item[];
  filters: Filters;
  onChange: (filters: Filters) => void;
}

export function FilterBar({ tab, items, filters, onChange }: Props) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const fields = filterFields(tab);
  const active = fields.filter((f) => filters[f.key]);

  return (
    <div className="filters">
      <div className="filters__row">
        <button type="button" className="button button--secondary" aria-expanded={open} aria-controls={`${id}-panel`} onClick={() => setOpen((o) => !o)}>
          Filters{active.length > 0 && <span className="filters__count"> {active.length}</span>}
        </button>
        {active.map((f) => {
          const label = filterOptions(items, f.key).find((o) => o.value === filters[f.key])?.label ?? filters[f.key];
          return (
            <button key={f.key} type="button" className="chip" aria-label={`Remove filter ${f.label}: ${label}`} onClick={() => onChange({ ...filters, [f.key]: undefined })}>
              {f.label}: {label} <span aria-hidden="true">×</span>
            </button>
          );
        })}
        {active.length > 0 && (
          <button type="button" className="link-button" onClick={() => onChange({})}>
            Clear filters
          </button>
        )}
      </div>
      {open && (
        <div className="filters__panel" id={`${id}-panel`}>
          {fields.map((f) => {
            const options = filterOptions(items, f.key);
            return (
              <div className="field filters__field" key={f.key}>
                <label className="field__label" htmlFor={`${id}-${f.key}`}>
                  {f.label}
                </label>
                <select
                  id={`${id}-${f.key}`}
                  className="field__input"
                  value={filters[f.key] ?? ''}
                  disabled={options.length === 0}
                  onChange={(e) => onChange({ ...filters, [f.key]: e.target.value || undefined })}
                >
                  <option value="">Any</option>
                  {options.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label} ({o.count})
                    </option>
                  ))}
                </select>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
