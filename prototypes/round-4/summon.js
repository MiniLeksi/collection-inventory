// The third room: Summoning. It is empty. You call a name, and everything of that name appears on one bookcase:
// first the books, in order of volume, then the figures and the Pops. It looks through both other rooms and the box.
// What you see here is only a likeness. Nothing is moved, nothing is saved, and every visit starts with an empty room.
// While you are here the two real rooms wait in state.hall: mine (the one you came from), other, and eye (where you stood).
ROOMS.hall = {
  n: 'Summoning', door: 'l', svg: 0, art: 'altar', mid: 600, look: [600, 400], shelf: [], solid: [], feet: [-900, -900], hole: { n: 'the rose window', x: 0, y: -2000, w: 1, h: 1 }, edges: [], webs: [], flats: [],
  glass: '', glassX: 0, glassN: 'The rose window', fx: { guest: 'Visitors', dust: 'Fog on the floor' }, noises: ['hum', 'whisper', 'drip'], paper: 'stones', arch: 'ribs', ground: ROOMS.crypt.ground, floor: 'flags', ceil: ROOMS.crypt.ceil,
};
const HALLW = 1200, LOWEST = 965; // the wall when it is empty, and how far down the floor you look
const CANDLES = [[-330, 884], [-196, 922], [196, 922], [330, 884]]; // on the circle, measured from its middle
const hallW = (s) => Math.max(HALLW, ...s.cases.map((q) => geo(q).W + 600));

// ---- coming and going
const hallState = (s, kind = 'hall') => {
  const mine = Object.fromEntries(OWN.map((k) => [k, s[k]])), none = { cases: [], sh: [], hang: [], fu: { bay: 0, box: 1e5 }, wall: 'Slate' };
  return {
    ...none, hall: { mine, other: s.other, eye: { far: s.far, cx: s.cx, cy: s.cy }, n: 0 }, room: kind, P: {}, other: { ...none, room: s.room, P: { ...s.other.P, ...s.P } },
    hang: s.hang.concat(s.other.hang).filter((h) => h.on && IT[h.on.id]), // a sticker on a book belongs to how it looks
    q: '', hs: [], far: false, cx: HALLW / 2, cy: 300,
  };
};
const CLEAN = { sel: '', decor: false, pick: [], picking: false, tray: false, lk: '', wish: null, drag: null, live: false, ask: null, say: '', undo: false };
// kind: the Summoning room, or the Choir (choir.js), where the search goes on
const enterHall = (c, kind = 'hall') => {
  const was = c.state, s = was.hall ? { ...realRooms(was), ...was.hall.eye, hall: null } : was, go = kind === 'choir' && was.q.trim() ? { q: was.q, hs: was.hs } : {};
  wheelStop(c);
  clearTimeout(c.t); Haunt.clear(c, 'guest'); Haunt.clear(c, 'bats');
  c.trail = []; c.glide = null; c.key = '';
  c.setState({ ...CLEAN, apart: false, ...hallState(s, kind), ...go });
  const hit = (go.hs || []).find((k) => c.state.disc.includes(k));
  if (hit) wheelTo(c, hit);
  if (kind === 'choir') return;
  const f = c.el('[data-find]');
  if (f) f.focus({ preventScroll: true });
};
// What you called stays in the search field, so it glows in the room you go to. Clear ends that.
const leaveHall = (c, o, to) => {
  const s = c.state, r = seenFrom(realRooms(s), to);
  clearTimeout(c.t); c.trail = []; c.key = ''; wheelStop(c);
  c.setState({ ...CLEAN, apart: false, ...Object.fromEntries(OWN.map((k) => [k, r[k]])), other: r.other, hall: null, ...(to === s.hall.mine.room ? s.hall.eye : { far: true }), ...o });
};
// In which real room something is
const homeOf = (c, id) => { const h = c.state.hall; return c.state.disc.includes(id) ? 'choir' : h.mine.P[id] ? h.mine.room : h.other.P[id] ? h.other.room : c.state.box.includes(id) ? h.mine.room : ''; };
const placeOf = (c, id) => { const r = realRooms(c.state), n = homeOf(c, id); return !n ? '' : n === 'choir' ? (c.stat(id) === 'own' ? '' : 'A place is kept for it. ') + 'On the wheel in the Choir.' : c.as({ ...seenFrom(r, n), hall: null }, () => (r.box.includes(id) ? '' : 'In the ' + ROOMS[n].n + ': ') + c.where(id)); };

