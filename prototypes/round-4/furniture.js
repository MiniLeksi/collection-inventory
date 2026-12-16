// How furniture looks: a bookcase can be wood, a glass cabinet, stone niches or a coffin. All four take the same room and
// work the same way (rows, dividers, sizes). Only the coffin has a shape of its own: it is narrow at the top and the foot.
// Also here: the plinth, a stone column for one big piece. It is a wall shelf that stands on the floor.
const LOOKS = {
  wood: { n: 'Wood', F: { a: '#2c2022', b: '#473335', c: '#191213', d: '#0d0b0d', e: '#1f1a1d', f: '#1c1416', g: '#473335', h: '#4a3638', i: '#1c1416', j: '#3a292b', k: '#4a3638', l: '#1c1416', m: '#634a4c' } },
  glass: { n: 'Glass', F: { a: '#17161b', b: '#34323a', c: '#8a7758', d: '#0e1216', e: '#1a2127', f: '#1d232a', g: '#34323a', h: 'rgb(196 214 220 / .62)', i: 'rgb(150 176 186 / .2)', j: '#232127', k: 'rgb(170 192 200 / .22)', l: 'rgb(196 214 220 / .3)', m: 'rgb(210 226 232 / .5)' } },
  stone: { n: 'Stone', F: { a: '#37323a', b: '#4b464e', c: '#25212a', d: '#100e12', e: '#2a262d', f: '#1b181d', g: '#49444c', h: '#57515a', i: '#17141a', j: '#423d45', k: '#4b464e', l: '#1f1b22', m: '#6a636c' } },
  coffin: { n: 'Coffin', F: { a: '#1e1517', b: '#3f2b2c', c: '#140d0e', d: '#2c0f13', e: '#5f2027', f: '#17080a', g: '#39282a', h: '#4a3638', i: '#120709', j: '#2a1c1d', k: '#4a3638', l: '#1c1416', m: '#634a4c' } },
};
const SHINE = { candle: ['Candle', '226 180 110'], moon: ['Moon', '150 184 222'], blood: ['Blood', '196 58 58'], off: ['Off', ''] };

// ---- the coffin: half its width inside, at a height. Widest at the shoulders.
const COFFIN = { top: 0.62, shoulder: 0.27, foot: 0.66 };
const coffinHalf = (w, top, y) => {
  const t = (y - top) / (812 - top), q = COFFIN;
  return w / 2 * (t < q.shoulder ? q.top + (1 - q.top) * t / q.shoulder : 1 - (1 - q.foot) * (t - q.shoulder) / (1 - q.shoulder));
};
// How far a piece from y0 down to y1 has to stay away from the sides. The shape bulges out, so only its two ends count.
const coffinIn = (w, top, y0, y1) => Math.ceil(w / 2 - Math.min(coffinHalf(w, top, y0), coffinHalf(w, top, y1)));
// The free height above a shelf between a and b, under the slanted sides
const coffinCap = (g, q, a, b) => {
  const e = Math.max(Math.abs(a - g.w / 2), Math.abs(b - g.w / 2)) / (g.w / 2), top = g.rows[0].top, t = Math.max(0, (e - COFFIN.top) * COFFIN.shoulder / (1 - COFFIN.top));
  return Math.min(q.h, q.y - (top + t * (812 - top)));
};

