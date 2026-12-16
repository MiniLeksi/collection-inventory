// What hangs on the wall: posters, a picture of your own, spider webs.
// A poster never covers anything flat: the window, wood against the wall, another poster. Things stand in front of the wall, so a figure on a
// shelf or a plinth may have a poster behind it. A web may touch wood, but it stays off posters.
// {id, k: kind, x, y, z: size (1 = normal), f: turned around, p: key of a picture of your own, w and h: the shape of that picture,
//  a: tilt (stickers), at: what a web holds on to (webs.js), on: what a sticker is stuck on (stickers.js)}
const CEIL = -480; // underside of the ceiling
const FLOOR = 776;
const HANG = {
  him: { w: 120, h: 172, n: 'HIM poster', cv: 'him', by: 'Photo: Will Mumu Silva, CC BY 2.0, recoloured and cropped.' },
  pic: { w: 128, h: 134, n: 'Picture', cv: 'poster' },
  nosferatu: { w: 120, h: 172, n: 'Nosferatu poster' },
  raven: { w: 120, h: 160, n: 'Raven poster' },
  memento: { w: 120, h: 160, n: 'Skull poster' },
  moons: { w: 170, h: 78, n: 'Moon poster' },
  web: { w: 120, h: 120, n: 'Spider web', web: true },
  spider: { w: 40, h: 152, n: 'Spider', web: true },
  sbat: { w: 56, h: 56, n: 'Bat sticker', stick: true },
  sskull: { w: 56, h: 56, n: 'Skull sticker', stick: true },
  sheart: { w: 56, h: 56, n: 'Heart sticker', stick: true },
  mine: { w: 56, h: 56, n: 'Your sticker', stick: true },
};
const HANGS = [
  { id: 'h1', k: 'pic', x: 1938, y: 84, z: 1.1 },
  { id: 'h2', k: 'him', x: 2284, y: 70, z: 1 },
  { id: 'h3', k: 'nosferatu', x: 3262, y: 90, z: 1 },
  { id: 'h4', k: 'moons', x: 3398, y: 92, z: 0.8 },
  { id: 'h5', k: 'web', x: 3216, y: 300, z: 0.9, at: { e: 'c2:r', d: 0 } },
  { id: 'h6', k: 'spider', x: 846, y: 470, z: 0.8, at: { e: 'sill', d: 4 } },
  { id: 'h7', k: 'web', x: 2280, y: 582, z: 0.9, f: true, at: { e: 'w1', d: 328 } },
  { id: 'h8', k: 'sbat', x: 0, y: 0, z: 0.9, a: -12, on: { id: 'chest', s: '', u: 62, v: 34 } },
  { id: 'h9', k: 'sskull', x: 0, y: 0, z: 0.42, a: 6, on: { id: 'c1', s: 'l', u: 12, v: 150 } },
];
const hangSizeOf = (h) => { const k = HANG[h.k]; return { w: (h.w || k.w) * h.z, h: (h.h || k.h) * h.z }; };
// The room it takes on the wall
const hangBox = (h) => {
  const { w, h: H } = hangSizeOf(h), t = (h.a || 0) * Math.PI / 180, c = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), W = w * c + H * s, K = H * c + w * s;
  return { id: h.id, n: 'the ' + HANG[h.k].n.toLowerCase(), x: h.x + (w - W) / 2, y: h.y + (H - K) / 2, w: W, h: K };
};
const onWall = (c) => c.state.hang.filter((h) => !h.on);
const posters = (c) => onWall(c).filter((h) => !HANG[h.k].web).map(hangBox);