// ---- what appears
const ORDER = { book: 0, fig: 1, pop: 2 };
const inOrder = (hs) => {
  const key = (i) => [i.k === 'book' ? (i.kind === 'CD' ? 0.5 : 0) : ORDER[i.k], i.s ? 0 : 1, i.s ? S[i.s].n : i.from || '', i.s ? i.v : i.k === 'pop' ? i.no || 0 : 0, i.n];
  return hs.slice().sort((a, b) => { const x = key(IT[a]), y = key(IT[b]); for (let j = 0; j < x.length; j++) if (x[j] !== y[j]) return x[j] < y[j] ? -1 : 1; return 0; });
};
// Puts them in rows of one width. Books touch each other, with a small gap before the next series. Figures get air, and rows of their own.
const inRows = (l, w) => {
  const rows = [];
  let r = null;
  for (const q of l) {
    const gap = !r || !r.l.length ? 0 : !q.book ? 12 : q.set === r.set ? 0 : 16;
    if (!r || r.book !== q.book || r.x + gap + q.w > w - 16) rows.push(r = { l: [], x: 0, book: q.book, h: q.book ? 130 : 96 });
    else r.x += gap;
    r.l.push({ ...q, x: r.x }); r.x += q.w; r.set = q.set; r.h = Math.max(r.h, Math.ceil(q.h) + 16);
  }
  return rows;
};
// The bookcase takes the shape that shows everything as large as possible on this screen
const conjure = (c, hs) => {
  const s = c.state, real = realRooms(s), l = inOrder(hs).map((id) => {
    const i = item(id), at = real.P[id] || real.other.P[id], p = i.vs && at ? { p: 'stand', ...(at.v ? { v: at.v } : {}), ...(at.f ? { f: true } : {}) } : ST, [w, h] = size(i, p);
    return { id, p, w, h, book: !i.vs, set: i.s || i.kind };
  });
  if (!l.length) return { P: {}, cases: [] };
  const low = Math.max(240, ...l.map((q) => q.w + 16)), sw = s.vw - (s.vw >= 900 ? 60 : 20), sh = Math.max(260, s.vh - c.head());
  let best = null;
  for (let w = low; w <= 2600 || !best; w += 40) {
    const rows = inRows(l, w), H = rows.reduce((m, r) => m + r.h + 14, 0);
    if (812 - H - 114 < CEIL + 20 && w < 9000) continue;
    const z = Math.min(1.1, sw / (w + 120), sh / (H + 260));
    if (!best || z > best.z + 0.004) best = { z, rows };
    if (rows.length < 2 || (rows.length === 2 && rows[0].book !== rows[1].book)) break; // wider would only be emptier
  }
  const { rows } = best, w = Math.max(240, ...rows.map((r) => Math.ceil(r.x) + 16)), P = {};
  rows.forEach((r, j) => {
    const air = r.book ? 0 : Math.min(40, (w - 16 - r.x) / r.l.length), x0 = r.book && rows.length > 1 ? 8 : (w - r.x - air * (r.l.length - 1)) / 2;
    r.l.forEach((q, n) => { P[q.id] = { ...q.p, s: 'hs' + (j + 1), x: x0 + q.x + air * n }; });
  });
  const names = new Set(hs.map((k) => (IT[k].s ? S[IT[k].s].n : IT[k].from || IT[k].kind))), k = { id: 'h', x: 0, n: names.size === 1 ? [...names][0] : '“' + s.q.trim() + '”', w, rows: rows.map((r, j) => ({ id: 's' + (j + 1), h: r.h, t: 14 })), ...(l.some((q) => q.book) ? {} : { k: 'glass', glow: 'candle' }) };
  k.x = (hallW({ cases: [k] }) - w - 120) / 2;
  return { P, cases: [k] };
};
const summon = (c) => {
  const s = c.state;
  if (!s.hall) return;
  clearTimeout(c.t);
  const o = conjure(c, s.q.trim() ? s.hs : []);
  c.trail = []; c.d = null;
  c.setState({ ...o, sel: '', live: false, hall: { ...s.hall, n: s.hall.n + 1 }, cx: hallW(o) / 2, cy: -400 });
  if (o.cases.length) Haunt.say(c, 'whisper');
};
const call = (c, q) => {
  const hs = seek(c, q);
  clearTimeout(c.t);
  c.setState({ q, hs, sel: '', say: '' });
  if (!q.trim() || !hs.length) summon(c); else c.t = setTimeout(() => summon(c), 320);
};

