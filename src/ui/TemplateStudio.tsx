// Choosing and making phone templates (spec P6, decisions 103 and 105), on the phone's Settings and on the laptop's:
// a tile per template, "Make your own from this", and the editor for one of your own.
import { resolveTemplate, shownLook, type ResolvedTemplate, type Template, type TemplateLook } from '../domain/template';
import { derivePalette, READY_TEMPLATES, type Palette } from '../looks/phoneTheme';
import { TemplateEditor } from './TemplateEditor';
import type { Templates } from './useTemplates';
import './templates.css';

interface Props {
  templates: Templates;
  /** The template that is picked: a ready one's name or an own one's id. */
  selected: string;
  onSelect: (id: string) => void;
  /** The screen's own button look. */
  buttonClass: string;
}

/** The look a new template starts as: a copy of the one picked now. */
function copyOf(found: ResolvedTemplate): TemplateLook {
  if (found.kind === 'own') {
    const { name: _name, ...look } = shownLook(found.template);
    return look.picture ? look : { ...look, dim: 70 };
  }
  const { bg, ink, accent, have, miss } = READY_TEMPLATES[found.id].palette;
  return { bg, ink, accent, have, miss, body: 'alegreya', heading: 'grenze', dim: 70 };
}

interface TileProps {
  name: string;
  palette: Palette;
  on: boolean;
  onPick: () => void;
}

function Tile({ name, palette: p, on, onPick }: TileProps) {
  return (
    <button type="button" className="tpl-tile" aria-pressed={on} onClick={onPick} style={{ background: p.bg, color: p.ink, borderColor: on ? p.accent : p.line }}>
      <span className="tpl-dot" aria-hidden="true" style={{ background: `linear-gradient(90deg, ${p.have} 50%, ${p.accent} 50%)` }} />
      <span className="tpl-tile__name">{name}</span>
    </button>
  );
}

function Tiles({ own, selected, onPick }: { own: readonly Template[]; selected: string; onPick: (id: string) => void }) {
  const all = [
    ...Object.entries(READY_TEMPLATES).map(([id, t]) => ({ id, ...t })),
    ...own.map((t) => ({ id: t.id, name: shownLook(t).name, palette: derivePalette(shownLook(t)) })),
  ];
  return (
    <div className="tpl-tiles" role="group" aria-label="Templates">
      {all.map((t) => (
        <Tile key={t.id} name={t.name} palette={t.palette} on={t.id === selected} onPick={() => onPick(t.id)} />
      ))}
    </div>
  );
}

export function TemplateStudio({ templates, selected, onSelect, buttonClass }: Props) {
  const found = resolveTemplate(selected, templates.shown);
  const id = found.kind === 'ready' ? found.id : found.template.id;
  const pick = (next: string) => {
    templates.clearMessage();
    onSelect(next);
  };
  const make = async () => {
    const made = await templates.make(copyOf(found));
    if (made) onSelect(made.id);
  };
  const remove = async () => {
    await templates.remove(id);
    pick('crypt');
  };
  return (
    <div className="tpl">
      <Tiles own={templates.shown} selected={id} onPick={pick} />
      <button type="button" className={buttonClass} onClick={() => void make()}>
        {found.kind === 'own' ? 'Copy this template' : 'Make your own from this'}
      </button>
      {templates.message && <p className="tpl-message" role="status">{templates.message}</p>}
      {templates.waiting > 0 && <p className="tpl-note">{templates.waiting} more made on another device will show when you delete one.</p>}
      {found.kind === 'ready' ? (
        <p className="tpl-note">A ready template. To change its colours, fonts or background, make your own from it.</p>
      ) : (
        <TemplateEditor key={id} template={found.template} templates={templates} onDelete={() => void remove()} buttonClass={buttonClass} />
      )}
    </div>
  );
}
