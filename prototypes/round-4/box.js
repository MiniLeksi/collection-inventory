// The unpacking box takes everything: books and decorations (state.box) and what hung on the wall (state.kept).
// kept: [{t: 'hang', v: a poster, web, spider or sticker} or {t: 'shelf', v: a wall shelf}], each with its size and picture
const keepHang = (c, h, say) => c.save({ hang: c.state.hang.filter((q) => q.id !== h.id), kept: c.state.kept.concat([{ t: 'hang', v: h }]), sel: '' },
  say || 'It is in the unpacking box. Open the box to put it up again.');
const keepShelf = (c, b) => {
  if (c.kids(c.state.P, b.id).length) { c.setState({ say: 'Take the things off it first.', undo: false }); return false; }
  c.save({ sh: c.state.sh.filter((q) => q.id !== b.id), kept: c.state.kept.concat([{ t: 'shelf', v: b }]), sel: '' }, (b.k ? 'The plinth' : 'The shelf') + ' is in the unpacking box.');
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
    c.save({ sh: s.sh.concat([b]), kept, sel: id, tray, far: false, cx: b.x + b.w / 2, cy: b.y }, 'The shelf is up again.');
    return;
  }
  const h = hangAgain(c, e.v);
  if (!h) { c.setState({ say: 'No free place for it. Take something down first.', undo: false }); return; }
  const f = h.on && stickPlace(c, h), r = f ? { x: f.x, y: f.y, w: 0 } : hangBox(h);
  c.save({ hang: s.hang.concat([h]), kept, sel: id, tray, far: false, cx: r.x + r.w / 2, cy: r.y + 120 }, 'It is up again.');
};

const keptView = (c) => c.state.kept.map(({ t, v }) => {
  const shelf = t === 'shelf', r = shelf ? { w: Math.min(190, v.w * 0.5), h: 22 } : hangSizeOf(v), k = Math.min(1, 104 / r.h, 190 / r.w);
  return {
    ...(shelf ? { vb: '0 0 1 1', href: '', cv: '', img: false, own: false, src: '' } : hangArt(c, v)), art: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible',
    n: shelf ? (v.k ? 'Plinth' : 'Wall shelf') : HANG[v.k].n, aria: 'Put it up again: ' + (shelf ? (v.k ? 'plinth' : 'wall shelf') : HANG[v.k].n), go: () => { if (c.skip) { c.skip = false; return; } takeOut(c, v.id); },
    pic: 'position:relative;display:block;width:' + (r.w * k).toFixed(1) + 'px;height:' + (r.h * k).toFixed(1) + 'px' + (shelf ? ';box-sizing:border-box;background:#50393b;border-bottom:7px solid #1c1416' : ''),
  };
});
