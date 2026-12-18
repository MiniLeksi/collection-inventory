// The editor for one own template (spec P6): name, five colours with the readability warning, two fonts, a
// background picture with its darkening, and delete (two taps).
import { useRef, useState } from 'react';
import { shownLook, TEMPLATE_COLORS, type Template, type TemplateColor, type TemplatePatch } from '../domain/template';
import { BODY_FONT_CHOICES, HEADING_FONT_CHOICES } from '../looks/phoneFonts';
import { fixedInk, hardToRead } from '../looks/phoneTheme';
import { useDb } from './DbContext';
import { useArrivingPhotoUrl, type Templates } from './useTemplates';

const COLOR_NAMES: Record<TemplateColor, string> = { bg: 'Background', ink: 'Text', accent: 'Accent', have: 'Have mark', miss: 'Missing mark' };

interface Props {
  template: Template;
  templates: Templates;
  onDelete: () => void;
  buttonClass: string;
}

type Look = ReturnType<typeof shownLook>;
type Change = (patch: TemplatePatch) => void;

function NameField({ name, onChange }: { name: string; onChange: Change }) {
  const [typed, setTyped] = useState<string>(); // what is being typed, so an emptied field is not refilled mid-word
  return (
    <label className="tpl-label">
      Name
      <input className="tpl-text" type="text" maxLength={30} autoComplete="off" value={typed ?? name} onBlur={() => setTyped(undefined)} onChange={(e) => (setTyped(e.target.value), onChange({ name: e.target.value }))} />
    </label>
  );
}

function Colors({ look, onChange }: { look: Look; onChange: Change }) {
  return (
    <fieldset className="tpl-set">
      <legend>Colours</legend>
      {TEMPLATE_COLORS.map((key) => (
        <label key={key} className="tpl-color">
          <span>{COLOR_NAMES[key]}</span>
          <input type="color" aria-label={`${COLOR_NAMES[key]} colour`} value={look[key]} onChange={(e) => onChange({ [key]: e.target.value })} />
        </label>
      ))}
      {hardToRead(look.ink, look.bg) && (
        <div className="tpl-warning" role="alert">
          <span>The text is hard to read on this background.</span>
          <button type="button" className="tpl-fix" onClick={() => onChange({ ink: fixedInk(look.bg) })}>
            Fix the text
          </button>
        </div>
      )}
    </fieldset>
  );
}

interface FontsProps {
  label: string;
  choices: Record<string, { name: string; stack: string }>;
  value: string;
  onPick: (key: string) => void;
}

function Fonts({ label, choices, value, onPick }: FontsProps) {
  return (
    <fieldset className="tpl-set">
      <legend>{label}</legend>
      <div className="tpl-chips">
        {Object.entries(choices).map(([key, font]) => (
          <button key={key} type="button" className="tpl-chip" aria-pressed={key === value} style={{ fontFamily: font.stack || undefined }} onClick={() => onPick(key)}>
            {font.name}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface PictureProps {
  template: Template;
  look: Look;
  templates: Templates;
  buttonClass: string;
}

function Darkening({ dim, onChange }: { dim: number; onChange: Change }) {
  return (
    <label className="tpl-label">
      <span className="tpl-row">
        <span className="tpl-grow">Darken the picture</span>
        <span>{dim}%</span>
      </span>
      <input type="range" min={0} max={90} step={5} aria-label="Darken the picture" value={dim} onChange={(e) => onChange({ dim: Number(e.target.value) })} />
      <span className="tpl-note">More darkening keeps the text easy to read over the picture.</span>
    </label>
  );
}

function Picture({ template, look, templates, buttonClass }: PictureProps) {
  const file = useRef<HTMLInputElement>(null);
  const url = useArrivingPhotoUrl(useDb(), look.picture, templates.shown);
  const pick = (picked: File | undefined) => {
    if (picked) void templates.setPicture(template, picked);
    if (file.current) file.current.value = ''; // so the same picture can be picked again
  };
  return (
    <fieldset className="tpl-set">
      <legend>Background picture</legend>
      <input ref={file} className="visually-hidden" type="file" accept="image/*" tabIndex={-1} aria-hidden="true" aria-label="Background picture file" onChange={(e) => pick(e.target.files?.[0])} />
      <div className="tpl-row">
        <button type="button" className={buttonClass} onClick={() => file.current?.click()}>
          {look.picture ? 'Another picture' : 'Choose a picture'}
        </button>
        {look.picture && (
          <button type="button" className={buttonClass} onClick={() => templates.change(template.id, { picture: undefined })}>
            Remove
          </button>
        )}
      </div>
      {look.picture && !url && <p className="tpl-note">This picture is on the device that chose it. Another device fetches it only when that device uses this template.</p>}
      {look.picture && <Darkening dim={look.dim} onChange={(patch) => templates.change(template.id, patch)} />}
    </fieldset>
  );
}

export function TemplateEditor({ template, templates, onDelete, buttonClass }: Props) {
  const [sure, setSure] = useState(false);
  const look = shownLook(template);
  const change: Change = (patch) => templates.change(template.id, patch);
  return (
    <div className="tpl">
      <NameField name={look.name} onChange={change} />
      <Colors look={look} onChange={change} />
      <Fonts label="Text font" choices={BODY_FONT_CHOICES} value={look.body} onPick={(body) => change({ body })} />
      <Fonts label="Heading font" choices={HEADING_FONT_CHOICES} value={look.heading} onPick={(heading) => change({ heading })} />
      <Picture template={template} look={look} templates={templates} buttonClass={buttonClass} />
      <button type="button" className={buttonClass} onClick={() => (sure ? onDelete() : setSure(true))}>
        {sure ? `Tap again to delete “${look.name}”` : 'Delete this template'}
      </button>
    </div>
  );
}
