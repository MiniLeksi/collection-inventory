// Stickers lie flat on a surface: a book, a jar, a bookcase, a shelf, the chest, a poster or the bare wall.
// On a thing: h.on = {id, s: which side of it, u, v: the middle of the sticker, measured from the corner of that side}.
// They are drawn as part of the thing, so they move, tilt and turn with it. A book has two sides: spine and cover.
const SIDE = { // the part of a decoration that is flat enough, in its own measures: x, y, width, height
  eyejar: [8, 34, 38, 38], headjar: [8, 34, 62, 60], brainjar: [8, 34, 56, 40], bottle: [8, 42, 24, 24], cauldron: [16, 24, 56, 34], orb: [10, 9, 42, 42], roses: [25, 88, 25, 28], lantern: [10, 29, 36, 56],
};
const turned = (x, y, deg) => { const t = deg * Math.PI / 180, c = Math.cos(t), s = Math.sin(t); return [x * c - y * s, x * s + y * c]; };
const norm = (a) => { const r = ((Math.round(a) + 180) % 360 + 360) % 360 - 180; return r === -180 ? 180 : r; };
// A thing as it is drawn: size, angle, and the side you can stick something on
const sideOf = (i, o) => {
  if (i.k === 'book') {
    const out = o.p === 'face', bw = out ? fw(i) : i.w;
    return { s: out ? 'cover' : 'spine', n: i.n + (out ? ', on the cover' : ', on the spine'), bw, bh: i.h, k: 1, fl: 1, th: (o.p === 'flat' ? -90 : o.a || 0) + (o.f ? 180 : 0), r: [0, 0, bw, i.h] };
  }
  if (i.vs) { // a Pop in its box has a flat front. Nothing holds on a loose figure.
    const q = viewOf(i, o);
    return q.box ? { s: 'box', n: i.n + ', on the box', bw: q.w, bh: q.h, k: i.z || 1, fl: 1, th: 0, r: [0, 0, q.w, q.h] } : null;
  }
  return SIDE[i.k] ? { s: '', n: i.n, bw: i.bw || i.w, bh: i.bh || i.h, k: i.z || 1, fl: o.f ? -1 : 1, th: 0, r: SIDE[i.k] } : null;
};
const board = (id, s, n, x, y, w, h, k = 1, reach = 0) => ({ id, s, n, bw: w / k, bh: h / k, k, fl: 1, th: 0, r: [0, 0, w / k, h / k], X: x + w / 2, Y: y + h / 2, reach });
// Every flat piece that is not a thing: posters, shelf edges, the chest and the frame of a bookcase
const boardsFor = (c) => {
  const s = c.state, bay = s.fu.bay;
  return s.hang.filter((h) => !HANG[h.k].web && !HANG[h.k].stick).map((h) => { const z = hangSizeOf(h); return board(h.id, '', HANG[h.k].n, h.x, h.y, z.w, z.h, h.z); })
    .concat(s.sh.map((b) => (b.k === 'plinth' ? board(b.id, '', 'Plinth', b.x + 8, b.y + 26, b.w - 16, 838 - b.y - 54) : board(b.id, '', 'Wall shelf', b.x - 8, b.y, b.w + 16, (b.t || 22) - 7, 1, 8))), shift(roomOf(c).flats, bay).map((f) => board(f.id, f.s || '', f.n, f.x, f.y, f.w, f.h)),
      s.cases.filter((q) => q.k !== 'coffin').flatMap((q) => { const g = geo(q), u = g.up, y = 154 + u, half = g.W / 2 - 108; return [board(q.id, 'l', q.n, q.x + 25, y, 24, 654 - u, 1, 14), board(q.id, 'r', q.n, q.x + g.W - 49, y, 24, 654 - u, 1, 14)]
        .concat(half > 130 && (q.k || 'wood') === 'wood' ? [board(q.id, 'tl', q.n, q.x + 100, 118 + u, half - 100, 22, 1, 8), board(q.id, 'tr', q.n, q.x + g.W - half, 118 + u, half - 100, 22, 1, 8)] : []); }));
};
const hostThere = (c, id) => { const s = c.state; return roomOf(c).flats.some((f) => f.id === id) || !!IT[id] || !!s.P[id] || s.box.includes(id) || [s.sh, s.cases, s.hang, s.kept.map((q) => q.v)].some((l) => l.some((q) => q.id === id)); };
const hostSide = (c, on, boards) => {
  const P = c.state.P;
  if (!P[on.id]) return (boards || boardsFor(c)).find((b) => b.id === on.id && b.s === on.s) || null;
  const q = sideOf(item(on.id), P[on.id]), r = c.rect(P, on.id);
  return q && q.s === on.s ? { ...q, id: on.id, X: r.x + r.w / 2, Y: r.y + r.h / 2 } : null;
};
// Never bigger than the side and never over its edge, whatever size the thing has now
const stickFit = (h, q) => {
  const z = hangSizeOf(h), [a, b] = turned(1, 0, h.a || 0).map(Math.abs), W = q.r[2] * q.k, H = q.r[3] * q.k, bw = z.w * a + z.h * b, bh = z.h * a + z.w * b, f = Math.min(1, W / bw, H / bh);
  const hold = (v, half, all) => Math.max(half, Math.min(all - half, v));
  return { w: z.w * f, h: z.h * f, f, u: hold(h.on.u * q.k, bw * f / 2, W) / q.k, v: hold(h.on.v * q.k, bh * f / 2, H) / q.k };
};
// Where it is in the room: middle, size and angle
const stickPlace = (c, h, boards) => {
  const q = hostSide(c, h.on, boards);
  if (!q) return null;
  const f = stickFit(h, q), [dx, dy] = turned((q.r[0] + f.u - q.bw / 2) * q.k * q.fl, (q.r[1] + f.v - q.bh / 2) * q.k, q.th);
  return { x: q.X + dx, y: q.Y + dy, w: f.w, h: f.h, ang: q.th + (h.a || 0) };
};
// Light along the shape of the sticker itself while you have it selected. Otherwise only its small shadow
const stickEdge = (col) => 'drop-shadow(0 1px 1px rgb(0 0 0 / .55))' + (col ? ' drop-shadow(0 0 1.5px ' + col + ') drop-shadow(0 0 1.5px ' + col + ')' : '');
const stickCss = (c, h) => ';padding:0;border:0;background:none;touch-action:none;cursor:' + (c.state.far ? 'zoom-in' : c.state.sel === h.id ? 'grab' : 'pointer') + ';filter:' + stickEdge(c.state.sel === h.id ? '#f0e6d2' : '');
// The stickers on one thing, in its own measures (used by face(), so also in the hand and in the box)
const stickersOn = (c, i, o) => {
  const l = c.state.hang;
  if (c.sh0 !== l) { c.sh0 = l; c.sm = new Map(); for (const h of l) if (h.on) c.sm.set(h.on.id, (c.sm.get(h.on.id) || []).concat([h])); }
  const mine = c.sm.get(i.id), q = mine && sideOf(i, o);
  return !q ? [] : mine.filter((h) => h.on.s === q.s).map((h) => {
    const f = stickFit(h, q), w = f.w / q.k, H = f.h / q.k;
    return { ...hangArt(c, h), ...stickHands(c, h), style: 'position:absolute;display:block;left:' + (q.r[0] + f.u - w / 2).toFixed(2) + 'px;top:' + (q.r[1] + f.v - H / 2).toFixed(2) + 'px;width:' + w.toFixed(2) + 'px;height:' + H.toFixed(2) + 'px;transform:' + (q.fl < 0 ? 'scaleX(-1) ' : '') + 'rotate(' + (h.a || 0) + 'deg)' + stickCss(c, h) };
  });
};
// A first click selects the sticker; then it can be dragged. Otherwise you drag the book it is on.
const stickHands = (c, h) => ({
  id: h.id, aria: HANG[h.k].n + '. Select it to change it',
  down: (e) => { if (!c.state.far && c.state.sel === h.id) { e.stopPropagation(); c.hold(e, { hang: h.id }); } },
  click: (e) => { const s = c.state; if (s.far || s.picking || s.tray || e.shiftKey || e.ctrlKey) return; e.stopPropagation(); if (c.skip || c.moved) { c.skip = c.moved = false; return; } c.setState({ sel: h.id, decor: false, pick: [], say: '', undo: false }); },
});
const flatView = (c) => {
  const l = c.state.hang.filter((h) => h.on && !c.state.P[h.on.id]);
  if (!l.length) return [];
  const B = boardsFor(c);
  return l.map((h) => { const p = stickPlace(c, h, B); return p && { ...hangArt(c, h), ...stickHands(c, h), style: 'position:absolute;display:block;left:' + (p.x - p.w / 2) + 'px;top:' + (p.y - p.h / 2) + 'px;width:' + p.w + 'px;height:' + p.h + 'px;transform:rotate(' + p.ang + 'deg)' + stickCss(c, h) }; }).filter(Boolean);
};