// ---- the drawing: 13 layers, the same for every size
const num = (v) => +v.toFixed(1), rect = (a, y, b, z) => 'M' + num(a) + ' ' + num(y) + 'H' + num(b) + 'V' + num(z) + 'H' + num(a) + 'Z', shape = (l) => 'M' + l.map((p) => num(p[0]) + ' ' + num(p[1])).join('L') + 'Z';
const artOf = (c) => {
  const g = geo(c);
  if (g.art) return g.art;
  const { W, up: u, rows } = g, m = W / 2, last = rows.length - 1, K = c.k || 'wood', top = rows[0].top;
  const D = g.div.map((d) => ({ a: 60 + d.x, b: 60 + d.x + d.t, y: d.ia === 0 && d.k == null && K !== 'coffin' ? d.top - 6 : d.top, z: rows[d.ib].y }));
  const e = rows.map((w) => (K === 'coffin' ? [m - coffinHalf(g.w, top, w.y), m + coffinHalf(g.w, top, w.y)] : [w.l ? 60 + w.l : 50, w.r ? W - 60 - w.r : W - 50])), all = (l, f) => l.map(f).join('') || 'M0 0';
  const o = {
    h: all(rows, (w, j) => rect(e[j][0], w.y, e[j][1], w.y + w.t - (j === last ? 0 : 2))),
    i: all(rows.slice(0, -1), (w, j) => rect(e[j][0], w.y + w.t - 2, e[j][1], w.y + w.t + 4)),
    j: 'M16 812H' + (W - 16) + 'V826H16Z',
    k: all(D, (d) => rect(d.a, d.y, d.b, d.z)),
    l: all(D, (d) => rect(d.b - Math.min(4, (d.b - d.a) * 0.3), d.y, d.b, d.z) + rect(d.a, d.z - 3, d.b, d.z)),
    m: all(D, (d) => rect(d.a, d.y, d.a + 2, d.z) + rect(d.a, d.y, d.b, d.y + 2)),
  };
  return g.art = { ...o, ...DRAW[K](g, { W, u, m, rows, last, e, top, all }) };
};
const DRAW = {
  wood: (g, { W, u, m, rows }) => {
    const q = 56 + (m - 56) * 0.4158, f = num, A = rows[0], n = Math.max(1, Math.round(g.w / 175)), aw = (W - 116) / n, s = f(A.y - A.h * 0.5526), k = f(s - A.h * 0.421);
    let ar = '';
    for (let i = 0; i < n; i++) { const x = 58 + i * aw; ar += 'M' + f(x) + ' ' + A.y + 'V' + s + 'Q' + f(x + aw / 2) + ' ' + k + ' ' + f(x + aw) + ' ' + s + 'V' + A.y; }
    const crest = 'Q' + f(q) + ' ' + (112 + u) + ' ' + m + ' ' + (64 + u) + 'Q' + f(W - q) + ' ' + (112 + u) + ' ' + (W - 56) + ' ' + (120 + u);
    return {
      a: 'M24 812V' + (150 + u) + 'L56 ' + (120 + u) + crest + 'L' + (W - 24) + ' ' + (150 + u) + 'V812Z',
      b: 'M56 ' + (120 + u) + crest + 'L' + (W - 60) + ' ' + (134 + u) + 'H60ZM' + f(m - 12.7) + ' ' + (64 + u) + 'L' + m + ' ' + (34 + u) + 'L' + f(m + 12.7) + ' ' + (64 + u) + 'L' + m + ' ' + (72 + u) + 'Z',
      c: W < 480 ? 'M0 0' : 'M117.3 ' + (126 + u) + 'q35 -18 73.2 -6M' + f(W - 190.5) + ' ' + (120 + u) + 'q38.2 -12 73.2 6',
      d: rect(50, 142 + u, W - 50, 806), e: ar,
      f: rect(50, 142 + u, 60, 806) + rect(W - 60, 142 + u, W - 50, 806),
      g: rect(28, 150 + u, 40, 812) + rect(W - 40, 150 + u, W - 28, 812),
    };
  },
  // a dark metal frame with a pointed top. The panes are drawn over the things (panesOf)
  glass: (g, { W, u, m, rows, last, e, all }) => {
    const f = num, half = m - 50, arch = (x, w) => 'M' + f(x) + ' ' + (124 + u) + 'Q' + f(x + w * 0.08) + ' ' + (98 + u) + ' ' + f(x + w / 2) + ' ' + (88 + u) + 'Q' + f(x + w * 0.92) + ' ' + (98 + u) + ' ' + f(x + w) + ' ' + (124 + u);
    let lines = '';
    for (let x = 90; x < W - 80; x += 74) lines += 'M' + x + ' ' + (150 + u) + 'V800';
    const side = Math.max(0, (half - 120) / 2);
    return {
      a: 'M24 812V' + (146 + u) + 'Q26 ' + (124 + u) + ' 50 ' + (120 + u) + 'Q' + f(m - half * 0.32) + ' ' + (112 + u) + ' ' + m + ' ' + (52 + u) + 'Q' + f(m + half * 0.32) + ' ' + (112 + u) + ' ' + (W - 50) + ' ' + (120 + u) + 'Q' + (W - 26) + ' ' + (124 + u) + ' ' + (W - 24) + ' ' + (146 + u) + 'V812Z',
      b: 'M' + f(m - 9) + ' ' + (62 + u) + 'L' + m + ' ' + (34 + u) + 'L' + f(m + 9) + ' ' + (62 + u) + 'L' + m + ' ' + (74 + u) + 'Z' + rect(40, 134 + u, W - 40, 142 + u),
      c: side > 50 ? arch(62, side) + arch(W - 62 - side, side) : 'M0 0',
      d: rect(50, 142 + u, W - 50, 806), e: lines || 'M0 0',
      f: rect(50, 142 + u, 58, 806) + rect(W - 58, 142 + u, W - 50, 806),
      g: rect(26, 148 + u, 32, 812) + rect(W - 32, 148 + u, W - 26, 812) + rect(50, rows[last].y, W - 50, rows[last].y + rows[last].t),
      h: all(rows.slice(0, -1), (w, j) => rect(e[j][0], w.y, e[j][1], w.y + Math.min(4, w.t / 3))),
      i: all(rows.slice(0, -1), (w, j) => rect(e[j][0], w.y, e[j][1], w.y + w.t)),
    };
  },
  // a tomb wall with niches, and a round arch over each niche
  stone: (g, { W, u, m, rows }) => {
    const f = num;
    let ar = '', joint = '';
    rows.forEach((q, j) => {
      const cut = g.div.filter((d) => d.ia <= j && j <= d.ib).sort((a, b) => a.x - b.x), end = [[q.l, 0]].concat(cut.map((d) => [d.x, d.t]), [[g.w - q.r, 0]]);
      for (let i = 1; i < end.length; i++) {
        const a = 60 + end[i - 1][0] + end[i - 1][1] + 4, b = 60 + end[i][0] - 4, r = Math.min((b - a) / 2, q.h * 0.62);
        if (b - a > 24) ar += 'M' + f(a) + ' ' + q.y + 'V' + f(q.top + r + 5) + 'Q' + f(a) + ' ' + f(q.top + 5) + ' ' + f((a + b) / 2) + ' ' + f(q.top + 5) + 'Q' + f(b) + ' ' + f(q.top + 5) + ' ' + f(b) + ' ' + f(q.top + r + 5) + 'V' + q.y;
      }
    });
    for (let y = 176 + u, k = 0; y < 800; y += 46, k++) joint += 'M24 ' + y + 'H50M' + (W - 50) + ' ' + y + 'H' + (W - 24) + (k % 2 ? 'M37 ' + y + 'v46M' + (W - 37) + ' ' + y + 'v46' : '');
    return {
      a: 'M24 812V' + (124 + u) + 'H' + (W - 24) + 'V812Z',
      b: shape([[20, 122 + u], [m, 58 + u], [W - 20, 122 + u]]) + rect(12, 120 + u, W - 12, 136 + u) + 'M' + (m - 3) + ' ' + (34 + u) + 'h6v8h8v6h-8v16h-6v-16h-8v-6h8Z',
      c: joint + 'M' + f(m - (m - 20) * 0.78) + ' ' + (114 + u) + 'L' + m + ' ' + (70 + u) + 'L' + f(m + (m - 20) * 0.78) + ' ' + (114 + u),
      d: rect(50, 142 + u, W - 50, 806), e: ar || 'M0 0',
      f: rect(50, 142 + u, 60, 806) + rect(W - 60, 142 + u, W - 50, 806),
      g: rect(24, 140 + u, 29, 812) + rect(W - 50, 140 + u, W - 47, 812),
      j: rect(16, 806, W - 16, 816) + rect(8, 816, W - 8, 826),
    };
  },
  coffin: (g, { W, u, m, top }) => {
    const hw = (y) => coffinHalf(g.w, top, y), ys = top + COFFIN.shoulder * (812 - top), y0 = 70 + u, wall = 26, f = num;
    const inn = [[y0 + 26, hw(y0 + 26)], [ys, hw(ys)], [806, hw(806)]], out = [[y0, hw(y0) + wall], [ys, hw(ys) + wall + 2], [826, hw(826) + wall]];
    const ring = (l) => l.map(([y, h]) => [m - h, y]).concat(l.slice().reverse().map(([y, h]) => [m + h, y]));
    const plank = (s, a, b) => shape([[m + s * out[a][1], out[a][0]], [m + s * out[b][1], out[b][0]], [m + s * inn[b][1], inn[b][0]], [m + s * inn[a][1], inn[a][0]]]);
    let dots = '';
    for (let y = top + 22, k = 0; y < 800; y += 34, k++) for (let x = k % 2 ? 24 : 0; x < hw(y) - 16; x += 48) dots += 'M' + f(m + x) + ' ' + f(y) + 'h.1' + (x ? 'M' + f(m - x) + ' ' + f(y) + 'h.1' : '');
    const lid = (s) => shape([[m + s * (inn[0][1]), inn[0][0]], [m + s * inn[1][1], ys], [m + s * inn[2][1], 806], [m + s * (inn[2][1] - 9), 806], [m + s * (inn[1][1] - 9), ys], [m + s * (inn[0][1] - 7), inn[0][0]]]);
    return {
      a: shape(ring(out)),
      b: shape([[m - out[0][1], y0], [m + out[0][1], y0], [m + hw(top), top - 8], [m - hw(top), top - 8]]) + 'M' + (m - 3) + ' ' + (34 + u) + 'h6v9h9v6h-9v21h-6v-21h-9v-6h9Z',
      c: [-1, 1].map((s) => 'M' + f(m + s * out[1][1]) + ' ' + f(ys) + 'L' + f(m + s * inn[1][1]) + ' ' + f(ys)).join(''),
      d: shape([[m - hw(top - 8), top - 8], [m + hw(top - 8), top - 8], [m + hw(ys), ys], [m + hw(806), 806], [m - hw(806), 806], [m - hw(ys), ys]]), e: dots,
      f: lid(-1) + lid(1), g: plank(-1, 0, 1) + plank(-1, 1, 2) + plank(1, 0, 1) + plank(1, 1, 2),
      j: rect(m - hw(812) - 34, 812, m - hw(812) + 40, 826) + rect(m + hw(812) - 40, 812, m + hw(812) + 34, 826),
    };
  },
};
// The outline of a coffin, to click on and to see through beside it
const coffinClip = (g, dx, dy) => {
  const top = g.rows[0].top, m = g.W / 2, ys = top + COFFIN.shoulder * (812 - top), l = [[70 + g.up, 0], [ys, 2], [826, 0]].map(([y, p]) => [y, coffinHalf(g.w, top, y) + 26 + p]);
  return 'clip-path:polygon(' + l.map(([y, h]) => [m - h, y]).concat(l.slice().reverse().map(([y, h]) => [m + h, y])).map(([x, y]) => num(x - dx) + 'px ' + num(y - dy) + 'px').join(',') + ')';
};

