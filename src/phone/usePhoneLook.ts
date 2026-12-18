// This device's look (spec P6, T3 and T4): the chosen template, text size and picture size, applied at once and kept
// on this device only.
import { useState } from 'react';
import { loadPhoneLook, savePhoneLook, type PhoneLook } from '../looks/phoneLook';
import { hardToRead } from '../looks/phoneTheme';
import type { SyncController } from '../sync/controller';
import { useDb } from '../ui/DbContext';
import { useArrivingPhotoUrl, useTemplates } from '../ui/useTemplates';
import { appliedLook, lookStyle } from './phoneStyle';

export function usePhoneLook(version: unknown, sync: SyncController) {
  const db = useDb();
  const [look, setLook] = useState(loadPhoneLook);
  const templates = useTemplates(db, version, () => sync.requestSoon());
  const applied = appliedLook(look.template, templates.shown);
  const picture = useArrivingPhotoUrl(db, applied.picture, version);
  const change = (patch: Partial<PhoneLook>) => {
    const next = { ...look, ...patch };
    savePhoneLook(next); // saved first: the next sync reads it to fetch this template's picture
    setLook(next);
    if (patch.template) sync.requestSoon();
  };
  const faint = hardToRead(applied.palette.ink, applied.palette.bg);
  return { look, change, templates, faint, style: lookStyle(look, applied, picture) };
}
