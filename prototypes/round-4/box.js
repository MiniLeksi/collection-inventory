// The unpacking box is for the collection (state.box), in the order you give it. Decorations do not go in: a skull, a web, a poster or a
// shelf you take away is put away, and Decorate brings another one. Only what has a picture of your own on it is kept (state.kept).
// kept: [{t: 'hang', v: a poster, web, spider or sticker} or {t: 'shelf', v: a wall shelf}], each with its size and picture
const keepHang = (c, h) => c.save({ hang: c.state.hang.filter((q) => q.id !== h.id), ...(h.p ? { kept: c.state.kept.concat([{ t: 'hang', v: h }]) } : {}), sel: '' },
  h.p ? 'Your picture is in the unpacking box. Open the box to put it up again.' : 'It is put away. Decorate brings another one.');
const keepShelf = (c, b) => {
  if (c.kids(c.state.P, b.id).length) { c.setState({ say: 'Take the things off it first.', undo: false }); return false; }
  c.save({ sh: c.state.sh.filter((q) => q.id !== b.id), sel: '' }, (b.k ? 'The plinth' : 'The shelf') + ' is put away. Decorate brings another one.');
  return true;
};
const overBox = (c, w, e) => {
  const k = c.crate();
  return (c.d && e.clientY > c.d.B) || (w.x > k.x && w.x < k.x + k.w && w.y > k.y - 50 && w.y < k.y + k.h);
};
const litBox = (c, on) => {
  const el = c.el('[data-crate]');
  if (el) el.style.filter = on ? 'brightness(1.35) drop-shadow(0 0 10px rgb(226 180 110 / .8))' : '';
};

// Free wall for a shelf: where it was, or else the nearest free strip to the middle of what you see
// kind 'plinth': a column that stands on the floor, so only its place along the wall is free
const freeShelf = (c, b, kind = b && b.k) => {
  const s = c.state, v = c.view(), m = (v.x0 + v.x1) / 2, W = c.W();
  if (b && !c.bump(s.sh.concat([b]), b.id)) return b;
  let best = null;
  const col = kind === 'plinth', base0 = col ? { k: kind } : {};
  for (const w of b ? [b.w] : col ? [170, 130] : [300, 220]) {
    if (best) break;
    for (let y = col ? (b ? b.y : 690) : 640; y >= 200; y -= col ? 1000 : 20) {
      for (let x = 20; x < W - w - 20; x += 20) {
        const far = Math.abs(x - m) + Math.abs(y - 440) / 2;
        if (best && far >= best.far) continue;
        const a = { x: x - 8, y: y - 150, w: w + 16, h: col ? 988 - y : 198 };
        if (shift([roomOf(c).hole], s.fu.bay).concat(c.fixed(), c.things(s.P)).some((o) => over(a, o))) continue;
        best = { far, b: { ...base0, ...b, x, y, w } };
      }
    }
  }
  return best && best.b;
};
const uid = (p) => p + Date.now() + '-' + Math.floor(Math.random() * 1e6); // the two rooms never use the same name
const shelfNew = (c) => {
  const b = freeShelf(c), s = c.state;
  if (!b) { c.setState({ say: 'No free wall for another shelf. Move one, or add a bookcase.', undo: false }); return; }
  const id = uid('w');
  c.save({ sh: s.sh.concat([{ ...b, id, c: 150, n: 'Wall shelf ' + (s.sh.length + 1) }]), sel: id, decor: false, far: false, cx: b.x + b.w / 2, cy: b.y }, 'The new shelf is up. Drag it anywhere that is free.');
};

