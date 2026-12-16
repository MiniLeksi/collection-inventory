// ---- the iPhone (decisions 93 to 97): four pages to look things up, mostly in a shop. It changes nothing.
// Everything is entered on the laptop and comes here through sync. In this prototype the phone reads the same saved
// room as the laptop, and reads it again when the laptop changes it in another tab: that stands in for the sync.
const PHKEY = 'shelf-phone'; // how the phone looks and is arranged: kept on this phone only, never synced
const PHTHEMES = {
  crypt: { n: 'Crypt', bg: '#0f0d10', card: '#1c171a', bar: '#151114', ink: '#e4dac6', soft: '#b3a796', line: '#2f292c', have: '#d8cdb8', haveInk: '#141113', miss: '#f0b9a8', missBg: '#4a1a1e', gold: '#f0c987' },
  candle: { n: 'Candle', bg: '#140e09', card: '#22180f', bar: '#1a120b', ink: '#f0e2c8', soft: '#c4ab86', line: '#3a2b1d', have: '#e3c48f', haveInk: '#1a120b', miss: '#f2b49a', missBg: '#4d2312', gold: '#f2b65e' },
  moon: { n: 'Moonlight', bg: '#0b0f15', card: '#151b24', bar: '#10151c', ink: '#dde3ea', soft: '#9ba7b5', line: '#232d3a', have: '#c9d4e0', haveInk: '#0b0f15', miss: '#e7b3b0', missBg: '#3b1c25', gold: '#b9cde6' },
};
const PHSIZE = { s: ['Normal', 1], m: ['Large', 1.15], l: ['Largest', 1.3] };
const PHPIC = { big: ['Big', 64], small: ['Small', 44], off: ['Off', 0] };
const PHTABS = [
  ['books', 'Books', 'M4 4h4v16H4ZM10 4h4v16h-4ZM15.5 5.2l3.7-1 4 15.4-3.7 1Z'],
  ['cds', 'CDs', 'M12 2a10 10 0 1 0 .01 0ZM12 9a3 3 0 1 0 .01 0Z'],
  ['figs', 'Figures', 'M12 2.5a3.5 3.5 0 1 0 .01 0ZM6 21.5v-6a6 6 0 0 1 12 0v6Z'],
  ['find', 'Search', 'M10 3a7 7 0 1 0 .01 0ZM15.2 15.2 21 21'],
];
const PHPAGE = { books: 'Books and manga', cds: 'CDs', figs: 'Figures and Pops' };
// each page's own search box looks only through that page (request 79)
const PHLOW = { books: 'books and manga', cds: 'CDs', figs: 'figures and Pops' };
const PHFIND = { books: 'Title or author', cds: 'Album or artist', figs: 'Character, name or anime' };
const PHSHOW = [['all', 'All'], ['have', 'Have'], ['miss', 'Missing']];
const PHGROUP = { books: [['series', 'Series'], ['by', 'Author'], ['none', 'None']], cds: [['by', 'Artist'], ['none', 'None']], figs: [['from', 'Anime'], ['kind', 'Kind'], ['none', 'None']] };
const PHSORT = { books: [['name', 'Name'], ['by', 'Author']], cds: [['name', 'Album'], ['by', 'Artist']], figs: [['name', 'Name'], ['from', 'Anime'], ['year', 'Year']] };
// what the Search page looks through (request 80): you pick; at first manga, figures and Funko Pops
const PHCATS = [['manga', 'Manga'], ['book', 'Books'], ['cd', 'CDs'], ['fig', 'Figures'], ['pop', 'Funko Pops']];
const phCat = (i) => (i.kind === 'Manga' ? 'manga' : i.kind === 'CD' ? 'cd' : i.k === 'book' ? 'book' : i.k);
const phStart = () => ({ tab: 'find', cats: ['manga', 'fig', 'pop'], show: 'all', group: { books: 'series', cds: 'by', figs: 'from' }, sort: { books: 'name', cds: 'name', figs: 'name' }, theme: 'crypt', size: 's', pics: 'big' });
// What was kept, checked: a value that no longer exists falls back to the first choice
const phRead = () => {
  const d = phStart(), ok = (l, v, f) => (l.some((o) => o[0] === v) ? v : f);
  let o = null;
  try { o = JSON.parse((disk() && disk().getItem(PHKEY)) || 'null'); } catch (e) { o = null; }
  if (!o || typeof o !== 'object') return d;
  const kinds = ['books', 'cds', 'figs'];
  return {
    tab: ok(PHTABS, o.tab, d.tab), show: ok(PHSHOW, o.show, d.show),
    cats: Array.isArray(o.cats) && o.cats.some((k) => PHCATS.some((x) => x[0] === k)) ? PHCATS.map((x) => x[0]).filter((k) => o.cats.includes(k)) : d.cats,
    group: Object.fromEntries(kinds.map((k) => [k, ok(PHGROUP[k], o.group && o.group[k], d.group[k])])),
    sort: Object.fromEntries(kinds.map((k) => [k, ok(PHSORT[k], o.sort && o.sort[k], d.sort[k])])),
    theme: PHTHEMES[o.theme] ? o.theme : d.theme, size: PHSIZE[o.size] ? o.size : d.size, pics: PHPIC[o.pics] ? o.pics : d.pics,
  };
};
const phSet = (c, o) => {
  const pl = { ...c.state.pl, ...o };
  try { if (disk()) disk().setItem(PHKEY, JSON.stringify(pl)); } catch (e) { /* the look is only lost on a reload */ }
  c.setState({ pl });
};
// Filter (request 82): pick one artist, album, manga series or anime by tapping, or narrow the list by typing.
// CDs: artist or album. Books: manga series only. Figures: anime or manga. Not kept once the app is closed.
const PHFILT = { books: [['s', 'Manga series']], cds: [['by', 'Artists'], ['id', 'Albums']], figs: [['from', 'Anime or manga']] };
const phFv = (k, t) => { const i = IT[k]; return t === 's' ? (i.kind === 'Manga' && i.s && S[i.s] ? i.s : '') : t === 'id' ? k : (t === 'by' ? i.by : i.from) || ''; };
const phFn = (t, v) => (t === 's' ? S[v].n : t === 'id' ? IT[v].n : v);
const phFilt = (c, tab, t, v) => { const pf = { ...(c.state.pf || {}) }; if (t) pf[tab] = { t, v }; else delete pf[tab]; c.setState({ pf, pSheet: '', pfq: '' }); };
const phPl = (c) => { if (!c.state.pl) c.state = { ...c.state, pl: phRead() }; return c.state.pl; };
// the search hits, only in the categories that are on; and the categories that hold the rest
const phCats = (c, ids) => { const on = new Set(phPl(c).cats); return { hs: ids.filter((k) => on.has(phCat(IT[k]))), off: PHCATS.map((x) => x[0]).filter((k) => !on.has(k) && ids.some((x) => phCat(IT[x]) === k)) }; };
const phCatNames = (l) => { const n = l.map((k) => PHCATS.find((x) => x[0] === k)[1]); return n.length > 1 ? n.slice(0, -1).join(', ') + ' and ' + n[n.length - 1] : n[0] || ''; };
const phKind = (i) => (i.kind === 'CD' ? 'cds' : i.k === 'book' ? 'books' : 'figs');
const phBy = (i) => (i.k === 'book' ? i.by : i.from) || '';
const phMeta = (i) => (i.kind === 'Manga' ? i.by + (i.v != null ? ' · Volume ' + i.v : '')
  : i.k === 'book' ? i.by : i.k === 'pop' ? i.from + ' · Pop ' + i.no : [i.from, i.line, i.y].filter(Boolean).join(' · '));
