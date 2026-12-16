// Bookcases along the wall: moving one, letting two trade places, closing gaps, and taking a row or a bookcase out with things on it.
// Nothing here ever happens by itself. A bookcase you take away leaves its gap until you press Compact.
const AIR = 60; // what Compact leaves between two things along the wall
const PAST = 400; // how far past the last thing on the wall a bookcase can go

// ---- where a bookcase can stand
const caseBlocks = (c, cid) => {
  const q = c.kase(cid), g = geo(q), y0 = 61 + g.up, y1 = 847;
  return c.fixed().filter((o) => o.id !== cid)
    .concat(shift([roomOf(c).hole], c.state.fu.bay), c.things(c.state.P).filter((r) => c.board(r.k).c0 !== cid))
    .filter((o) => o.y < y1 && o.y + o.h > y0).map((o) => ({ a: o.x, b: o.x + o.w, n: o.n }));
};
// Free strips of wall that are wide enough for it: [from, to] for its left side
const caseStrips = (c, cid) => {
  const q = c.kase(cid), W = geo(q).W, l = caseBlocks(c, cid).sort((a, b) => a.a - b.a), last = Math.max(...l.map((o) => o.b), q.x), o = [];
  let e = 0;
  for (const b of l.concat([{ a: Math.max(last + PAST, q.x) + W, b: 0 }])) { if (b.a - e >= W - 0.5) o.push([e, Math.max(e, b.a - W)]); e = Math.max(e, b.b); }
  return o;
};
// The wall ends a little after the last bookcase. What stands on the floor there has to stay on the floor.
const wallHolds = (c, o) => c.as(o, () => {
  const W = c.W(), P = c.state.P, r = c.kids(P, 'floor').map((k) => ({ k, ...c.rect(P, k) })).find((q) => q.x + q.w > W - 19);
  return r ? item(r.k).n : '';
});
const caseAt = (c, cid, x) => {
  const o = { cases: c.cased({ ...c.kase(cid), x }) }, end = wallHolds(c, o);
  if (end) { c.why = end; return null; }
  return c.sound(o, cid) ? o : null;
};
// Everything along the wall goes by as much as f says for the middle of it. All that stands on wood goes with the wood.
const slideAll = (c, f) => {
  const s = c.state, P = { ...s.P }, box = CRATE.x + s.fu.box + CRATE.w / 2, bay = roomOf(c).mid + s.fu.bay;
  for (const k of c.kids(s.P, 'floor')) { const r = c.rect(s.P, k), d = f(r.x + r.w / 2); if (d) P[k] = { ...P[k], x: P[k].x + d }; }
  return {
    P, cases: s.cases.map((q) => ({ ...q, x: q.x + f(q.x + geo(q).W / 2) })), sh: s.sh.map((b) => ({ ...b, x: b.x + f(b.x + b.w / 2) })),
    hang: s.hang.map((h) => (h.on ? h : { ...h, x: h.x + f(h.x + hangSizeOf(h).w / 2) })), fu: { bay: s.fu.bay + f(bay), box: s.fu.box + f(box) },
  };
};
// Two bookcases trade places. If one is wider, what is between them makes room.
const caseSwap = (c, p, q) => {
  const [a, b] = [c.kase(p), c.kase(q)].sort((m, n) => m.x - n.x), A = geo(a).W, B = geo(b).W, d = B - A;
  const o = slideAll(c, (m) => (m < a.x || m > b.x + B ? 0 : m < a.x + A ? b.x + d - a.x : m > b.x ? a.x - b.x : d)), end = wallHolds(c, o);
  if (end) { c.why = end; return null; }
  return c.sound(o, a.id) && c.sound(o, b.id) ? o : null;
};
const caseSaw = (c, cid, x) => { // keep it in view
  const v = c.view(), W = geo(c.kase(cid)).W;
  return x < v.x0 || x + W > v.x1 ? { cx: x + W / 2 } : {};
};
const tradeGo = (c, cid, other) => {
  const o = caseSwap(c, cid, other), n = c.kase(other).n;
  if (!o) { c.setState({ say: 'They cannot trade places: ' + (c.why === 'high' || c.why === 'limit' ? 'there is no room' : c.why + ' is in the way') + '.', undo: false }); return false; }
  c.save({ ...o, sel: cid, ...caseSaw(c, cid, o.cases.find((k) => k.id === cid).x) }, 'It traded places with ' + n + '. Everything came along.');
  return true;
};
// One step left or right. At an obstacle it stops; a second press goes past it.
const caseStep = (c, cid, dx, run) => {
  const q = c.kase(cid), W = geo(q).W, l = caseStrips(c, cid), here = l.find(([a, b]) => q.x >= a - 1 && q.x <= b + 1), d = Math.sign(dx), no = (say) => { c.setState({ say, undo: false }); return false; };
  const x = here ? Math.max(here[0], Math.min(here[1], q.x + dx)) : q.x;
  if (Math.abs(x - q.x) > 0.4 && (x - q.x) * d > 0) {
    const o = caseAt(c, cid, x);
    if (!o) return run ? false : no(c.tell(c.why));
    c.push = '';
    c.save({ ...o, ...caseSaw(c, cid, x) }, 'Moved, with everything on it.', 'along' + cid);
    return true;
  }
  if (run) return false;
  const edge = d > 0 ? q.x + W : q.x, hit = caseBlocks(c, cid).filter((b) => (d > 0 ? b.a >= edge - 2 : b.b <= edge + 2)).sort((m, n) => (d > 0 ? m.a - n.a : n.b - m.b))[0];
  if (!hit) return no('That is the end of the wall.');
  if (c.push !== cid + d) { c.push = cid + d; return no('It touches ' + hit.n + '. Press again to go past.'); }
  c.push = '';
  const s = c.state, on = l.filter(([a, b]) => (d > 0 ? a > q.x + 1 : b < q.x - 1)), to = d > 0 ? on[0] : on[on.length - 1];
  const next = s.cases.filter((k) => (k.x - q.x) * d > 0).sort((m, n) => (m.x - n.x) * d)[0];
  if (to && (!next || (d > 0 ? to[0] < next.x : to[1] > next.x))) {
    const z = d > 0 ? to[0] : to[1], o = caseAt(c, cid, z);
    if (o) { c.save({ ...o, ...caseSaw(c, cid, z) }, 'It went past. Everything on it came along.'); return true; }
  }
  return next ? tradeGo(c, cid, next.id) : no('No room for it further that way.');
};