// Everything a poster has to stay clear of. Worked out once, then used for many places.
const wallBlocks = (c) => {
  return { all: c.stands().concat(shift([roomOf(c).hole], c.state.fu.bay)) };
};
// What is in the way of h, or '' if it can hang there
const hangHit = (c, h, blocks, list = c.state.hang) => {
  const r = hangBox(h);
  if (r.x < 0 || r.x + r.w > c.W()) return 'the end of the wall';
  if (r.y < CEIL + 4) return 'the ceiling';
  if (r.y + r.h > FLOOR) return 'the floor';
  const o = blocks.all.concat(list.filter((q) => q.id !== h.id && !q.on).map(hangBox)).find((b) => over(r, b));
  return o ? o.n : '';
};
// After a bookcase changed: is every poster still free? (Webs see to themselves, in settleWall.)
const hangsOk = (c) => {
  const b = wallBlocks(c), flat = c.state.hang.filter((q) => !HANG[q.k].web), h = flat.find((q) => !q.on && hangHit(c, q, b, flat));
  return h ? hangBox(h).n : '';
};
// The nearest free place within reach
const hangNear = (c, h, reach, step = 6, b = wallBlocks(c)) => {
  for (let d = 0; d <= reach; d += step) {
    for (let a = 0; a < (d ? 16 : 1); a++) {
      const q = { ...h, x: Math.round(h.x + d * Math.cos(a * Math.PI / 8)), y: Math.round(h.y + d * Math.sin(a * Math.PI / 8)) };
      if (!hangHit(c, q, b)) return q;
    }
  }
  return null;
};
const hangSave = (c, h, say, key, o) => c.save({ hang: c.state.hang.map((q) => (q.id === h.id ? h : q)), ...o }, say, key);

// Free wall near the middle of what you see
const freeWall = (c, o, sizes) => {
  const v = c.view(), m = (v.x0 + v.x1) / 2, b = wallBlocks(c), W = c.W();
  for (const z of sizes) {
    const w = hangSizeOf({ ...o, z }).w;
    let best = null;
    for (let y = 70; y <= 600; y += 15) {
      for (let x = 10; x < W; x += 15) {
        const far = Math.abs(x + w / 2 - m) + Math.abs(y - 180) / 2;
        if (best && far >= best.far) continue;
        const h = { ...o, x, y, z };
        if (!hangHit(c, h, b)) best = { h, far };
      }
    }
    if (best) return best.h;
  }
  return null;
};
// One that waits in the box is used first
const hangNew = (c, k, o) => {
  const K = HANG[k], s = c.state, old = !o && s.kept.find((q) => q.t === 'hang' && q.v.k === k && !q.v.p), v = c.view();
  if (old) { takeOut(c, old.v.id); return; }
  const h0 = { id: 'h' + Date.now() + '-' + s.hang.length, k, x: (v.x0 + v.x1) / 2, y: 200, z: 1, ...o };
  const h = K.web ? webSpot(c, h0, 1e4) : freeWall(c, h0, [1, 0.8, 0.6]);
  if (!h) { c.setState({ say: 'No free wall for it. Take something down first.', undo: false }); return; }
  const r = hangBox(h);
  c.save({ hang: s.hang.concat([h]), sel: h.id, decor: false, far: false, cx: r.x + r.w / 2, cy: h.y + 200 },
    K.web ? 'It holds on there. Drag it to another edge if you like.' : K.stick ? 'It is on the wall. Drag it onto a book, a jar, a bookcase or anything flat.' : 'It is up. Drag it anywhere the wall is free.');
};
// Up again from the box: the old place if that is free, or else somewhere near
const hangAgain = (c, h) => {
  if (HANG[h.k].web) return webSpot(c, h, 60) || webSpot(c, { ...h, x: (c.view().x0 + c.view().x1) / 2 }, 1e4);
  if (h.on && hostSide(c, h.on)) return h;
  const { on, ...o } = h;
  return (!on && hangNear(c, o, 60)) || freeWall(c, o, [h.z, 0.8, 0.6, 0.4]);
};
const hangSize = (c, h, v) => {
  const K = HANG[h.k], k = hangSizeOf({ ...h, z: 1 }), b = K.web ? null : wallBlocks(c), lim = K.stick ? [15, 500] : [50, 220], want = Math.max(lim[0], Math.min(lim[1], v)), up = want / 100 > h.z;
  if (h.on) { stickSize(c, h, want); return; }
  const w = K.web && { E: edgesOf(c), B: webBlocks(c) };
  const at = (z) => {
    if (!K.web) return { ...h, z, x: h.x + k.w * (h.z - z) / 2, y: K.stick ? h.y + k.h * (h.z - z) / 2 : h.y };
    return { ...h, z, x: h.k === 'spider' ? h.x + 20 * (h.z - z) : h.f ? h.x + k.w * (h.z - z) : h.x }; // the corner, or the thread, stays where it is
  };
  const no = (q) => (!K.web ? hangHit(c, q, b) : webHit(c, q, w.B, c.state.hang) || (holdsOn(q, w.E) ? '' : 'the end of what it holds on to'));
  let got = null, why = '';
  for (let z = want; up ? z / 100 > h.z : z / 100 < h.z; z += up ? -5 : 5) {
    why = no(at(z / 100));
    if (!why) { got = at(z / 100); break; }
  }
  if (got) hangSave(c, K.web ? tied(got, holdsOn(got, w.E)) : got, Math.round(got.z * 100) === want ? 'Changed.' : 'That is as big as it can get here.', 'size' + h.id);
  else if (why) c.setState({ say: 'Any bigger and it would touch ' + why + '.', undo: false });
};
const hangStep = (c, h, dx, dy) => {
  const q = { ...h, x: h.x + dx, y: h.y + dy };
  if (h.on) { stickStep(c, h, dx, dy); return; }
  if (HANG[h.k].web) {
    const n = webSpot(c, q, 0.5, { still: true });
    if (n) hangSave(c, n, 'Moved.', 'step' + h.id);
    else c.setState({ say: 'It has to hold on to something there. Drag it to another edge.', undo: false });
    return;
  }
  const why = hangHit(c, q, wallBlocks(c));
  if (why) c.setState({ say: 'It touches ' + why + '.', undo: false });
  else hangSave(c, q, 'Moved.', 'step' + h.id);
};
const hangTurn = (c, h) => {
  const q = { ...h, f: !h.f }, n = webSpot(c, q, 0.5, { still: true });
  if (n && n.f === q.f) hangSave(c, n, 'Turned around.');
  else c.setState({ say: 'Turned around it would not hold on to anything here.', undo: false });
};