const phAZ = (a, b) => String(a).localeCompare(String(b), 'en', { numeric: true, sensitivity: 'base' });
// The heading a thing goes under. '' means no headings at all.
const phGroupOf = (i, g) => (g === 'series' ? (i.s && S[i.s] ? S[i.s].n : 'Other books') : g === 'by' || g === 'from' ? phBy(i) || 'Unknown'
  : g === 'kind' ? (i.k === 'pop' ? 'Funko Pops' : 'Figures') : '');
const phOrder = (ids, sort) => ids.slice().sort((a, b) => {
  const p = IT[a], q = IT[b];
  if (p.s && p.s === q.s && p.v != null && q.v != null && sort !== 'by') return p.v - q.v; // volumes of a series stay in order
  if (sort === 'year') return (q.y || 0) - (p.y || 0) || phAZ(p.n, q.n);
  if (sort === 'by' || sort === 'from') return phAZ(phBy(p), phBy(q)) || (p.s === q.s && p.v != null && q.v != null ? p.v - q.v : phAZ(p.n, q.n));
  return phAZ(p.n, q.n);
});
const phThumbW = (i, pw) => (!pw ? 0 : i.k === 'book' && i.kind !== 'CD' ? Math.round(pw * 0.7) : pw);
const phRow = (c, k, pw, T) => {
  const i = IT[k], st = c.stat(k), own = st === 'own', w = phThumbW(i, pw), t = w ? c.thumb(k, w) : null;
  return {
    id: k, n: i.n, meta: phMeta(i), st: own ? 'Have' : 'Missing', price: !own && st === 'want' ? 'up to ' + worth(k) : '',
    aria: i.n + '. ' + phMeta(i) + '. ' + (own ? 'You have it' : 'You do not have it') + '. Open it',
    pic: !!t, pc: !!(t && t.pc), pcC: t ? t.pcC : '', pcS: t ? t.pcS : '', pcI: !!(t && t.pcI), pcM: t ? t.pcM : '', pcMS: t ? t.pcMS : '', pcBox: t ? t.pcBox + ';border-radius:3px' : '',
    stS: 'flex:none;padding:3px 9px;border-radius:999px;font-size:.82em;font-weight:800;' + (own ? 'background:' + T.have + ';color:' + T.haveInk : 'border:1.5px solid ' + T.miss + ';color:' + T.miss),
    go: () => c.setState({ pOpen: k }),
  };
};
// One list page: what is shown, in which groups, in which order
const phList = (c, tab, pl, T, pw) => {
  const all = listed(c).filter((k) => phKind(IT[k]) === tab), own = (k) => c.stat(k) === 'own';
  const pq = ((c.state.pq || {})[tab] || '').trim(), hit = pq ? new Set(seek(c, pq)) : null;
  const f = (c.state.pf || {})[tab], fit = (k) => !f || phFv(k, f.t) === f.v;
  const ids = all.filter((k) => fit(k) && (!hit || hit.has(k)) && (pl.show === 'have' ? own(k) : pl.show === 'miss' ? !own(k) : true));
  const g = pl.group[tab], sort = g === 'series' ? 'name' : pl.sort[tab], fold = hit || f ? {} : c.state.pFold || {};
  const by = new Map();
  for (const k of phOrder(ids, sort)) { const h = phGroupOf(IT[k], g); if (!by.has(h)) by.set(h, []); by.get(h).push(k); }
  const heads = [...by.keys()].sort((a, b) => (a === 'Other books') - (b === 'Other books') || phAZ(a, b));
  const groups = heads.map((h) => {
    const l = by.get(h), every = all.filter((k) => phGroupOf(IT[k], g) === h), have = every.filter(own), key = tab + ':' + g + ':' + h, open = !fold[key];
    const vols = g === 'series' && h !== 'Other books' && every.every((k) => IT[k].v != null), miss = every.filter((k) => !own(k));
    return {
      key, head: !!h, n: h, open: open ? 'true' : 'false', rows: open ? l.map((k) => phRow(c, k, pw, T)) : [],
      count: have.length + ' of ' + every.length,
      sum: vols ? (miss.length ? 'Missing ' + runs(miss.map((k) => IT[k].v).sort((a, b) => a - b)) : 'Nothing missing') : '',
      go: () => { if (!hit && !f) c.setState({ pFold: { ...fold, [key]: open } }); },
    };
  });
  const n = all.filter(own).length;
  const found = hit ? all.filter((k) => fit(k) && hit.has(k)) : [], mine = all.filter(fit), m = mine.filter(own).length;
  return {
    groups,
    line: hit ? (found.length ? found.length + ' found · you have ' + found.filter(own).length : 'Nothing found on this page') : f ? mine.length + ' · you have ' + m + (mine.length > m ? ' · ' + (mine.length - m) + ' missing' : '') : all.length + ' · you have ' + n + (all.length > n ? ' · ' + (all.length - n) + ' missing' : ''),
    empty: !ids.length,
    emptyT: hit ? (found.length ? 'None of them under “' + PHSHOW.find((o) => o[0] === pl.show)[1] + '”.' : 'Check the spelling once, or look in Search: it covers every page.')
      : pl.show === 'miss' ? 'Nothing missing here.' : pl.show === 'have' ? 'You have none of these yet.' : 'Nothing here yet. Add things on the laptop.',
  };
};
// One thing, all of it
const phItem = (c, k, T, vw) => {
  const i = IT[k], st = c.stat(k), own = st === 'own', W = Math.min(vw - 48, 330), cd = i.kind === 'CD';
  let where = '';
  try { where = own || st === 'kept' ? c.where(k) : ''; } catch (e) { where = ''; }
  const facts = [
    ['Kind', i.kind], ['Series', i.s && S[i.s] ? S[i.s].n : ''], ['Volume', i.v != null ? String(i.v) : ''], [cd ? 'Artist' : 'Author', i.k === 'book' ? i.by : ''],
    ['Anime or manga', i.k !== 'book' ? i.from : ''], ['Line', i.line || ''], ['Pop number', i.no != null ? String(i.no) : ''], ['Year', i.y ? String(i.y) : ''],
    ['At home', where.replace(/[.]$/, '')],
  ].filter(([, v]) => v).map(([t, v]) => ({ t, v }));
  const half = Math.floor((W - 14) / 2), pw = cd ? half : i.k === 'book' ? Math.round(W * 0.6) : Math.round(W * 0.66), t = c.thumb(k, pw), d = cd ? discArt(k, half) : null;
  return {
    pItem: true, pN: i.n, pMeta: phMeta(i), pFacts: facts, pOwn: own,
    pSee: phKind(i) !== 'find' && !!(i.kind === 'Manga' && i.s && S[i.s] || i.kind === 'CD' && i.by || i.k !== 'book' && i.from),
    pSeeT: i.kind === 'Manga' && i.s && S[i.s] ? 'All of ' + S[i.s].n : i.kind === 'CD' ? 'All by ' + i.by : 'All from ' + i.from,
    pSeeGo: () => { const tb = phKind(i), t = i.kind === 'Manga' ? 's' : i.kind === 'CD' ? 'by' : 'from'; phSet(c, { tab: tb }); c.setState({ pOpen: '', pq: { ...(c.state.pq || {}), [tb]: '' } }); phFilt(c, tb, t, phFv(k, t)); },
    pAnsT: own ? 'You have it' : st === 'want' ? 'You don’t have it. Pay up to ' + worth(k) : 'You don’t have it',
    pBig: { ...t, pcBox: t.pcBox + ';border-radius:4px;box-shadow:0 10px 26px rgb(0 0 0 / .5)' },
    pDisc: cd, pDiscBox: cd ? 'position:relative;flex:none;width:' + half + 'px;height:' + half + 'px;border-radius:50%;overflow:hidden;box-shadow:0 10px 26px rgb(0 0 0 / .5)' : '',
    pCdC: d ? d.cdC : '', pCdS: d ? d.cdS : '', pRing: d ? d.ring : '',
    pAns: 'margin:0;padding:12px 14px;border-radius:10px;font-weight:800;font-size:1.15em;' + (own ? 'background:' + T.have + ';color:' + T.haveInk : 'background:' + T.missBg + ';color:' + T.ink),
    pClose: () => c.setState({ pOpen: '' }),
  };
};
const phSeg = (l, now, go, T) => l.map(([v, n]) => ({
  n, on: v === now ? 'true' : 'false', go: () => go(v),
  style: 'flex:1;min-width:0;min-height:40px;padding:0 6px;border:0;border-radius:8px;font:inherit;font-size:.88em;font-weight:800;white-space:nowrap;' + (v === now ? 'background:' + T.have + ';color:' + T.haveInk : 'background:transparent;color:' + T.ink),
}));
const phoneView = (c, A) => {
  phPl(c);
  const s = c.state, pl = s.pl, T = PHTHEMES[pl.theme], z = PHSIZE[pl.size][1], pw = Math.round(PHPIC[pl.pics][1] * Math.min(z, 1.15)), tab = pl.tab, vw = Math.min(s.vw || 390, 700);
  LOOK = s.look; MYPIC = s.hp; // your own photos from the laptop
  const list = tab !== 'find' ? phList(c, tab, pl, T, pw) : null, q = s.q.trim();
  const found = tab === 'find' && q ? ['books', 'cds', 'figs'].map((k) => {
    const ids = phOrder(phCats(c, s.hs).hs.filter((x) => phKind(IT[x]) === k), 'name');
    return { key: 'find:' + k, head: true, n: PHPAGE[k], count: ids.filter((x) => c.stat(x) === 'own').length + ' of ' + ids.length, sum: '', open: 'true', rows: ids.map((x) => phRow(c, x, pw, T)), go: () => {} };
  }).filter((g) => g.rows.length) : [];
  const btn = 'min-height:44px;padding:0 14px;border:1px solid ' + T.line + ';border-radius:10px;background:' + T.card + ';color:' + T.ink + ';font:inherit;font-weight:800;font-size:.9em';
  const sheet = s.pSheet || '', gl = tab !== 'find' ? PHGROUP[tab] : [], sl = tab !== 'find' ? PHSORT[tab] : [];
  const name = (l, v) => (l.find((o) => o[0] === v) || ['', ''])[1];
  const open = s.pOpen && IT[s.pOpen] ? phItem(c, s.pOpen, T, vw) : { pItem: false };
  return {
    phone: true, desk: false, ...A, ...open,
    phPage: 'position:relative;width:100%;height:' + Math.max(380, s.vh) + 'px;display:flex;flex-direction:column;overflow:hidden;background:' + T.bg + ';color:' + T.ink + ";font-family:'Alegreya Sans','Segoe UI',sans-serif;font-weight:500;font-size:" + (17 * z).toFixed(1) + 'px;font-variant-numeric:lining-nums;-webkit-text-size-adjust:100%',
    phHead: 'flex:none;box-sizing:border-box;padding:' + (10 + c.bar()) + 'px 16px 10px;background:' + T.bg + ';border-bottom:1px solid ' + T.line + ';display:flex;flex-direction:column;gap:10px',
    phTop: 'display:flex;align-items:center;gap:10px', phTitle: 'flex:1;min-width:0;margin:0;font-size:1.75em;line-height:1.05;font-weight:400',
    phLine: 'margin:0;color:' + T.soft + ';font-size:.9em', phBtn: btn, phSegBox: 'display:flex;gap:2px;padding:3px;border-radius:11px;background:' + T.card,
    phScroll: 'flex:1;min-height:0;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:0 0 24px',
    phGroupS: 'position:sticky;top:0;z-index:2;display:flex;align-items:center;gap:10px;width:100%;box-sizing:border-box;min-height:46px;padding:6px 16px;border:0;border-bottom:1px solid ' + T.line + ';background:' + T.bar + ';color:' + T.ink + ';font:inherit;text-align:left',
    phRowS: 'display:flex;align-items:center;gap:12px;width:100%;box-sizing:border-box;min-height:' + Math.max(56, Math.round(pw * 1.05) + 12) + 'px;padding:6px 16px;border:0;border-bottom:1px solid ' + T.line + ';background:transparent;color:' + T.ink + ';font:inherit;text-align:left',
    phSoft: 'color:' + T.soft, phGold: 'color:' + T.gold + ';font-weight:800;font-size:.85em',
    phBar: 'flex:none;display:flex;border-top:1px solid ' + T.line + ';background:' + T.bar + ';padding:4px 4px max(8px, env(safe-area-inset-bottom))',
    phTabs: PHTABS.map(([k, n, d]) => ({
      n, d, on: k === tab ? 'page' : 'false', go: () => { phSet(c, { tab: k }); c.setState({ pOpen: '', pSheet: '' }); if (k === 'find' && typeof document !== 'undefined') setTimeout(() => { const f = document.querySelector('[data-phfind]'); if (f) f.focus(); }, 60); },
      style: 'flex:1;display:flex;flex-direction:column;align-items:center;gap:2px;min-height:52px;padding:4px 0;border:0;background:none;font:inherit;font-size:.72em;font-weight:800;color:' + (k === tab ? T.gold : T.soft),
    })),
    isFind: tab === 'find', isList: tab !== 'find', phT: tab === 'find' ? 'Do I have this?' : PHPAGE[tab], phL: list ? list.line : 'Type a title, author, artist, character or anime. Typos are fine.',
    shows: list ? phSeg(PHSHOW, pl.show, (v) => phSet(c, { show: v }), T) : [],
    pq: tab !== 'find' ? (s.pq || {})[tab] || '' : '', pqOn: tab !== 'find' && !!((s.pq || {})[tab] || '').trim(), pqPh: PHFIND[tab] || '', pqAria: tab !== 'find' ? 'Search ' + PHLOW[tab] + ' only' : '',
    filtGo: () => c.setState({ pSheet: sheet === 'filter' ? '' : 'filter', pfq: '' }), sheetFilt: sheet === 'filter',
    filtOn: !!(list && (s.pf || {})[tab]), filtT: list && (s.pf || {})[tab] ? phFn(s.pf[tab].t, s.pf[tab].v) : '',
    filtAria: list && (s.pf || {})[tab] ? 'Filter: ' + phFn(s.pf[tab].t, s.pf[tab].v) + '. Remove the filter' : '', filtEnd: () => phFilt(c, tab, ''),
    filtHead: tab !== 'find' ? 'Filter ' + PHLOW[tab] : '', pfq: s.pfq || '', pfqType: (e) => c.setState({ pfq: e.target.value }),
    filts: sheet === 'filter' && tab !== 'find' ? PHFILT[tab].map(([t, n]) => {
      const all = listed(c).filter((k) => phKind(IT[k]) === tab), vs = new Map(), w = words(s.pfq || '');
      for (const k of all) { const v = phFv(k, t); if (v) vs.set(v, (vs.get(v) || []).concat(k)); }
      const on = (s.pf || {})[tab], l = [...vs].map(([v, ks]) => ({ v, n: phFn(t, v), ks })).filter((o) => !w.length || w.every((x) => words(o.n).some((y) => y.startsWith(x))))
        .sort((a, b) => phAZ(a.n, b.n));
      return {
        n, none: !l.length, items: l.map((o) => ({
          n: o.n, count: t === 'id' ? phMeta(IT[o.v]) : o.ks.filter((k) => c.stat(k) === 'own').length + ' of ' + o.ks.length, on: on && on.t === t && on.v === o.v ? 'true' : 'false', go: () => phFilt(c, tab, t, o.v),
        })),
      };
    }) : [],
    pqType: (e) => c.setState({ pq: { ...(c.state.pq || {}), [tab]: e.target.value } }), pqClear: () => c.setState({ pq: { ...(c.state.pq || {}), [tab]: '' } }),
    arrT: name(gl, pl.group[tab]) === 'None' ? 'Sort: ' + name(sl, pl.sort[tab]) : 'Group: ' + name(gl, pl.group[tab]) + (pl.group[tab] === 'series' || pl.group[tab] === pl.sort[tab] ? '' : ' · ' + name(sl, pl.sort[tab])),
    arrGo: () => c.setState({ pSheet: sheet === 'arrange' ? '' : 'arrange' }), lookGo: () => c.setState({ pSheet: sheet === 'look' ? '' : 'look' }),
    groups: list ? list.groups : found, listEmpty: !!list && list.empty, listEmptyT: list ? list.emptyT : '',
    findNone: tab === 'find' && !!q && !phCats(c, s.hs).hs.length && !A.offCats.length,
    cats: PHCATS.map(([k, n]) => {
      const on = pl.cats.includes(k);
      return {
        n, on: on ? 'true' : 'false', go: () => { if (!on || pl.cats.length > 1) phSet(c, { cats: PHCATS.map((x) => x[0]).filter((x) => (x === k ? !on : pl.cats.includes(x))) }); },
        style: 'min-height:40px;padding:0 12px;border-radius:999px;font:inherit;font-size:.88em;font-weight:800;' + (on ? 'border:1.5px solid ' + T.have + ';background:' + T.have + ';color:' + T.haveInk : 'border:1.5px solid ' + T.line + ';background:transparent;color:' + T.soft),
      };
    }),
    catsT: 'Looking in ' + phCatNames(pl.cats),
    offOn: tab === 'find' && !!q && A.offCats.length > 0, offT: 'Search ' + phCatNames(A.offCats) + ' too',
    offGo: () => phSet(c, { cats: PHCATS.map((x) => x[0]).filter((x) => pl.cats.includes(x) || A.offCats.includes(x)) }), findHint: tab === 'find' && !q, asked2: tab === 'find' && !!q,
    ansS: 'display:flex;align-items:center;gap:14px;margin:12px 16px;padding:14px;border-radius:12px;background:' + (A.yes ? T.have + ';color:' + T.haveInk : A.no ? T.missBg + ';color:' + T.ink : T.card + ';color:' + T.ink),
    // the sheets
    sheetOn: !!sheet, sheetArr: sheet === 'arrange', sheetLook: sheet === 'look', sheetEnd: () => c.setState({ pSheet: '' }),
    sheetBack: 'position:absolute;inset:0;z-index:20;background:rgb(0 0 0 / .55);display:flex;flex-direction:column;justify-content:flex-end',
    sheetS: 'box-sizing:border-box;max-height:85%;overflow-y:auto;padding:18px 16px max(22px, env(safe-area-inset-bottom));border-radius:16px 16px 0 0;background:' + T.bar + ';border-top:1px solid ' + T.line + ';display:flex;flex-direction:column;gap:12px',
    grps: tab !== 'find' ? phSeg(gl, pl.group[tab], (v) => phSet(c, { group: { ...pl.group, [tab]: v } }), T) : [],
    sorts: tab !== 'find' ? phSeg(sl, pl.sort[tab], (v) => phSet(c, { sort: { ...pl.sort, [tab]: v } }), T) : [],
    sortNote: tab !== 'find' && pl.group[tab] === 'series',
    themes: Object.entries(PHTHEMES).map(([k, t]) => ({
      n: t.n, on: k === pl.theme ? 'true' : 'false', go: () => phSet(c, { theme: k }),
      style: 'flex:1;min-width:0;min-height:64px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;border-radius:10px;font:inherit;font-weight:800;font-size:.85em;background:' + t.bg + ';color:' + t.ink + ';border:' + (k === pl.theme ? '2px solid ' + t.gold : '1px solid ' + t.line),
      dot: 'width:30px;height:10px;border-radius:5px;background:linear-gradient(90deg,' + t.have + ' 50%,' + t.gold + ' 50%)',
    })),
    sizes: phSeg(Object.entries(PHSIZE).map(([k, v]) => [k, v[0]]), pl.size, (v) => phSet(c, { size: v }), T),
    pics: phSeg(Object.entries(PHPIC).map(([k, v]) => [k, v[0]]), pl.pics, (v) => phSet(c, { pics: v }), T),
    pItemS: 'position:absolute;inset:0;z-index:15;display:flex;flex-direction:column;background:' + T.bg,
    pFactS: 'display:flex;justify-content:space-between;gap:16px;padding:10px 0;border-bottom:1px solid ' + T.line,
  };
};
