// Phone templates in the laptop's Settings (decision 105): make and change them on the big screen; they reach the
// phone through sync. Choosing one here only shows it; the phone keeps its own choice.
import { useState } from 'react';
import type { SyncController } from '../sync/controller';
import { useDb } from '../ui/DbContext';
import { TemplateStudio } from '../ui/TemplateStudio';
import { useArrivingPhotoUrl, useTemplates } from '../ui/useTemplates';
import { appliedLook, lookStyle } from './phoneStyle';
import './preview.css';

export function PhoneTemplatesSection({ version, sync }: { version: unknown; sync: SyncController }) {
  const db = useDb();
  const templates = useTemplates(db, version, () => sync.requestSoon());
  const [selected, setSelected] = useState('crypt');
  const applied = appliedLook(selected, templates.shown);
  const picture = useArrivingPhotoUrl(db, applied.picture, templates.shown);
  return (
    <section className="sheet settings__section" aria-labelledby="phone-templates">
      <h3 className="section-title" id="phone-templates">Phone templates</h3>
      <p>Colours, fonts and backgrounds for the phone. Choosing one here changes nothing on the phone: each device keeps its own choice.</p>
      <div className="ph-preview" aria-hidden="true" style={lookStyle({ template: selected, zoom: 100, pictures: 'big' }, applied, picture)}>
        <p className="ph-preview__title">Books and manga</p>
        <p className="ph-preview__row">
          <span>Jujutsu Kaisen, vol. 6</span>
          <span className="ph-preview__have">Have</span>
        </p>
        <p className="ph-preview__row">
          <span>Jujutsu Kaisen, vol. 7</span>
          <span className="ph-preview__miss">Missing</span>
        </p>
        <p className="ph-preview__soft">12 · you have 10 · 2 missing</p>
        <p className="ph-preview__tab">Books</p>
      </div>
      <TemplateStudio templates={templates} selected={selected} onSelect={setSelected} buttonClass="button button--secondary" />
    </section>
  );
}