// Out of the box and up again
const takeOut = (c, id) => {
  const s = c.state, e = s.kept.find((q) => q.v.id === id);
  if (!e) return;
  const kept = s.kept.filter((q) => q !== e), tray = kept.length + s.box.length > 0;
  if (e.t === 'shelf') {
    const b = freeShelf(c, e.v);
    if (!b) { c.setState({ say: 'No free wall for that shelf now.', undo: false }); return; }
    c.save({ sh: s.sh.concat([b]), kept, kp: '', sel: id, tray, far: false, cx: b.x + b.w / 2, cy: b.y }, 'The shelf is up again.');
    return;
  }
  const h = hangAgain(c, e.v);
  if (!h) { c.setState({ say: 'No free place for it. Take something down first.', undo: false }); return; }
  const f = h.on && stickPlace(c, h), r = f ? { x: f.x, y: f.y, w: 0 } : hangBox(h);
  c.save({ hang: s.hang.concat([h]), kept, kp: '', sel: id, tray, far: false, cx: r.x + r.w / 2, cy: r.y + 120 }, 'It is up again.');
};

const keptView = (c) => c.state.kept.map(({ t, v }) => {
  const shelf = t === 'shelf', r = shelf ? { w: Math.min(190, v.w * 0.5), h: 22 } : hangSizeOf(v), k = Math.min(1, 104 / r.h, 190 / r.w);
  return {
    ...(shelf ? { vb: '0 0 1 1', href: '', cv: '', img: false, own: false, src: '' } : hangArt(c, v)), art: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible',
    n: shelf ? (v.k ? 'Plinth' : 'Wall shelf') : HANG[v.k].n, aria: (shelf ? (v.k ? 'Plinth' : 'Wall shelf') : HANG[v.k].n) + '. Select it, or drag it up into the room', id: v.id, on: c.state.kp === v.id ? 'true' : 'false',
    go: () => { if (c.skip) { c.skip = false; return; } c.setState({ kp: c.state.kp === v.id ? '' : v.id, pick: [], say: '', undo: false }); },
    down: (e) => { if (!((e.button || 0) > 0)) c.hold(e, { kept: v.id }); },
    css: 'position:relative;flex:none;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;min-width:64px;margin-right:12px;padding:0;border:0;background:none;font-size:16px;line-height:1.1;cursor:grab;touch-action:pan-x;user-select:none' + (c.state.kp === v.id ? ';outline:2px solid #e8c48a;outline-offset:3px' : ''),
    pic: 'position:relative;display:block;width:' + (r.w * k).toFixed(1) + 'px;height:' + (r.h * k).toFixed(1) + 'px' + (shelf ? ';box-sizing:border-box;background:#50393b;border-bottom:7px solid #1c1416' : ''),
  };
});