// ---- dragging by the name plate: an outline shows where it will stand
const caseDrag = (c, e) => {
  const d = c.d, q = c.kase(d.kase), g = geo(q), want = q.x + c.at(e).x - d.wx, m = want + g.W / 2, over1 = c.state.cases.find((k) => k.id !== q.id && m > k.x && m < k.x + geo(k).W);
  let x = null;
  d.to = null;
  if (over1) { d.to = { swap: over1.id }; x = over1.x; } else {
    for (const [a, b] of caseStrips(c, q.id)) { const t = Math.max(a, Math.min(b, want)); if (Math.abs(t - want) < 320 && (x == null || Math.abs(t - want) < Math.abs(x - want))) x = t; }
    if (x != null) d.to = { x };
  }
  const el = c.el('[data-wood]'), w = over1 ? geo(over1).W : g.W, up = over1 ? geo(over1).up : g.up;
  if (el) Object.assign(el.style, x == null ? { display: 'none' } : { display: 'block', left: x + 'px', top: 60 + up + 'px', width: w + 'px', height: 788 - up + 'px' });
};
const caseDrop = (c, d) => {
  const el = c.el('[data-wood]'), to = d.to;
  if (el) el.style.display = 'none';
  if (!to) { c.setState({ sel: d.kase, decor: false, pick: [], say: 'No free wall there, so it stayed.', undo: false }); return; }
  if (to.swap) { tradeGo(c, d.kase, to.swap); return; }
  const o = caseAt(c, d.kase, to.x);
  if (o) c.save({ ...o, sel: d.kase, decor: false, pick: [], ...caseSaw(c, d.kase, to.x) }, 'Moved, with everything on it.');
  else c.setState({ sel: d.kase, say: c.tell(c.why), undo: false });
};

// ---- Compact: empty strips of wall get narrow. The order stays, and nothing comes closer to its neighbour than that.
const wallClumps = (c) => {
  const s = c.state, R = roomOf(c), bay = s.fu.bay, l = c.fixed().concat(shift([R.hole, { x: R.feet[0] + 12, w: R.feet[1] - R.feet[0] }], bay), c.things(s.P).filter((r) => !c.board(r.k).c0)).map((o) => [o.x, o.x + o.w]).sort((a, b) => a[0] - b[0]), o = [];
  for (const [a, b] of l) { const z = o[o.length - 1]; if (z && a <= z[1] + AIR + 1) z[1] = Math.max(z[1], b); else o.push([a, b]); }
  return o;
};
const compact = (c) => {
  const l = wallClumps(c), by = [];
  let d = 0, n = 0, e = 0;
  l.forEach(([a, b], j) => { const gap = a - e, keep = j ? AIR : Math.min(gap, AIR); if (gap > keep + 1) { d -= gap - keep; n++; } by.push([b + AIR / 2, d]); e = b; });
  if (!n) { c.setState({ say: 'There is no gap to close.', undo: false }); return; }
  const o = slideAll(c, (m) => (by.find(([b]) => m < b) || by[by.length - 1])[1]), end = wallHolds(c, o);
  if (end) { c.setState({ say: item ? end + ' is in the way there. Move that first.' : '', undo: false }); return; }
  c.save({ ...o, far: true, live: false }, (n === 1 ? 'The gap is' : n + ' gaps are') + ' closed. Everything keeps its order.');
};