// Dragging: only the piece itself moves, the rest of the room is not drawn again
const hangMove = (c, e) => {
  const d = c.d, w = c.at(e), el = c.el('[data-hang="' + d.hang + '"]');
  if (!d.h0) { d.h0 = c.state.hang.find((h) => h.id === d.hang); d.K = HANG[d.h0.k]; if (d.K.web) d.w = { E: edgesOf(c), B: webBlocks(c) }; else d.blocks = wallBlocks(c); }
  const box = overBox(c, w, e);
  if (box !== !!d.toBox) { d.toBox = box; litBox(c, box); }
  if (d.K.stick) { stickMove(c, d, w, box); return; }
  d.h = { ...d.h0, x: d.h0.x + w.x - d.wx, y: d.h0.y + w.y - d.wy };
  const to = d.K.web && !box ? webSpot(c, d.h, 110, d.w) : null, at = to || d.h;
  d.spot = to;
  d.no = box ? '' : d.K.web ? (to ? '' : 'nothing') : hangHit(c, d.h, d.blocks);
  if (el) Object.assign(el.style, { left: at.x + 'px', top: at.y + 'px', zIndex: 9, outline: d.no ? '2px dashed #c0564f' : '2px solid #f0e6d2' });
  if (el && d.K.web) el.firstElementChild.style.transform = at.f ? 'scaleX(-1)' : '';
};
const hangRest = (c, d) => {
  const el = c.el('[data-hang="' + d.hang + '"]');
  litBox(c, false);
  stickRest(d);
  if (el && d.h && !d.h0.on) {
    Object.assign(el.style, { left: d.h0.x + 'px', top: d.h0.y + 'px', zIndex: '', outline: '' });
    if (d.K.web) el.firstElementChild.style.transform = d.h0.f ? 'scaleX(-1)' : '';
  }
};
const hangDrop = (c, d) => {
  hangRest(c, d);
  if (!d.h0) return;
  if (d.toBox) { keepHang(c, d.h0); return; }
  if (d.K.stick) { stickDrop(c, d); return; }
  const to = d.K.web ? d.spot : hangNear(c, d.h, 60);
  if (to) hangSave(c, to, 'Moved.', '', { sel: to.id, decor: false, pick: [] });
  else c.setState({ say: d.K.web ? 'There is nothing to hold on to there, so it went back. Try the side of a bookcase, under a shelf, or the ceiling.' : 'There it would touch ' + d.no + ', so it went back.', undo: false });
};

