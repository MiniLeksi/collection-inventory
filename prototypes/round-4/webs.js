// Spider webs and spiders hold on to something: a web grows where wood meets the wall, so one straight edge of it
// lies along a piece of wood, the window frame or the ceiling. A spider hangs by its thread from the underside of something.
// h.at = {e: the edge it holds on to, d: how far along}
const edgesOf = (c) => {
  const s = c.state, bay = s.fu.bay;
  return [{ id: 'top', y: CEIL, a: 0, b: c.W(), n: 'the ceiling' }, { id: 'sill', y: 470, a: 842 + bay, b: 1058 + bay, n: 'the window sill' }]
    .concat(s.sh.map((b) => ({ id: b.id, y: b.y + (b.t || 22), a: b.x - 8, b: b.x + b.w + 8, n: 'a wall shelf' })),
      s.cases.flatMap((k) => { const g = geo(k), o = { a: 152 + g.up, b: 812, n: k.n }; return [{ ...o, id: k.id + ':l', x: k.x + 24, left: true }, { ...o, id: k.id + ':r', x: k.x + g.W - 24, left: false }]; }),
      [{ id: 'win:l', x: 834 + bay, left: true, a: 214, b: 440, n: 'the window' }, { id: 'win:r', x: 1066 + bay, left: false, a: 214, b: 440, n: 'the window' }]);
};
// What a web may not grow over
const webBlocks = (c) => {
  const s = c.state, bay = s.fu.bay, k = c.crate();
  return s.cases.map((q) => { const g = geo(q); return { n: 'the bookcase', x: q.x + 24, y: 112 + g.up, w: g.W - 48, h: 714 - g.up }; })
    .concat(s.sh.map((b) => ({ n: 'a wall shelf', x: b.x - 8, y: b.y, w: b.w + 16, h: b.t || 22 })),
      [{ n: 'the window', x: 834 + bay, y: 92, w: 232, h: 378 }, { n: 'the chest', x: 858 + bay, y: 702, w: 244, h: 110 }, { n: 'the unpacking box', x: k.x, y: k.y - 50, w: k.w, h: k.h + 50 }]);
};
const webHit = (c, h, blocks, list) => {
  const r = hangBox(h);
  if (r.x < 0 || r.x + r.w > c.W()) return 'the end of the wall';
  if (r.y < CEIL) return 'the ceiling';
  if (r.y + r.h > FLOOR) return 'the floor';
  const o = blocks.concat(list.filter((q) => q.id !== h.id && !q.on).map(hangBox)).find((b) => over(r, b));
  return o ? o.n : '';
};
const holdsOn = (h, E) => {
  const r = hangBox(h), t = 20 * h.z;
  return E.find((e) => (e.y != null
    ? Math.abs(r.y - e.y) < 1 && (h.k === 'spider' ? r.x + t > e.a && r.x + t < e.b : r.x > e.a - 0.6 && r.x + r.w < e.b + 0.6)
    : h.k === 'web' && !!h.f === e.left && Math.abs((e.left ? r.x + r.w : r.x) - e.x) < 1 && r.y > e.a - 0.6 && r.y + r.h < e.b + 0.6));
};
const tied = (h, e) => ({ ...h, at: { e: e.id, d: e.y != null ? h.x - e.a : 0 } });
// The nearest spot where it can hold on, or null. Close to a corner it goes right into the corner.
const webSpot = (c, h, reach, o = {}) => {
  const E = o.E || edgesOf(c), B = o.B || webBlocks(c), list = o.list || c.state.hang, { w, h: H } = hangSizeOf(h), t = 20 * h.z, sides = E.filter((e) => e.y == null), fit = (v, a, b) => Math.max(a, Math.min(b, v));
  let best = null;
  const test = (q, e, bonus = 0) => {
    const far = Math.hypot(q.x - h.x, q.y - h.y);
    if (far > reach || (best && far - bonus >= best.far) || webHit(c, q, B, list)) return;
    best = { far: far - bonus, h: tied(q, e) };
  };
  for (const e of E) {
    const flat = e.y != null, spider = h.k === 'spider', lo = flat && spider ? e.a + 4 - t : e.a, hi = flat ? (spider ? e.b - 4 - t : e.b - w) : e.b - H;
    if (hi < lo || (spider && !flat) || (flat ? Math.abs(e.y - h.y) : Math.abs(e.x - h.x - (e.left ? w : 0))) > reach) continue;
    const from = fit(flat ? h.x : h.y, lo, hi), at = (v) => (flat ? { ...h, x: v, y: e.y } : { ...h, f: e.left, x: e.x - (e.left ? w : 0), y: v });
    for (let d = 0; d <= Math.min(reach, hi - lo); d += 10) {
      for (const v of d ? [from - d, from + d] : [from]) if (v >= lo && v <= hi) test(at(v), e);
      if (best && d > best.far + 12) break;
    }
    if (flat && !spider && !o.still) {
      for (const s of sides) if (e.y > s.a - 1 && e.y + H < s.b) { const x = s.x - (s.left ? w : 0); if (x >= lo - 0.5 && x <= hi + 0.5) test({ ...h, f: s.left, x, y: e.y }, e, 16); }
    }
  }
  return best && best.h;
};
// Where it is after the wood it holds on to has moved
const webGoes = (h, E) => {
  const e = h.at && E.find((q) => q.id === h.at.e), { w, h: H } = hangSizeOf(h);
  if (!e) return null;
  return e.y != null ? { ...h, x: e.id === 'top' ? h.x : e.a + h.at.d, y: e.y } : { ...h, x: e.x - (e.left ? w : 0), y: Math.max(e.a, Math.min(e.b - H, h.y)) };
};
const websAlong = (c) => { const E = edgesOf(c); return c.state.hang.map((h) => (HANG[h.k].web ? webGoes(h, E) || h : h)); };
// After a change of the wood: webs go along, and what has nothing to hold on to any more goes in the box
const settleWall = (c, o) => c.as(o, () => {
  const E = edgesOf(c), B = webBlocks(c), gone = [];
  let list = websAlong(c);
  for (const h of list.slice()) {
    if (h.on) { if (!hostThere(c, h.on.id)) { gone.push(h); list = list.filter((q) => q !== h); } continue; }
    if (!HANG[h.k].web || (holdsOn(h, E) && !webHit(c, h, B, list))) continue;
    const n = webSpot(c, h, 90, { E, B, list });
    if (!n) gone.push(h);
    list = n ? list.map((q) => (q === h ? n : q)) : list.filter((q) => q !== h);
  }
  return { o: { hang: list, ...(gone.length ? { kept: c.state.kept.concat(gone.map((v) => ({ t: 'hang', v }))) } : {}) },
    say: gone.length ? ' ' + (gone.length === 1 ? 'The ' + HANG[gone[0].k].n.toLowerCase() + ' came loose and is' : gone.length + ' things came loose and are') + ' in the unpacking box.' : '' };
});