// ---- light and glass doors
// Light from the top of every row, behind the things
const lightsOf = (c) => {
  const s = SHINE[c.glow || 'candle'], g = geo(c);
  if (c.k !== 'glass' || !s[1]) return [];
  return g.rows.map((q) => ({ style: 'position:absolute;box-sizing:border-box;pointer-events:none;left:' + (q.l ? 60 + q.l : 52) + 'px;top:' + (q.top - (q === g.rows[0] ? 4 : 0)) + 'px;width:' + (g.W - (q.l ? 60 + q.l : 52) - (q.r ? 60 + q.r : 52)) + 'px;height:' + (q.h + (q === g.rows[0] ? 4 : 0)) + 'px;border-top:2px solid rgb(' + s[1] + ' / .85);background:linear-gradient(rgb(' + s[1] + ' / .34),rgb(' + s[1] + ' / .12) 45%,rgb(' + s[1] + ' / .05))' }));
};
// Two panes in front of everything. They swing open while you hold something, or when something inside is selected.
const panesOf = (c, far) => {
  const s = c.state, sid = s.sel, busy = !!s.drag || s.tray || s.picking || s.pick.length > 0, inside = sid && s.P[sid] ? c.board(sid).c0 : '';
  return s.cases.filter((q) => q.k === 'glass').map((q) => {
    const g = geo(q), w = (g.W - 100) / 2, open = !far && (busy || inside === q.id || sid === q.id || sid.startsWith(q.id + 's') || sid.startsWith(q.id + 'd'));
    const one = (left) => 'position:absolute;box-sizing:border-box;top:' + (142 + g.up) + 'px;height:' + (664 - g.up) + 'px;width:' + w + 'px;left:' + (q.x + (left ? 50 : 50 + w)) + 'px;border:1px solid rgb(190 210 220 / .34);background:linear-gradient(' + (left ? 116 : 112) + 'deg,rgb(214 228 236 / .13) 0 7%,transparent 7.5% 26%,rgb(214 228 236 / .07) 26.5% 37%,transparent 37.5%),radial-gradient(circle at ' + (left ? '94%' : '6%') + ' 52%,#b3986a 0 4px,transparent 5px);transform-origin:' + (left ? '0' : '100%') + ' 50%;transform:perspective(1500px) rotateY(' + (open ? (left ? -104 : 104) : 0) + 'deg);transition:' + (CALM ? 'none' : 'transform .6s cubic-bezier(.4,0,.2,1)') + ';';
    return { l: one(true), r: one(false) };
  });
};
const shineGo = (c, cid, k) => { const q = c.kase(cid); c.save({ cases: c.cased({ ...q, glow: k }) }, k === 'off' ? 'The light is off.' : 'Changed.', 'glow' + cid); };
// Another look. A coffin has shorter shelves, so first everything has to fit.
const lookGo = (c, cid, k) => {
  const q = c.kase(cid), { k: was, ...rest } = q;
  if ((was || 'wood') === k) return;
  const o = { cases: c.cased({ ...rest, ...(k === 'wood' ? {} : { k }), ...(k === 'coffin' ? { rows: c.bare(q).map(({ l, r, side, ...w }) => w) } : {}) }) };
  if (c.sound(o, cid)) c.save(o, 'It is ' + (k === 'coffin' ? 'a coffin' : k) + ' now.');
  else c.setState({ say: k === 'coffin' ? (c.why === 'foot' ? 'A divider' : c.tell(c.why).replace(' is in the way.', '')) + ' would stick out. A coffin is narrow at the top and the foot.' : c.tell(c.why), undo: false });
};
const furnView = (c, q) => {
  if (!q) return {};
  const btn = (on, n, go) => ({ t: n, on: on ? 'true' : 'false', go, style: SEG + (on ? '#d8cdb8;color:#141113' : '#2b2529;color:#d8cdb8') }), k = q.k || 'wood', l = q.glow || 'candle';
  return { looks: Object.keys(LOOKS).map((n) => ({ ...btn(n === k, LOOKS[n].n, () => lookGo(c, q.id, n)), ...casePic(BOOKCASE[n]) })), lit: k === 'glass', shines: Object.keys(SHINE).map((n) => btn(n === l, SHINE[n][0], () => shineGo(c, q.id, n))) };
};