// What is under the point (x, y)? Gives the sticker as it would lie there, or why it would not hold
const stickOn = (c, h, x, y, ang, o) => {
  const P = c.state.P, { on, ...free } = h, into = (q) => {
    const [a, b] = turned(x - q.X, y - q.Y, -q.th);
    return [a * q.fl / q.k + q.bw / 2, b / q.k + q.bh / 2];
  };
  const stick = (q, [u, v]) => {
    const n = { ...free, a: norm(q.fl < 0 ? ang : ang - q.th), on: { id: q.id, s: q.s, u: u - q.r[0], v: v - q.r[1] } }, f = stickFit(n, q);
    return { h: { ...n, on: { ...n.on, u: f.u, v: f.v } }, n: q.n, f: f.f };
  };
  for (const id in P) {
    const r = c.rect(P, id);
    if (x < r.x || x > r.x + r.w || y < r.y || y > r.y + r.h) continue;
    const q = sideOf(item(id), P[id]);
    if (!q) return { no: 'It does not hold on that. Try a book, a jar, a Pop in its box or something flat.' };
    const me = { ...q, id, X: r.x + r.w / 2, Y: r.y + r.h / 2 }, p = into(me);
    if (p[0] < 0 || p[0] > q.bw || p[1] < 0 || p[1] > q.bh) continue;
    if (p[0] < q.r[0] - 8 || p[0] > q.r[0] + q.r[2] + 8 || p[1] < q.r[1] - 8 || p[1] > q.r[1] + q.r[3] + 8) return { no: 'It only holds on the smooth part of that.' };
    return stick(me, p);
  }
  let best = null;
  for (const q of o.boards) {
    const dx = Math.max(0, Math.abs(x - q.X) - q.bw * q.k / 2), dy = Math.max(0, Math.abs(y - q.Y) - q.bh * q.k / 2), d = Math.max(dx, dy);
    if (d <= q.reach && (!best || d < best.d)) best = { d, q };
  }
  if (best) return stick(best.q, into(best.q));
  if (c.state.cases.some((k) => { const g = geo(k); return x > k.x + 20 && x < k.x + g.W - 20 && y > 70 + g.up && y < 826; })) return { no: 'There it would hang in the air. It holds on the frame of the bookcase, or on a thing in it.' };
  const z = hangSizeOf(h), n = hangNear(c, { ...free, a: norm(ang), x: x - z.w / 2, y: y - z.h / 2 }, 30, 6, o.blocks);
  return n ? { h: n, n: 'the wall', f: 1 } : { no: 'There it would touch ' + hangHit(c, { ...free, a: norm(ang), x: x - z.w / 2, y: y - z.h / 2 }, o.blocks) + '.' };
};
const stickNow = (c, h) => { const z = hangSizeOf(h); return h.on ? stickPlace(c, h) : { x: h.x + z.w / 2, y: h.y + z.h / 2, w: z.w, h: z.h, ang: h.a || 0 }; };