// ---- where you look from: all of it, as large as it fits. Only when that gets too small to read you have to walk along.
const hallEye = (c, s) => {
  const side = s.room === 'choir' && s.cdl && s.vw >= 900 ? 380 : c.open.call({ state: s }) && s.vw >= 900 ? 312 : 0, sw = s.vw - side, sh = Math.max(260, s.vh - c.head() - (s.room === 'choir' && s.tray ? TRAY : 0)), W = hallW(s), k = s.cases[0], g = k && geo(k);
  const a = k ? k.x - 30 : -DOOR, b = k ? k.x + g.W + 30 : W + DOOR, top = k ? g.up + 8 : -348, low = k ? 900 : LOWEST, fit = Math.min(1.1, sw / (b - a), sh / (low - top)), z = k ? Math.max(0.6, fit) : fit;
  const hold = (v, lo, hi) => Math.max(lo, Math.min(hi, v)), wide = (b - a) * z > sw + 1, tall = (low - top) * z > sh + 1;
  const tx = wide ? hold(sw / 2 - s.cx * z, sw - b * z, -a * z) : sw / 2 - (a + b) / 2 * z, ty = tall ? hold(sh / 2 - s.cy * z, sh - low * z, -top * z) : sh - low * z;
  return { z, tx, ty, sw, sh, side, wide, tall, x0: -tx / z, x1: (sw - tx) / z };
};

// ---- the words
const some = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const tally = (n, one, more) => n + ' ' + (n === 1 ? one : more);
const hallLine = (c) => {
  const s = c.state, hs = s.hs, own = (k) => c.stat(k) === 'own';
  if (!s.q.trim()) return 'Empty. Call a name and it appears.';
  if (!hs.length) return 'Nothing like that in any room.';
  const cd = (k) => IT[k].kind === 'CD', bk = hs.filter((k) => IT[k].k === 'book' && !cd(k)), set = new Set(bk.map((k) => IT[k].s || '')), one = set.size === 1 && !set.has(''), mine = bk.filter(own), no = bk.filter((k) => !own(k)), o = [];
  if (bk.length) o.push(one && no.length ? mine.length + ' of ' + tally(bk.length, 'volume', 'volumes') : tally(mine.length, one ? 'volume' : 'book', one ? 'volumes' : 'books'));
  for (const [f, a, b] of [[cd, 'CD', 'CDs'], [(k) => IT[k].k === 'fig', 'figure', 'figures'], [(k) => IT[k].k === 'pop', 'Pop', 'Pops']]) { const l = hs.filter(f); if (l.length) o.push(tally(l.filter(own).length, a, b)); }
  const miss = hs.filter((k) => !own(k)), gone = one && no.length ? ['volume' + (no.length > 1 ? 's ' : ' ') + runs(no.map((k) => IT[k].v))] : no.map((k) => IT[k].n);
  const rest = gone.concat(miss.filter((k) => IT[k].vs).map((k) => IT[k].t + ' (' + KIND[IT[k].k] + ')'));
  return 'You have ' + some(o) + '.' + (!miss.length ? ' Nothing is missing.' : ' Missing: ' + (rest.length > 4 ? miss.length + ' things' : rest.join('; ')) + '.');
};
// Names worth calling: there are books and figures of them
const CALLS = () => Object.values(S).map((q) => [q.n, ALL.filter((k) => IT[k].from === q.n).length]).filter((q) => q[1]).sort((a, b) => b[1] - a[1]).slice(0, 6).map((q) => q[0]);

