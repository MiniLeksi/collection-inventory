// How the chosen template becomes what the phone looks like (spec P6, T3, T4 and T6).
import { describe, expect, it } from 'vitest';
import type { Template } from '../domain/template';
import { READY_TEMPLATES } from '../looks/phoneTheme';
import type { PhoneLook } from '../looks/phoneLook';
import { appliedLook, lookStyle } from './phoneStyle';

const own: Template = { id: 'mine', name: 'Night', createdAt: '2026-01-01T00:00:00Z', bg: '#101820', ink: '#f0f0f0', accent: '#ffcc00', have: '#aaddaa', miss: '#ffaaaa', body: 'literata', heading: 'cinzel', dim: 40 };
const look: PhoneLook = { template: 'mine', zoom: 130, pictures: 'small' };
const vars = (l: PhoneLook, list: Template[], url?: string) => lookStyle(l, appliedLook(l.template, list), url) as Record<string, string | number>;

describe('the look in use', () => {
  it('takes a ready template’s colours', () => {
    const v = vars({ ...look, template: 'parchment' }, []);
    expect(v['--ph-bg']).toBe(READY_TEMPLATES.parchment.palette.bg);
    expect(v['--ph-soft']).toBe(READY_TEMPLATES.parchment.palette.soft);
  });
  it('takes my template’s colours and fonts', () => {
    const v = vars(look, [own]);
    expect(v['--ph-bg']).toBe('#101820');
    expect(v['--ph-accent']).toBe('#ffcc00');
    expect(v['--ph-font-body']).toContain('Literata');
    expect(v['--ph-font-head']).toContain('Cinzel');
  });
  it('falls back to Crypt when my template is gone (T4)', () => expect(vars(look, [])['--ph-bg']).toBe(READY_TEMPLATES.crypt.palette.bg));
  it('shows the standard font and colour for values it does not know (T6)', () => {
    const v = vars(look, [{ ...own, body: 'comic', heading: 'wingdings', ink: 'red' }]);
    expect(v['--ph-font-body']).toContain('Alegreya Sans');
    expect(v['--ph-font-head']).toContain('Grenze');
    expect(v['--ph-ink']).toBe(READY_TEMPLATES.crypt.palette.ink);
  });
  it('uses the text font for headings when asked to', () => {
    const v = vars(look, [{ ...own, heading: 'same' }]);
    expect(v['--ph-font-head']).toBe(v['--ph-font-body']);
  });
  it('lays the background picture under the colour, darkened as chosen', () => {
    const v = vars(look, [{ ...own, picture: 'a'.repeat(64) }], 'blob:pic');
    expect(v['--ph-image']).toBe('linear-gradient(rgb(16 24 32 / 0.4), rgb(16 24 32 / 0.4)), url("blob:pic")');
  });
  it('has no picture when there is none, or it has not arrived', () => {
    expect(vars(look, [own])['--ph-image']).toBe('none');
    expect(vars(look, [{ ...own, picture: 'a'.repeat(64) }])['--ph-image']).toBe('none');
  });
  it('keeps the current page and the focus ring visible when the accent is too close to the background', () => {
    expect(vars(look, [{ ...own, accent: '#111a22' }])['--ph-accent']).toBe('#f0f0f0');
  });
  it('sets the text size and picture size of this device', () => {
    expect(vars(look, [own])).toMatchObject({ '--ph-zoom': 1.3, '--ph-pic': '44px' });
  });
});