// Dragging: a copy of the sticker moves, and shows how it would lie
const stickMove = (c, d, w, box) => {
  if (!d.p0) {
    d.p0 = stickNow(c, d.h0); d.boards = boardsFor(c);
    const el = c.el('[data-hang="' + d.hang + '"]'), cam = c.el('[data-cam]');
    if (el && cam) { d.copy = el.cloneNode(true); d.copy.removeAttribute('data-hang'); d.was = el; el.style.opacity = 0.25; cam.append(d.copy); }
  }
  if (!d.p0) return;
  const x = d.p0.x + w.x - d.wx, y = d.p0.y + w.y - d.wy, r = box ? { no: '' } : stickOn(c, d.h0, x, y, d.p0.ang, d);
  d.spot = r.h || null; d.no = r.no; d.on = r.n; d.f = r.f;
  if (!d.copy) return;
  const p = (d.spot && stickNow(c, d.spot)) || { ...d.p0, x, y };
  d.copy.style.cssText = 'position:absolute;display:block;pointer-events:none;padding:0;border:0;background:none;z-index:9;left:' + (p.x - p.w / 2) + 'px;top:' + (p.y - p.h / 2) + 'px;width:' + p.w + 'px;height:' + p.h + 'px;transform:rotate(' + p.ang + 'deg);filter:' + stickEdge(d.spot ? '#f0e6d2' : '#e0483c') + ';opacity:' + (d.spot || box ? 1 : 0.7);
};
const stickRest = (d) => { if (d.copy) d.copy.remove(); if (d.was) d.was.style.opacity = ''; d.copy = d.was = null; };
const stickDrop = (c, d) => {
  if (d.spot) hangSave(c, d.spot, 'It sticks on: ' + d.on + '.' + (d.f < 0.99 ? ' It is smaller there, because that is all the room it has.' : ''), '', { sel: d.spot.id, decor: false, pick: [] });
  else c.setState({ say: (d.no || 'It does not hold there.') + ' So it went back.', undo: false });
};
const stickStep = (c, h, dx, dy) => {
  const q = hostSide(c, h.on);
  if (!q) return;
  const f = stickFit(h, q), [a, b] = turned(dx, dy, -q.th), on = { ...h.on, u: f.u + a * q.fl / q.k, v: f.v + b / q.k }, g = stickFit({ ...h, on }, q);
  if (Math.abs(g.u - f.u) + Math.abs(g.v - f.v) < 0.01) c.setState({ say: 'That is the edge of it.', undo: false });
  else hangSave(c, { ...h, on: { ...on, u: g.u, v: g.v } }, 'Moved.', 'step' + h.id);
};
const stickSize = (c, h, v) => {
  const q = hostSide(c, h.on), n = { ...h, z: v / 100 }, f = q ? stickFit(n, q).f : 1;
  hangSave(c, { ...n, z: n.z * f }, f < 0.999 ? 'That is as big as it can get there.' : 'Changed.', 'size' + h.id);
};
const stickTilt = (c, h, a) => {
  const n = { ...h, a: norm(a) }, why = h.on ? '' : hangHit(c, n, wallBlocks(c));
  if (why) c.setState({ say: 'Turned like that it would touch ' + why + '.', undo: false });
  else hangSave(c, n, 'Turned.', 'tilt' + h.id);
};