// A picture from your computer, made small enough. The real app keeps it in its own database, next to the built-in ones.
const readPicture = (c, label, max, then) => {
  const n = document.createElement('input');
  n.type = 'file'; n.accept = 'image/*'; n.tabIndex = -1;
  n.setAttribute('aria-label', label);
  n.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none';
  document.body.append(n);
  n.oncancel = () => n.remove();
  n.onchange = () => {
    const f = n.files && n.files[0];
    n.remove();
    if (!f) return;
    const url = URL.createObjectURL(f), m = new Image();
    m.onerror = () => c.setState({ say: 'That picture would not open. Try a JPEG or PNG.', undo: false });
    m.onload = () => {
      const w = m.width || 300, h = m.height || 300, s = Math.min(1, max / Math.max(w, h)), k = document.createElement('canvas');
      k.width = Math.max(1, Math.round(w * s)); k.height = Math.max(1, Math.round(h * s));
      k.getContext('2d').drawImage(m, 0, 0, k.width, k.height);
      URL.revokeObjectURL(url);
      const p = 'p' + Date.now();
      c.setState({ hp: { ...c.state.hp, [p]: /jpe?g$/.test(f.type) ? k.toDataURL('image/jpeg', 0.86) : k.toDataURL('image/webp', 0.9) } });
      then(p, w / h, k);
    };
    m.src = url;
  };
  n.click();
};
// The frame takes the shape of the picture when there is room for that, and cuts the edges off when there is not
const hangPicture = (c, h) => readPicture(c, 'Picture for the wall', 640, (p, ratio0, pic) => {
  const ratio = HANG[h.k].stick ? stickerCut(c, p, pic) : ratio0;
  const now = c.state.hang.find((q) => q.id === h.id) || h, k = HANG[now.k], r = Math.max(0.3, Math.min(3.4, ratio)), old = hangSizeOf({ ...now, z: 1 });
  const area = Math.sqrt(k.w * k.h), n = { ...now, p, w: Math.round(area * Math.sqrt(r)), h: Math.round(area / Math.sqrt(r)) };
  if (!now.on) n.x = now.x + (old.w - n.w) * now.z / 2;
  const fits = now.on || k.stick ? n : hangNear(c, n, 60);
  hangSave(c, now.on ? n : fits && !hangHit(c, fits, wallBlocks(c)) ? fits : { ...now, p }, 'Your picture is up.');
});
// A sticker has the shape of what is in the picture: see-through stays see-through, and a plain background is cut away. Gives the new shape.
const stickerCut = (c, p, pic) => {
  const q = shaped(pic);
  c.setState({ hp: { ...c.state.hp, [p]: q.url } });
  return q.w / q.h;
};
const ownSticker = (c) => readPicture(c, 'Picture for a sticker', 480, (p, _, pic) => {
  const r = Math.max(0.15, Math.min(7, stickerCut(c, p, pic)));
  hangNew(c, 'mine', { p, w: Math.round(r > 1 ? 56 : 56 * r), h: Math.round(r > 1 ? 56 / r : 56) });
});

