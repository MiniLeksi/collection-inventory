// Settings → Looks (F8–F12): theme, font, zoom, background picture and effects. Every change shows at once and
// is remembered on this device (decision 50).
import { useEffect, useId, useState } from 'react';
import { PhotoError } from '../data/photos';
import { loadBackground, removeBackground, setBackground } from '../looks/background';
import { FONTS, type Looks } from '../looks/looks';
import { THEME_LIST } from '../looks/themes';
import { useDb } from './DbContext';
import { ZoomControl } from './ZoomControl';

interface Props {
  looks: Looks;
  onChange: (looks: Looks) => void;
  /** Called after the background picture changed, so the app shows the new one. */
  onBackgroundChanged: () => void;
  backgroundVersion: number;
}

export function LooksSection({ looks, onChange, onBackgroundChanged, backgroundVersion }: Props) {
  const db = useDb();
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<Looks>) => onChange({ ...looks, ...patch });

  useEffect(() => {
    let made: string | null = null;
    let cancelled = false;
    if (looks.background)
      void loadBackground(db).then((p) => {
        if (cancelled || !p) return;
        made = URL.createObjectURL(new Blob([p.data], { type: p.type }));
        setPreview(made);
      });
    return () => {
      cancelled = true;
      if (made) URL.revokeObjectURL(made);
      setPreview(null);
    };
  }, [db, looks.background, backgroundVersion]);

  async function choosePicture(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await setBackground(db, file);
      set({ background: true });
      onBackgroundChanged();
    } catch (e) {
      setError(e instanceof PhotoError ? e.message : 'That picture could not be used. Try a JPG or PNG.');
    }
    setBusy(false);
  }

  async function removePicture() {
    await removeBackground(db);
    set({ background: false });
    onBackgroundChanged();
  }

  return (
    <section className="sheet settings__section" aria-labelledby={`${id}-looks`}>
      <h3 className="section-title" id={`${id}-looks`}>
        Looks
      </h3>
      <p className="muted">These belong to this device, so your phone and laptop can each look their own way.</p>

      <div className="settings__block">
        <fieldset className="theme-grid">
          <legend className="settings__label">Theme</legend>
          {THEME_LIST.map((t) => (
            <label key={t.id} className="theme-option">
              <input type="radio" name={`${id}-theme`} value={t.id} checked={looks.theme === t.id} onChange={() => set({ theme: t.id })} />
              <span className="theme-option__swatch" aria-hidden="true" style={{ background: t.colors['c-bg'] }}>
                <span className="theme-option__sample" style={{ background: t.colors['c-surface'], color: t.colors['c-text'], fontFamily: t.styles['font-heading'] }}>
                  Aa
                </span>
                <span style={{ background: t.colors['c-primary'] }} />
                <span style={{ background: t.colors['cover-1-bg'] }} />
                <span style={{ background: t.colors['cover-2-bg'] }} />
              </span>
              <span className="theme-option__name">{t.name}</span>
              <span className="theme-option__note">{t.description}</span>
            </label>
          ))}
        </fieldset>
      </div>

      <div className="settings__block">
        <fieldset className="font-list">
          <legend className="settings__label">Font</legend>
          {FONTS.map((f) => (
            <label key={f.id} className="font-option">
              <input type="radio" name={`${id}-font`} value={f.id} checked={looks.font === f.id} onChange={() => set({ font: f.id })} />
              <span className="font-option__name" style={f.stack ? { fontFamily: f.stack } : undefined}>
                {f.name}
              </span>
              <span className="font-option__note">{f.note}</span>
            </label>
          ))}
        </fieldset>
      </div>

      <div className="settings__block">
        <h4 className="settings__label">Zoom</h4>
        <ZoomControl zoom={looks.zoom} onChange={(zoom) => set({ zoom })} />
        <p className="muted">On a computer, Ctrl + and Ctrl − work too, and Ctrl 0 goes back to 100 %.</p>
      </div>

      <div className="settings__block">
        <h4 className="settings__label">Background picture</h4>
        {looks.background && preview && <div className="background-preview" role="img" aria-label="Your background picture" style={{ backgroundImage: `url("${preview}")` }} />}
        <p className="muted">A light veil in the theme's colour keeps the text readable on top of it.</p>
        <div className="inline-row inline-row--wrap">
          <input
            id={`${id}-bg`}
            className="visually-hidden"
            type="file"
            accept="image/*"
            disabled={busy}
            onChange={(e) => {
              void choosePicture(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <label className="button button--secondary" htmlFor={`${id}-bg`}>
            {looks.background ? 'Choose another picture' : 'Choose a picture'}
          </label>
          {looks.background && (
            <button type="button" className="link-button link-button--danger" onClick={() => void removePicture()}>
              Remove picture
            </button>
          )}
        </div>
        {error && (
          <p className="notice notice--warn" role="alert">
            {error}
          </p>
        )}
      </div>

      <div className="settings__block">
        <label className="switch">
          <input type="checkbox" role="switch" checked={looks.effects} onChange={(e) => set({ effects: e.target.checked })} />
          Effects
        </label>
        <p className="muted">Cards and buttons glow and grow, confetti when you mark something as bought, and now and then a silly sound. Off: no motion and no sound.</p>
      </div>
    </section>
  );
}