// ---- what the page needs, put over what the other rooms show
const hallView = (c, v, V) => {
  const s = c.state, W = hallW(s), full = s.cases.length > 0, tw = 'ab'[s.hall.n % 2], live = !CALM && Object.keys(FX).some((k) => s.fx[k]), q = s.q.trim(), order = new Map(Object.keys(s.P).map((k, n) => [k, n])), slots = ALL, gap = Math.min(26, 900 / (order.size || 1));
  const door = (n, x, up) => ({ go: () => { if (c.skip || c.moved) { c.skip = c.moved = false; return; } walk(c, {}, null, n); }, aria: 'Go to the ' + ROOMS[n].n, sign: ROOMS[n].n, ref: '#' + NS + (up ? 'stairup' : 'stairdown'), style: 'position:absolute;top:0;left:' + x + 'px;width:' + DOOR + 'px;height:848px;padding:0;border:0;background:none;cursor:pointer;touch-action:none;color:#d9c7a0' });
  return {
    inRoom: false, inHall: true, isCrypt: false, isLib: false, near: v.wide, far: false, undo: false, hasSay: !!s.say, decorOn: 'false', doors: [door('lib', -DOOR, true), door('crypt', W, false)],
    bay: 'position:absolute;top:0;overflow:visible;left:' + (W / 2 - 484) + 'px', fogOn: s.fx.dust, rug: 'display:none', glass: 'display:none', crate: { ...V.crate, style: 'display:none', tops: [] },
    answer: hallLine(c), answerS: 'margin:0;flex:1 1 220px;min-width:0;font-size:17px;line-height:1.25;font-weight:700',
    glows: CANDLES.map(([x, y]) => ({ style: 'position:absolute;pointer-events:none;left:' + (W / 2 + x - 130) + 'px;top:' + (y - 188) + 'px;width:260px;height:260px;border-radius:50%;background:radial-gradient(circle,rgb(222 160 84 / .3),rgb(206 138 66 / .1) 40%,transparent 68%)' })),
    burst: live && full, burstS: 'position:absolute;pointer-events:none;z-index:7;left:' + (W / 2 - 700) + 'px;top:240px;width:1400px;height:900px;background:radial-gradient(closest-side,rgb(188 206 226 / .6),rgb(150 176 206 / .22) 45%,transparent);opacity:0;animation:burst' + tw + ' 1s ease-out',
    cases: V.cases.map((k) => ({ ...k, wood: [], tap: () => {}, click: () => {}, aria: k.n, hit: 'display:none', plate: k.plate + ';pointer-events:none', webA: 'scale(0)', box: k.box + (live ? ';animation:raise' + tw + ' .55s cubic-bezier(.2,.8,.3,1)' : '') })),
    things: V.things.map((t, n) => {
      if (!t.show) return t;
      const id = slots[n], own = c.stat(id) === 'own', j = order.get(id);
      return { ...t, aria: IT[id].n + '. ' + (own ? 'You have it. ' : 'You do not have it. ') + placeOf(c, id), stk: t.stk.map((h) => ({ ...h, style: h.style + ';pointer-events:none' })),
        style: t.style.replace('cursor:grab', 'cursor:pointer') + (own || IT[id].vs ? '' : 'filter:grayscale(1);opacity:.5;outline:3px dashed #fff;outline-offset:-3px;') + (live ? 'animation:conjure' + tw + ' .5s cubic-bezier(.2,.8,.3,1) ' + (260 + j * gap).toFixed(0) + 'ms backwards;' : '') };
    }),
    asking2: !full, askH: q ? 'Nothing called “' + q + '”' : 'Call a name', askP: q ? 'You do not own it, and it is not on your list. Check the spelling once.' : 'A manga, a book or its author, an artist or an album, a character or where they are from. All you have of it appears here, books by volume. When you leave, it is gone again, and nothing has moved.',
    calls: CALLS().map((n) => ({ n, go: () => call(c, n) })),
    stepL: () => c.setState({ cx: Math.max(0, (v.x0 + v.x1) / 2 - 500), live: false }), stepR: () => c.setState({ cx: Math.min(W, (v.x0 + v.x1) / 2 + 500), live: false }), arrowR: V.arrowR.replace(/right:\d+px/, 'right:0px'),
    away: false, kept1: false, elsewhere: !!s.sel && !!homeOf(c, s.sel), goThere: () => goTo(c, s.sel),
  };
};