// ---- your own order in the box
// Before which thing would it land at x? '' is the end. null: not over the things at all
const slotIn = (c, x, kind, ids) => {
  const tray = c.el('[data-tray]');
  if (!tray) return null;
  for (const el of tray.querySelectorAll('[data-' + kind + ']')) {
    const id = el.dataset[kind], r = el.getBoundingClientRect();
    if (!ids.includes(id) && x < r.left + r.width / 2) return id;
  }
  return '';
};
const traySlot = (c, x, ids) => slotIn(c, x, 'box', ids);
const trayMark = (D, id, last) => (!D || D.slot == null ? '' : D.slot === id ? ';box-shadow:-6px 0 0 #f0c987' : D.slot === '' && last ? ';box-shadow:6px 0 0 #f0c987' : '');
const reordered = (l, ids, before) => {
  const mine = l.filter((k) => ids.includes(k)), rest = l.filter((k) => !ids.includes(k)), j = before ? rest.indexOf(before) : rest.length;
  return rest.slice(0, j).concat(mine, rest.slice(j));
};
const trayPut = (c, ids, before) => {
  const s = c.state, box = reordered(s.box, ids, before);
  if (box.every((k, j) => k === s.box[j])) c.setState({ drag: null, live: false });
  else c.save({ box, drag: null, live: false }, 'Moved in the box.');
};
// Arrow keys: what you selected in the box goes one place along
const trayStep = (c, d) => {
  const l = c.state.box, ids = c.state.pick.filter((k) => l.includes(k)), rest = l.filter((k) => !ids.includes(k)), first = l.findIndex((k) => ids.includes(k)), j = Math.max(0, Math.min(rest.length, first + d));
  trayPut(c, ids, rest[j] || '');
};
// Near the edge of the box the row of things moves along. Says whether you are over the box.
const trayRoll = (c, q) => {
  const d = c.d, el = c.el('[data-tray]');
  if (!el || q.clientY <= d.B) return false;
  const r = el.getBoundingClientRect(), m = q.clientX < r.left + 60 ? -1 : q.clientX > r.right - 60 ? 1 : 0;
  if (!m) return false;
  el.scrollLeft += m * 14;
  return true;
};
// What hung on the wall has its own row of places, before the books
const keptEl = (c, id) => c.el('[data-kept="' + id + '"]');
const keptDrag = (c, e) => {
  const d = c.d, el = keptEl(c, d.kept), tray = c.el('[data-tray]');
  d.slot = e.clientY > d.B ? slotIn(c, e.clientX, 'kept', [d.kept]) : null;
  if (!el) return;
  Object.assign(el.style, { transform: 'translate(' + (e.clientX - d.px) / d.k + 'px,' + (e.clientY - d.py) / d.k + 'px)', zIndex: 3 });
  if (tray) for (const q of tray.querySelectorAll('[data-kept]')) q.style.boxShadow = q.dataset.kept === d.slot ? '-6px 0 0 #f0c987' : '';
};
const keptRest = (c, d) => {
  const el = keptEl(c, d.kept), tray = c.el('[data-tray]');
  if (el) Object.assign(el.style, { transform: '', zIndex: '' });
  if (tray) for (const q of tray.querySelectorAll('[data-kept]')) q.style.boxShadow = '';
};
const keptDrop = (c, d) => {
  keptRest(c, d);
  if (d.slot == null) { takeOut(c, d.kept); return; }
  const l = c.state.kept, ids = l.map((q) => q.v.id), to = reordered(ids, [d.kept], d.slot);
  if (to.some((k, j) => k !== ids[j])) c.save({ kept: to.map((k) => l.find((q) => q.v.id === k)) }, 'Moved in the box.');
};