// PICS lists the pictures this build was given. Without its picture a frame shows its drawing, and needs no credit.
const hasPic = (k) => !!k.cv && (typeof PICS === 'undefined' || PICS.includes(k.cv));
// How one is drawn, on the wall and in the box
const hangArt = (c, h) => {
  const k = HANG[h.k], z = hangSizeOf({ ...h, z: 1 }), src = h.p ? c.state.hp[h.p] || '' : '', cv = hasPic(k), frame = !k.stick && (src || cv || h.k === 'pic');
  return {
    vb: frame ? '0 0 128 134' : '0 0 ' + z.w + ' ' + z.h, href: '#' + NS + 'h-' + (frame ? 'pic' : h.k), img: cv && !src, cv: cv ? 'cv-' + k.cv : '', own: !!src, src, par: frame ? 'none' : 'xMidYMid meet',
    art: 'position:absolute;inset:0;width:100%;height:100%;overflow:visible' + (h.f ? ';transform:scaleX(-1)' : ''),
    imgS: 'position:absolute;' + (k.stick ? 'inset:0;width:100%;height:100%;object-fit:fill' : 'inset:0;width:100%;height:100%;box-sizing:border-box;object-fit:cover;border:6px solid #171316;outline:1px solid #6b5a3a;outline-offset:-5px'),
  };
};
// What the page needs to draw them
const hangView = (c, far) => {
  const s = c.state, sel = s.hang.find((h) => h.id === s.sel);
  const hangs = onWall(c).map((h) => {
    const k = HANG[h.k], z = hangSizeOf(h);
    return {
      ...hangArt(c, h), id: h.id, aria: k.n + '. Drag it, or select it to change it',
      style: 'position:absolute;padding:0;border:0;background:none;touch-action:none;left:' + h.x + 'px;top:' + h.y + 'px;width:' + z.w + 'px;height:' + z.h + 'px;cursor:' + (far ? 'zoom-in' : 'grab') + ';' + (h.a ? 'transform:rotate(' + h.a + 'deg);' : '') +
        (k.web ? '' : k.stick ? 'filter:' + stickEdge(s.sel === h.id ? '#f0e6d2' : '') + ';' : 'box-shadow:0 5px 12px rgb(0 0 0 / .5);') + (s.sel === h.id && !k.stick ? 'outline:2px solid #d8cdb8;outline-offset:3px;' : ''),
      down: (e) => { if (!far) { e.stopPropagation(); c.hold(e, { hang: h.id }); } },
      click: () => { if (c.skip || c.moved) { c.skip = false; return; } c.setState(far ? { far: false, cx: h.x + z.w / 2, cy: h.y + z.h / 2, live: false } : { sel: h.id, decor: false, pick: [], say: '', undo: false }); },
    };
  });
  let hg = {};
  if (sel) {
    const k = HANG[sel.k], q = sel.on && hostSide(c, sel.on), f = q ? stickFit(sel, q) : hangSizeOf(sel), step = (x, y) => () => hangStep(c, sel, x, y), host = sel.on && !q ? (IT[sel.on.id] ? IT[sel.on.id].n : 'something') : '';
    hg = {
      n: k.n, z: Math.round(sel.z * 100 * (f.f || 1)), zT: cm(f.w) + ' × ' + cm(f.h), lo: k.stick ? 15 : 50, hi: k.stick ? 500 : 220, size: (e) => hangSize(c, sel, +e.target.value),
      tip: k.web ? 'It has to hold on to something: the side of a bookcase, the underside of a shelf, the window or the ceiling. Drag it close and it takes hold.'
        : k.stick ? (host ? 'It is on ' + host + ', on the side you do not see now.' : q ? 'On: ' + q.n + '.' : 'On the wall.') + ' Drag it onto a book, a jar, a poster, the chest or the frame of a bookcase.' : 'Drag it anywhere the wall is free.',
      pic: !k.web, web: sel.k === 'web', stick: !!k.stick, by: k.by || '', hasBy: !!k.by && !sel.p && hasPic(k), choose: () => hangPicture(c, sel), turn: () => hangTurn(c, sel),
      a: sel.a || 0, aT: (sel.a || 0) + ' degrees', tilt: (e) => stickTilt(c, sel, +e.target.value),
      l: step(-6, 0), r: step(6, 0), u: step(0, -6), d: step(0, 6), gone: () => keepHang(c, sel), goneT: sel.p ? 'Put it in the box' : 'Put it away',
    };
  }
  const btn = (k) => ({ n: HANG[k].n, ...hangPic(c, k), go: () => hangNew(c, k) }), all = Object.keys(HANG).filter((k) => k !== 'mine');
  return { hangs, hg, isHang: !!sel, flats: flatView(c), hangBtns: s.decor ? all.filter((k) => !HANG[k].stick).map(btn) : [], stickBtns: s.decor ? all.filter((k) => HANG[k].stick).map(btn) : [], ownStick: () => ownSticker(c) };
};