// The shelves of a coffin change their length with its shape. What stands on them keeps its place, measured from the middle.
const centred = (c, o, cid) => {
  const s = c.state, was = s.cases.find((q) => q.id === cid), now = (o.cases || s.cases).find((q) => q.id === cid);
  if (!was || !now || was === now || (was.k !== 'coffin' && now.k !== 'coffin')) return;
  const a = geo(was), b0 = now.div && now.k === 'coffin' && a.w !== (now.w || 700) ? { ...now, div: now.div.map((d) => ({ ...d, x: d.x + ((now.w || 700) - a.w) / 2 })) } : now, b = geo(b0), P0 = o.P || s.P, P = { ...P0 };
  if (b0 !== now) o.cases = o.cases.map((q) => (q === now ? b0 : q));
  let moved = false;
  for (const q of b.rows) {
    const p = a.rows.find((w) => w.id === q.id), d = p ? p.l - a.w / 2 - q.l + b.w / 2 : 0;
    if (Math.abs(d) > 0.001) for (const k of onTop(P0, cid + q.id)) { P[k] = { ...P[k], x: P[k].x + d }; moved = true; }
  }
  if (moved) o.P = P;
};

// ---- the plinth
const deep = (b) => (b.k === 'plinth' ? 838 - b.y : b.t || 22); // how far down it is solid
const shelfName = (b) => (b.k === 'plinth' ? 'a plinth' : 'a wall shelf');
const plinthCss = 'background:linear-gradient(#6a636c,#57515a) 0 0/100% 12px no-repeat,linear-gradient(#25212a,#25212a) 50% 12px/calc(100% - 10px) 5px no-repeat,linear-gradient(#4f4952,#4f4952) 50% 17px/calc(100% - 14px) 7px no-repeat,' +
  'linear-gradient(#57515a,#423d45) 0 100%/100% 14px no-repeat,linear-gradient(#25212a,#25212a) 50% calc(100% - 14px)/calc(100% - 10px) 4px no-repeat,linear-gradient(#4b464e,#4b464e) 50% calc(100% - 18px)/calc(100% - 14px) 12px no-repeat,' +
  'linear-gradient(90deg,#5a545d,#423d45 22%,#37323a 70%,#26222a) 50% 24px/calc(100% - 28px) calc(100% - 50px) no-repeat';
const plinthNew = (c) => {
  // no free strip of floor: at the end, and the wall gets longer, as with a new bookcase
  const b = freeShelf(c, null, 'plinth') || { k: 'plinth', x: c.W() + 20, y: 690, w: 170 };
  const id = uid('w');
  c.save({ sh: c.state.sh.concat([{ ...b, id, n: 'Plinth' }]), sel: id, decor: false, far: false, cx: b.x + b.w / 2, cy: b.y }, 'A plinth, for one big piece. Drag it along the wall.');
};