// ---- taking wood away with things on it: the collection goes in the box, decorations are put away
const thingsOn = (c, ids) => Object.keys(c.state.P).filter((k) => ids.has(c.root(c.state.P, c.state.P[k].s)[0]));
const emptied = (c, l) => {
  const P = { ...c.state.P };
  l.forEach((k) => { delete P[k]; });
  return { P, box: c.state.box.concat(l.filter((k) => IT[k] && c.stat(k) === 'own')) };
};
const goesWhere = (c, l) => {
  const n = l.filter((k) => IT[k] && c.stat(k) === 'own').length;
  return n ? (n === 1 ? 'The one thing' : 'The ' + n + ' things') + ' on it ' + (n === 1 ? 'goes' : 'go') + ' in the unpacking box.' : 'What is on it is put away.';
};
const caseDown = (c, id, yes) => {
  const s = c.state, q = c.kase(id), l = thingsOn(c, new Set(geo(q).rows.map((r) => id + r.id)));
  if (s.cases.length < 2) { c.setState({ say: 'One bookcase has to stay.', undo: false }); return; }
  if (l.length && !yes) { c.setState({ ask: { t: 'Take “' + q.n + '” away? ' + goesWhere(c, l), y: 'Take it away', n: 'Keep it', go: () => caseDown(c, id, true) }, say: '', undo: false }); return; }
  const o = { ...(l.length ? emptied(c, l) : {}), cases: s.cases.filter((b) => b.id !== id) }, end = wallHolds(c, o);
  if (end) { c.setState({ say: end + ' stands on the floor at the end of the wall. Move that first.', undo: false }); return; }
  c.save({ ...o, sel: '' }, 'It is gone, and its place stays empty. Compact closes the gap.');
};

// ---- one row: everything on it slides together, in the same order
const rowTight = (c, cid, j) => {
  const s = c.state, b = c.plank(cid + geo(c.kase(cid)).rows[j].id), l = c.row(s.P, b), P = { ...s.P };
  let n = 0;
  for (const [a, z] of [[-1, 0]].concat(b.no || []).map((w, i, all) => [w[1], all[i + 1] ? all[i + 1][0] : b.w])) {
    let e = a;
    for (const r of l.filter((q) => q.x + q.w / 2 > a && q.x + q.w / 2 < z)) { if (r.x - e > 0.5) { P[r.k] = { ...P[r.k], x: e + r.o }; n++; } else e = r.x; e += r.w; }
  }
  const no = (say) => c.setState({ say, undo: false });
  if (!n) { no('There is no gap to close on this row.'); return; }
  if (c.arcs(P).some((k) => !c.stable(P, k)) || (b.odd && l.some((q) => !c.fits(P, c.tower(P, q.k))))) { no('Something lies across the tops there and would fall. Move that first.'); return; }
  c.save({ P }, 'Everything on this row stands together now, in the same order.');
};

// ---- the list of rows in the panel: where a new one goes, and which one goes
const rowsList = (c, q) => {
  const g = geo(q), n = g.rows.length, o = [], add = (j) => o.push({ add: true, row: false, t: j === 0 ? 'Add a row at the top' : j === n ? 'Add a row at the bottom' : 'Add a row here', go: () => c.addRow(q.id, j) });
  g.rows.forEach((r, j) => {
    const k = thingsOn(c, new Set([q.id + r.id])).length;
    add(j);
    o.push({ add: false, row: true, t: rowN(j, n), note: k ? k + (k === 1 ? ' thing' : ' things') : 'empty', go: () => c.setState({ sel: q.id + r.id, say: '', undo: false }), gone: () => c.dropRow(q.id, j), goneA: 'Take out the ' + rowN(j, n).toLowerCase() });
  });
  add(n);
  return o;
};
