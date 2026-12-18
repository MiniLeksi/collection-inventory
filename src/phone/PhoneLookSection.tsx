// The look part of the phone's Settings (spec P6): templates, text size and picture size.
import type { PictureSize } from '../looks/phoneLook';
import { TemplateStudio } from '../ui/TemplateStudio';
import { Segmented } from './PhoneParts';
import type { usePhoneLook } from './usePhoneLook';

const PICTURES: readonly (readonly [PictureSize, string])[] = [['big', 'Big'], ['small', 'Small'], ['off', 'Off']];

export function PhoneLookSection({ phoneLook }: { phoneLook: ReturnType<typeof usePhoneLook> }) {
  const { look, change, templates } = phoneLook;
  return (
    <section className="ph-look" aria-label="Look">
      <h3 className="ph-sheet__title">Look</h3>
      <TemplateStudio templates={templates} selected={look.template} onSelect={(template) => change({ template })} buttonClass="ph-btn" />
      <label className="ph-zoom">
        <span className="tpl-row">
          <span className="tpl-grow">Text size</span>
          <span>{look.zoom}%</span>
        </span>
        <input type="range" min={80} max={160} step={5} aria-label="Text size" value={look.zoom} onChange={(e) => change({ zoom: Number(e.target.value) })} />
      </label>
      <h4 className="ph-choices__title">Pictures</h4>
      <Segmented label="Pictures" options={PICTURES} value={look.pictures} onChange={(pictures) => change({ pictures })} />
      <p className="ph-line">Kept on this phone only. The laptop keeps its own look. Text size and pictures stay the same in every template.</p>
    </section>
  );
}