// The name of a bookcase in the whole-wall view: above it, or beside it when it stands against the ceiling
const nameTag = (c, kase, v) => {
  const all = c.state.cases, g = geo(kase), tip = 34 + g.up, z = v.z, R = kase.x + g.W;
  if ((tip - CEIL) * z >= 68) return { above: true, tag: 'display:flex;flex-direction:column;align-items:center' };
  const right = Math.min(c.W(), ...all.filter((q) => q.x >= R - 1).map((q) => q.x)) - R;
  const left = kase.x - Math.max(0, ...all.filter((q) => q.x < kase.x).map((q) => q.x + geo(q).W));
  const taken = onWall(c).map(hangBox).concat(c.state.sh.map((b) => ({ x: b.x - 8, y: b.y - b.c, w: b.w + 16, h: b.c + 22 })),
    shift([roomOf(c).hole], c.state.fu.bay).map((o) => ({ ...o, h: o.h + 30 })));
  let best = null;
  for (const [side, gap] of [['right', right], ['left', left]]) {
    const w = Math.min(gap * z - 14, 190), thin = w < 84, pw = thin ? 56 : w, h = (thin ? 190 : 84) / z;
    if (gap * z < 62) continue;
    for (let y = Math.max(tip, CEIL + 10); y < 500; y += 30) {
      const r = { x: side === 'right' ? R + 6 / z : kase.x - (6 + pw) / z, y, w: pw / z, h };
      const bad = taken.some((o) => over(r, o)), cost = y + (bad ? 5000 : 0) + (side === 'left' ? 1 : 0);
      if (!best || cost < best.cost) best = { cost, side, y, pw, thin };
      if (!bad) break;
    }
  }
  const pad = 'position:absolute;box-sizing:border-box;display:flex;padding:4px 6px;text-shadow:0 0 6px #0b0a0c,0 1px 3px #0b0a0c;'; // a shadow, no box: it reads like the names above the bookcases
  if (!best) return { above: false, tag: pad + 'flex-direction:column;align-items:center;left:50%;top:' + 110 * z + 'px;transform:translateX(-50%)' };
  return {
    above: false, side: best.side, y: best.y,
    tag: pad + (best.side === 'right' ? 'left' : 'right') + ':calc(100% + ' + (16 * z + 6) + 'px);top:' + (best.y - tip) * z + 'px;width:' + (best.thin ? best.pw + 'px;' : 'max-content;max-width:' + best.pw + 'px;') +
      (best.thin ? 'writing-mode:vertical-rl;align-items:flex-start;flex-direction:column' : 'flex-direction:column;align-items:' + (best.side === 'right' ? 'flex-start' : 'flex-end') + ';text-align:' + (best.side === 'right' ? 'left' : 'right') + ';white-space:normal;overflow-wrap:anywhere'),
  };
};