// In the Choir, in Summoning and in the whole-wall view nothing can be put in the room by hand, so a thing in the box only moves
// along the box. In the Choir a CD let go above the box goes onto the wheel.
const boxEl = (c, id) => c.el('[data-box="' + id + '"]');
const trayHold = (c, e, id) => c.hold(e, { tr: id });
const trayRest = (c, d) => {
  const el = boxEl(c, d.tr), tray = c.el('[data-tray]');
  if (el) Object.assign(el.style, { transform: '', zIndex: '' });
  if (tray) for (const q of tray.querySelectorAll('[data-box]')) q.style.boxShadow = '';
};
const trayDrag = (c, e) => {
  const d = c.d, el = boxEl(c, d.tr), tray = c.el('[data-tray]'), l = c.state.box;
  trayRoll(c, e); // near an end the box scrolls along, and the place is still worked out
  d.slot = e.clientY > d.B ? traySlot(c, e.clientX, [d.tr]) : null;
  if (el) Object.assign(el.style, { transform: 'translate(' + (e.clientX - d.px) / d.k + 'px,' + (e.clientY - d.py) / d.k + 'px)', zIndex: 3 });
  if (tray) for (const q of tray.querySelectorAll('[data-box]')) q.style.boxShadow = q.dataset.box === d.slot ? '-6px 0 0 #f0c987' : d.slot === '' && q.dataset.box === l[l.length - 1] && q.dataset.box !== d.tr ? '6px 0 0 #f0c987' : '';
};
const trayDrop = (c, d) => {
  trayRest(c, d);
  if (d.slot != null) { trayPut(c, [d.tr], d.slot); return; }
  const s = c.state, cd = item(d.tr).kind === 'CD';
  if (s.room === 'choir' && cd && c.stat(d.tr) === 'own') onWheel(c, d.tr);
  else c.setState({ say: s.room === 'choir' ? (cd ? 'A place is only kept for it. Press Found it first.' : 'Only CDs go on the wheel. Take it to its own room.') : s.hall ? 'Nothing can be put down here. Go to its room.' : 'Come closer to put it in the room.', undo: false });
};
// What one thing in the box is, when you click it
const boxPreview = (c) => {
  const s = c.state, l = s.pick.filter((k) => s.box.includes(k)), id = l.length === 1 ? l[0] : '';
  if (!id || !s.tray) return { prev: false, prevStyle: '' };
  const i = item(id), j = s.box.indexOf(id), own = c.stat(id) === 'own', w = i.vs ? 120 : 132, t = c.thumb(id, w);
  return {
    prev: true, prevN: i.n, prevBy: i.by || '', prevNum: 'Number ' + (j + 1) + ' of ' + s.box.length + ' in the box', prevOwn: !own, prevNot: 'You do not have it yet. Its place is kept.',
    prevT: { ...t, n: i.n, pcBox: t.pcBox + (t.pc || t.pcI ? '' : ';display:none') },
    prevFirst: j === 0, prevLast: j === s.box.length - 1,
    prevEarlier: () => trayStep(c, -1), prevLater: () => trayStep(c, 1),
    prevWheel: s.room === 'choir' && i.kind === 'CD' && own, prevWheelGo: () => onWheel(c, id),
    prevStyle: 'position:absolute;z-index:31;left:16px;bottom:' + (TRAY + 12) + 'px;width:430px;max-width:calc(100% - 32px);box-sizing:border-box;padding:14px 16px;display:flex;gap:16px;align-items:flex-start;background:#2c2022;border-top:8px solid #50393b;box-shadow:0 10px 30px rgb(0 0 0 / .55)',
  };
};

// ---- deleting: it leaves the collection and the list. Only Undo brings it back.
const boxDelete = (c, ids, yes) => {
  const s = c.state, l = ids.filter((k) => s.box.includes(k));
  if (!l.length) return;
  const n = l.length === 1 ? item(l[0]).n : 'these ' + l.length + ' things';
  if (!yes) { c.setState({ ask: { t: 'Delete ' + n + '? ' + (l.length === 1 ? 'It leaves' : 'They leave') + ' your collection.', y: 'Delete', n: 'Keep ' + (l.length === 1 ? 'it' : 'them'), go: () => boxDelete(c, l, true) }, say: '', undo: false }); return; }
  const st = { ...s.st };
  l.forEach((k) => { if (IT[k]) st[k] = 'gone'; });
  c.save({ box: s.box.filter((k) => !l.includes(k)), st, pick: [], sel: '', hang: s.hang.filter((h) => !(h.on && l.includes(h.on.id))) }, (l.length === 1 ? n + ' is' : l.length + ' things are') + ' deleted.');
};
const keptDelete = (c, id) => {
  const q = c.state.kept.find((o) => o.v.id === id);
  if (q) c.save({ kept: c.state.kept.filter((o) => o !== q), kp: '' }, (q.t === 'shelf' ? (q.v.k ? 'The plinth' : 'The wall shelf') : 'The ' + HANG[q.v.k].n.toLowerCase()) + ' is deleted.');
};
const trayView = (c) => {
  const s = c.state, n = s.pick.filter((k) => s.box.includes(k)).length, kp = s.kept.some((q) => q.v.id === s.kp) ? s.kp : '';
  return {
    traySel: !!(n || kp), trayPlain: !n && !kp, trayUp: !!kp, trayDelT: kp || n === 1 ? 'Delete it' : 'Delete these ' + n,
    trayDel: () => (kp ? keptDelete(c, kp) : boxDelete(c, s.pick)), trayUpGo: () => takeOut(c, kp), ...boxPreview(c),
  };
};
