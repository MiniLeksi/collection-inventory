// Settings: the switch that brings in the new gothic rooms while they are not complete (spec L1, plan section 6).
import { useId } from 'react';

export function RoomsSection({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <section className="sheet settings__section" aria-labelledby={`${id}-rooms`}>
      <h3 className="section-title" id={`${id}-rooms`}>
        New rooms
      </h3>
      <label className="switch">
        <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} />
        <span>Try the new rooms</span>
      </label>
      <p className="muted">Adds the Library: your manga and books on gothic bookcases. You can arrange the shelves and change how a book looks; new books wait in the unpacking box. Nothing in it changes your list, except Delete in the unpacking box, which asks first.</p>
    </section>
  );
}
