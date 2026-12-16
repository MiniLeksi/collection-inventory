// ---- the phone's look (request 83): eight ready themes, and up to six templates of your own with your colours,
// fonts and a background picture. Text size and picture size are for your eyes, so they stay the same in every template.
// All of it is kept on this phone only, never synced (like decision 50). The real app keeps the pictures in its database.
const PHHEX = /^#[0-9a-f]{6}$/i;
const phRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const phHex = (r) => '#' + r.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const phMix = (a, b, t) => { const x = phRgb(a), y = phRgb(b); return phHex(x.map((v, i) => v + (y[i] - v) * t)); };
const phLum = (h) => { const [r, g, b] = phRgb(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const phCon = (a, b) => { const x = phLum(a), y = phLum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Everything else follows from five colours: background, text, accent, the Have mark and the Missing mark.
// The softer text and the red behind "You don't have it" are worked out so they stay readable (4.5 to 1 at least).
const phDerive = (n, o) => {
  const { bg, ink, gold, have, miss } = o, card = phMix(bg, ink, 0.07);
  let soft = ink, missBg = bg;
  for (let t = 0.45; t > 0.01; t -= 0.05) { const x = phMix(ink, bg, t); if (phCon(x, bg) >= 4.5 && phCon(x, card) >= 4.5) { soft = x; break; } }
  for (let t = 0.35; t > 0.01; t -= 0.05) { const x = phMix(bg, miss, t); if (phCon(ink, x) >= 4.5) { missBg = x; break; } }
  return { n, bg, card, bar: phMix(bg, ink, 0.035), ink, soft, line: phMix(bg, ink, 0.16), have, haveInk: phCon(have, bg) >= phCon(have, ink) ? bg : ink, miss, missBg, gold };
};
const PHTHEMES = {
  crypt: { n: 'Crypt', bg: '#0f0d10', card: '#1c171a', bar: '#151114', ink: '#e4dac6', soft: '#b3a796', line: '#2f292c', have: '#d8cdb8', haveInk: '#141113', miss: '#f0b9a8', missBg: '#4a1a1e', gold: '#f0c987' },
  candle: { n: 'Candle', bg: '#140e09', card: '#22180f', bar: '#1a120b', ink: '#f0e2c8', soft: '#c4ab86', line: '#3a2b1d', have: '#e3c48f', haveInk: '#1a120b', miss: '#f2b49a', missBg: '#4d2312', gold: '#f2b65e' },
  moon: { n: 'Moonlight', bg: '#0b0f15', card: '#151b24', bar: '#10151c', ink: '#dde3ea', soft: '#9ba7b5', line: '#232d3a', have: '#c9d4e0', haveInk: '#0b0f15', miss: '#e7b3b0', missBg: '#3b1c25', gold: '#b9cde6' },
  absinthe: phDerive('Absinthe', { bg: '#0c120e', ink: '#dfe6d6', gold: '#b7d68c', have: '#cfe0c0', miss: '#e8b4a6' }),
  oxblood: phDerive('Oxblood', { bg: '#170b0c', ink: '#ecdcd6', gold: '#e0a87a', have: '#e2cfc8', miss: '#f1b0a0' }),
  ash: phDerive('Ash', { bg: '#151515', ink: '#e6e3de', gold: '#d9c9a3', have: '#d6d2cb', miss: '#eab0a6' }),
  velvet: phDerive('Velvet', { bg: '#120d17', ink: '#e6def0', gold: '#cdb4e8', have: '#d9cfe6', miss: '#efb3b8' }),
  parchment: phDerive('Parchment', { bg: '#efe6d4', ink: '#231b14', gold: '#7a4a12', have: '#3a2c20', miss: '#8e2a1e' }), // light, for bright shops
};
const PHBODY = { alegreya: ['Alegreya Sans', "'Alegreya Sans','Segoe UI',sans-serif"], atkinson: ['Atkinson', "'Atkinson Hyperlegible',sans-serif"], literata: ['Literata', 'Literata,Georgia,serif'], system: ['iPhone font', '-apple-system,system-ui,sans-serif'] };
const PHHEAD = { grenze: ['Grenze', 'Grenze,Georgia,serif'], fell: ['IM Fell', "'IM Fell English',Georgia,serif"], cinzel: ['Cinzel', 'Cinzel,Georgia,serif'], same: ['Same as text', ''] };
const PHCOLS = [['bg', 'Background'], ['ink', 'Text'], ['gold', 'Accent'], ['have', 'Have mark'], ['miss', 'Missing mark']];
const PHOWN = 6, PHBG = 'shelf-phone-bg:', PHIMG = new Map();
const phOwnOk = (x) => !!x && typeof x.id === 'string' && /^o\d+$/.test(x.id) && PHCOLS.every(([k]) => PHHEX.test(x[k] || '')) && !!PHBODY[x.body] && !!PHHEAD[x.head];
const phOwnClean = (l) => (Array.isArray(l) ? l.filter(phOwnOk).slice(0, PHOWN).map((x) => ({
  id: x.id, n: String(x.n || 'My look').slice(0, 30), ...Object.fromEntries(PHCOLS.map(([k]) => [k, x[k].toLowerCase()])), body: x.body, head: x.head, img: !!x.img, dim: Math.max(0, Math.min(90, Math.round(+x.dim || 0))),
})) : []);
const phZoom = (o) => { const z = Math.round(+o.zoom / 5) * 5; return z >= 80 && z <= 160 ? z : ({ m: 115, l: 130 })[o.size] || 100; };
const phOwnNow = (pl) => pl.own.find((x) => x.id === pl.theme) || null;
const phImg = (id) => {
  if (!PHIMG.has(id)) { let d = ''; try { d = (disk() && disk().getItem(PHBG + id)) || ''; } catch (e) { d = ''; } PHIMG.set(id, d.startsWith('data:' + 'image/') ? d : ''); }
  return PHIMG.get(id);
};
// The look in use: colours, fonts, background picture
const phLook = (pl) => {
  const o = phOwnNow(pl), T = o ? phDerive(o.n, o) : PHTHEMES[pl.theme] || PHTHEMES.crypt;
  const body = PHBODY[o ? o.body : 'alegreya'][1], head = PHHEAD[o ? o.head : 'grenze'][1] || body;
  return { T: { ...T, field: phLum(T.bg) < 0.2 ? phMix(T.bg, '#000000', 0.5) : phMix(T.bg, T.ink, 0.08) }, body, head, img: o && o.img ? phImg(o.id) : '', dim: o ? o.dim : 0, own: o };
};
const phSay = (c, t) => c.setState({ pLookSay: t });
const phEdit = (c, ch) => { const pl = c.state.pl; phSet(c, { own: pl.own.map((x) => (x.id === pl.theme ? { ...x, ...ch } : x)) }); };
// Make your own: a copy of the look you see now, which you can then change
const phMake = (c) => {
  const pl = c.state.pl, L = phLook(pl);
  if (pl.own.length >= PHOWN) { phSay(c, 'You can keep ' + PHOWN + ' templates. Delete one first.'); return; }
  let id = 'o' + Date.now(); while (pl.own.some((x) => x.id === id)) id = 'o' + (+id.slice(1) + 1);
  const o = { id, n: 'My look ' + (pl.own.length + 1), ...Object.fromEntries(PHCOLS.map(([k]) => [k, L.T[k]])), body: L.own ? L.own.body : 'alegreya', head: L.own ? L.own.head : 'grenze', img: false, dim: 70 };
  if (L.own && L.own.img && L.img) { try { disk().setItem(PHBG + id, L.img); PHIMG.set(id, L.img); o.img = true; o.dim = L.own.dim; } catch (e) { /* the copy just has no picture */ } }
  phSet(c, { own: pl.own.concat(o), theme: id }); phSay(c, '');
};
const phDelete = (c) => {
  const pl = c.state.pl, o = phOwnNow(pl);
  if (!o) return;
  if (c.state.pDel !== o.id) { c.setState({ pDel: o.id }); return; }
  try { if (disk()) disk().removeItem(PHBG + o.id); } catch (e) { /* nothing to remove */ }
  PHIMG.delete(o.id); c.setState({ pDel: '' }); phSet(c, { own: pl.own.filter((x) => x.id !== o.id), theme: 'crypt' });
};
// A background picture from the phone's photos. Made small first; it stays on this phone
const phBgPick = (c, read = readPicture) => {
  const o = phOwnNow(c.state.pl);
  if (!o) return;
  read(c, 'Background picture', 1400, (p) => {
    const d = c.state.hp[p], hp = { ...c.state.hp }; delete hp[p]; c.setState({ hp });
    try { disk().setItem(PHBG + o.id, d); } catch (e) { phSay(c, 'That picture is too big to keep on this phone. Try another one.'); return; }
    PHIMG.set(o.id, d); phEdit(c, { img: true, dim: o.img ? o.dim : 70 }); phSay(c, '');
  });
};
const phBgDrop = (c) => { const o = phOwnNow(c.state.pl); if (!o) return; try { disk().removeItem(PHBG + o.id); } catch (e) { /* gone already */ } PHIMG.delete(o.id); phEdit(c, { img: false }); };
// What the Look sheet shows
const phLookView = (c, pl, L, T) => {
  const o = L.own, tile = (k, t, n, on, go) => ({
    n, on: on ? 'true' : 'false', go,
    style: 'min-width:0;min-height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:4px;border-radius:10px;font:inherit;font-weight:800;font-size:.8em;overflow:hidden;background:' + t.bg + ';color:' + t.ink + ';border:' + (on ? '2px solid ' + t.gold : '1px solid ' + t.line),
    dot: 'width:30px;height:10px;border-radius:5px;background:linear-gradient(90deg,' + t.have + ' 50%,' + t.gold + ' 50%)',
  });
  const chip = (l, now, go, fam) => Object.entries(l).map(([k, v]) => ({
    n: v[0], on: k === now ? 'true' : 'false', go: () => go(k),
    style: 'min-height:42px;padding:0 12px;border-radius:999px;font:inherit;font-size:.95em;font-weight:700;' + (fam ? 'font-family:' + (v[1] || L.body) + ';' : '') + (k === now ? 'border:1.5px solid ' + T.have + ';background:' + T.have + ';color:' + T.haveInk : 'border:1.5px solid ' + T.line + ';background:transparent;color:' + T.ink),
  }));
  const bad = o && phCon(o.ink, o.bg) < 4.5, best = o ? (phCon('#f2ece2', o.bg) >= phCon('#16110d', o.bg) ? '#f2ece2' : '#16110d') : '';
  return {
    tpls: Object.entries(PHTHEMES).map(([k, t]) => tile(k, t, t.n, k === pl.theme, () => { phSet(c, { theme: k }); phSay(c, ''); c.setState({ pDel: '' }); }))
      .concat(pl.own.map((x) => tile(x.id, phDerive(x.n, x), x.n, x.id === pl.theme, () => { phSet(c, { theme: x.id }); phSay(c, ''); c.setState({ pDel: '' }); }))),
    makeGo: () => phMake(c), makeT: o ? 'Copy this template' : 'Make your own from this', lookSay: c.state.pLookSay || '', hasLookSay: !!c.state.pLookSay,
    isOwn: !!o, isBuilt: !o, ownN: o ? o.n : '', ownName: (e) => phEdit(c, { n: String(e.target.value).slice(0, 30) || 'My look' }),
    cols: o ? PHCOLS.map(([k, n]) => ({ n, v: o[k], aria: n + ' colour', go: (e) => { if (PHHEX.test(e.target.value)) phEdit(c, { [k]: e.target.value.toLowerCase() }); } })) : [],
    warn: !!bad, warnT: 'The text is hard to read on this background.', fixGo: () => phEdit(c, { ink: best }),
    bodies: o ? chip(PHBODY, o.body, (k) => phEdit(c, { body: k }), true) : [],
    heads: o ? chip(PHHEAD, o.head, (k) => phEdit(c, { head: k }), true) : [],
    hasImg: !!(o && o.img), bgGo: () => phBgPick(c), bgDrop: () => phBgDrop(c), bgT: o && o.img ? 'Another picture' : 'Choose a picture',
    dim: o ? String(o.dim) : '0', dimT: (o ? o.dim : 0) + '%', dimGo: (e) => phEdit(c, { dim: Math.max(0, Math.min(90, Math.round(+e.target.value) || 0)) }),
    delT: o && c.state.pDel === o.id ? 'Tap again to delete “' + o.n + '”' : 'Delete this template', delGo: () => phDelete(c),
    zoom: String(pl.zoom), zoomT: pl.zoom + '%', zoomGo: (e) => { const z = Math.round(+e.target.value / 5) * 5; if (z >= 80 && z <= 160) phSet(c, { zoom: z }); },
  };
};
