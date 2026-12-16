// The room for CDs: the Choir. About fifty cases on a wheel of spokes around an upright pole, seen from the front.
// Two of them face you. Scrolling, dragging or the arrow keys turn the wheel, pointing at one makes it grow, and a click takes it apart.
// Like the Summoning room it lies over the two real rooms, which wait in state.hall. But what you do here is saved, and Undo works:
// state.disc is the order of the CDs on the wheel.
const CDS = {
  h01: ['666 Ways to Love: Prologue', 'HIM'],
  h02: ['Greatest Lovesongs Vol. 666', 'HIM'],
  h03: ['Your Sweet Six Six Six', 'HIM'],
  h04: ['Join Me', 'HIM'],
  h05: ['Razorblade Romance', 'HIM'],
  h06: ['Gone With the Sin', 'HIM'],
  h08: ['Right Here in My Arms', 'HIM'],
  h10: ['Deep Shadows and Brilliant Highlights', 'HIM'],
  h12: ['Pretending', 'HIM'],
  h14: ['It’s All Tears', 'HIM'],
  h15: ['The Single Collection', 'HIM'],
  h16: ['Buried Alive by Love', 'HIM'],
  h17: ['Love Metal', 'HIM'],
  h18: ['The Funeral of Hearts', 'HIM'],
  h19: ['The Sacrament', 'HIM'],
  h20: ['And Love Said No', 'HIM'],
  h21: ['And Love Said No: The Greatest Hits', 'HIM'],
  h23: ['Solitary Man', 'HIM'],
  h24: ['Dark Light', 'HIM'],
  h25: ['Killing Loneliness', 'HIM'],
  h27: ['Wings of a Butterfly', 'HIM'],
  h28: ['Uneasy Listening Vol. 1', 'HIM'],
  h29: ['Bleed Well', 'HIM'],
  h30: ['The Kiss of Dawn', 'HIM'],
  h31: ['Uneasy Listening Vol. 2', 'HIM'],
  h32: ['Venus Doom', 'HIM'],
  h33: ['Digital Versatile Doom', 'HIM'],
  h34: ['Heartkiller', 'HIM'],
  h35: ['Screamworks', 'HIM'],
  h38: ['Live in Hel', 'HIM'],
  h39: ['Strange World', 'HIM'],
  h40: ['XX: Two Decades of Love Metal', 'HIM'],
  h41: ['Into the Night', 'HIM'],
  h42: ['Tears on Tape', 'HIM'],
  b01: ['Escapexstacy', 'Poisonblack'],
  b02: ['Lust Stained Despair', 'Poisonblack'],
  b03: ['Rush', 'Poisonblack'],
  b04: ['A Dead Heavy Day', 'Poisonblack'],
  b05: ['Of Rust and Bones', 'Poisonblack'],
  b06: ['Drive', 'Poisonblack'],
  b07: ['Mercury Falling', 'Poisonblack'],
  b09: ['Lyijy', 'Poisonblack'],
  t01: ['Imam samo teb', 'Toni Storaro'],
  t02: ['Dali e lyubov', 'Toni Storaro'],
  t03: ['100', 'Toni Storaro'],
  t04: ['Top top top', 'Toni Storaro'],
  t05: ['Izmama', 'Toni Storaro'],
  t06: ['Sestri po salzi', 'Toni Storaro'],
  t07: ['Bedni i bogati', 'Toni Storaro'],
  t08: ['Po teb', 'Toni Storaro'],
};
const DISCS = Object.keys(CDS);
const discItems = () => Object.fromEntries(DISCS.map((id) => [id, { id, k: 'book', n: CDS[id][0], t: CDS[id][0], by: CDS[id][1], kind: 'CD', w: 20, h: 124, c: '#22242a', e: '', st: 'own' }]));
ROOMS.choir = { ...ROOMS.hall, n: 'Choir', art: 'organ', glassN: 'The organ', noises: ['bell', 'hum', 'whisper'] };

// ---- the wheel. c.wl = {at: which place faces you now (a half means: between two, so one left and one right), to: where it is going}
const OPEN = 66; // how far the two in front are opened, in degrees. The rest share what is left of the circle.
const wheelAngle = (u, N) => (Math.abs(u) <= 0.5 || N < 3 ? u * 2 * OPEN : Math.sign(u) * (OPEN + (Math.abs(u) - 0.5) * (180 - OPEN) / (N / 2 - 0.5)));
const fromFront = (i, at, N) => { const u = (((i - at + N / 2) % N) + N) % N - N / 2; return u; };
const wheelNow = (c) => c.wl || (c.wl = { at: Math.max(0, c.state.disc.indexOf('h18')) + 0.5, to: Math.max(0, c.state.disc.indexOf('h18')) + 0.5 });
// The two in front: [left, right]
const frontTwo = (c, at = wheelNow(c).to) => { const l = c.state.disc, N = l.length, j = Math.floor(at); return N ? [l[((j % N) + N) % N], l[(((j + 1) % N) + N) % N]] : []; };
const spokeCss = (u, N) => {
  const a = wheelAngle(u, N), far = Math.abs(u), near = far < 0.9;
  return { a, near, z: Math.round(200 - far * 2), dark: near ? 0 : Math.min(0.82, 0.3 + 0.55 * far / (N / 2)) };
};
const spokeMove = (a) => 'rotateY(' + (a - 90).toFixed(2) + 'deg) translateX(var(--hub))';
const wheelPaint = (c) => {
  const box = c.el('[data-wheel]'), w = wheelNow(c), N = c.state.disc.length;
  if (!box) return;
  for (const el of box.querySelectorAll('[data-spoke]')) {
    const s = spokeCss(fromFront(+el.dataset.spoke, w.at, N), N);
    el.style.transform = spokeMove(s.a); el.style.setProperty('--dark', s.dark.toFixed(2)); el.style.pointerEvents = s.near ? 'auto' : 'none';
  }
  const top = c.el('[data-above]'), cap = c.el('[data-caps]');
  if (top) top.setAttribute('transform', 'rotate(' + (w.at * 360 / Math.max(1, N)).toFixed(2) + ')');
  if (cap) cap.style.opacity = Math.abs(w.at - w.to) < 0.2 && w.to % 1 !== 0 ? 1 : 0;
};
const wheelStop = (c) => { if (!c.wl) return; if (c.wl.raf) cancelAnimationFrame(c.wl.raf); clearTimeout(c.wl.calm); c.wl.raf = 0; };
const wheelRun = (c) => {
  const w = wheelNow(c);
  if (CALM || typeof requestAnimationFrame === 'undefined') { w.at = w.to; wheelPaint(c); wheelThere(c); return; }
  if (w.raf) return;
  const go = () => {
    w.raf = 0;
    if (c.gone || c.state.room !== 'choir') return;
    w.at += (w.to - w.at) * 0.16;
    if (Math.abs(w.to - w.at) < 0.002) { w.at = w.to; wheelPaint(c); wheelThere(c); return; }
    wheelPaint(c);
    w.raf = requestAnimationFrame(go);
  };
  w.raf = requestAnimationFrame(go);
};
// It stands still: now the names below the two in front can change
const wheelThere = (c) => { const f = frontTwo(c).join(); if (wheelNow(c).to % 1 !== 0 && c.state.front !== f) c.setState({ front: f }); };
const settleWheel = (c) => { const w = wheelNow(c); w.to = Math.floor(w.to) + 0.5; wheelRun(c); };
const spin = (c, e) => {
  const w = wheelNow(c), d = Math.abs(e.deltaY) > Math.abs(e.deltaX || 0) ? e.deltaY : e.deltaX, px = d * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
  if (onDisc(c)) c.setState({ sel: '', apart: false });
  w.to += Math.max(-1.5, Math.min(1.5, px / 100));
  wheelRun(c);
  clearTimeout(w.calm); w.calm = setTimeout(() => settleWheel(c), 180);
};
const spinDrag = (c, e) => { const w = wheelNow(c), d = c.d; w.to = d.from - (e.clientX - d.px) / d.k / 130; wheelRun(c); };
const wheelStep = (c, d) => { const w = wheelNow(c); w.to = Math.floor(w.to) + 0.5 + d; wheelRun(c); if (onDisc(c)) discOpen(c, frontTwo(c)[d > 0 ? 1 : 0]); };
// Turns, the short way, until this one is in front. To the left of the pole, or to the right if that is nearer
const wheelTo = (c, id) => {
  const w = wheelNow(c), N = c.state.disc.length, i = c.state.disc.indexOf(id);
  if (i < 0) return;
  if (frontTwo(c).includes(id)) { settleWheel(c); return; }
  const u = fromFront(i, w.to, N);
  w.to = Math.round(w.to + u + (u > 0 ? -0.5 : 0.5) - 0.5) + 0.5;
  wheelRun(c);
};

// ---- one CD
const onDisc = (c) => c.state.room === 'choir' && !!c.state.sel && c.state.disc.includes(c.state.sel);
const discOpen = (c, id) => {
  wheelTo(c, id);
  c.setState({ sel: id, apart: false, say: '', undo: false });
  clearTimeout(c.ap); c.ap = setTimeout(() => { if (c.state.sel === id) c.setState({ apart: true }); }, CALM ? 0 : 420);
};
// Puts a change made here in the history. The history is about the real rooms, so it gets a picture of those.
const discSave = (c, o, say, key) => {
  const s = c.state, real = snap(realRooms(s));
  if (!key || key !== c.key) { c.past.push(real); c.next = []; }
  if (c.past.length > EDITS) c.past.shift();
  c.key = key;
  if (o.look) LOOK = o.look;
  c.setState({ ...o, say, undo: true });
};
// From the box or a shelf onto the wheel, next to the two in front
const onWheel = (c, id) => {
  const s = c.state, disc = s.disc.slice(), o = {};
  disc.splice(Math.min(disc.length, Math.max(0, ((Math.floor(wheelNow(c).to) % (disc.length || 1)) + 1))), 0, id);
  if (s.P[id]) { // only then does the room change. In the Choir a change of the room would not be saved at all.
    if (onTop(s.P, id).length) { c.setState({ say: 'Something lies on it. Move that first.', undo: false }); return; }
    o.P = { ...s.P }; delete o.P[id];
  }
  c.save({ ...o, box: s.box.filter((k) => k !== id), disc, hang: s.hang.filter((h) => !(h.on && h.on.id === id)), sel: '', pick: s.pick.filter((k) => k !== id) }, item(id).n + ' is on the wheel in the Choir.');
  if (s.room === 'choir') wheelTo(c, id);
};
const offWheel = (c, id) => c.save({ disc: c.state.disc.filter((k) => k !== id), box: c.state.box.concat([id]), sel: '', apart: false }, item(id).n + ' is in the unpacking box.');
const discShift = (c, id, d) => {
  const l = c.state.disc.slice(), N = l.length, i = l.indexOf(id), j = (i + d + N) % N;
  l.splice(i, 1); l.splice(j, 0, id);
  c.save({ disc: l }, 'Moved one place ' + (d > 0 ? 'on.' : 'back.'), 'disc' + id);
  wheelTo(c, id);
};
// Looking for something while you are here: the wheel turns to it
const wheelFind = (c, q) => {
  const hs = seek(c, q);
  clearTimeout(c.t);
  c.setState({ q, hs, ...(onDisc(c) ? { sel: '', apart: false } : {}), say: '' });
  const hit = hs.find((k) => c.state.disc.includes(k));
  if (q.trim() && hit) c.t = setTimeout(() => wheelTo(c, hit), 260);
};
// Enter: the next one that was found. false when that was the last
const wheelNext = (c) => {
  const s = c.state, N = s.disc.length, w = wheelNow(c), hits = s.disc.map((k, i) => [k, fromFront(i, Math.floor(w.to) + 1, N)]).filter(([k]) => s.hs.includes(k)), on = hits.filter(([, u]) => u > 0.01).sort((a, b) => a[1] - b[1])[0];
  if (!on) return false;
  const round = s.disc.indexOf(on[0]) < ((Math.floor(w.to) + 1) % N + N) % N;
  wheelTo(c, on[0]);
  return !round;
};

// ---- your own photos: of the case (pc) and of the disc (pd). Saved with the rest, and Undo takes them back.
const cdPhoto = (c, id, k, read = readPicture) => { // read: only the tests give another one
  const s = c.state, l = { ...(s.look[id] || {}) };
  if (l[k]) {
    delete l[k];
    const look = { ...s.look };
    if (Object.keys(l).length) look[id] = l; else delete look[id];
    c.save({ look }, k === 'pc' ? 'The first cover is back.' : 'The first disc is back.');
    return;
  }
  read(c, k === 'pc' ? 'Photo of the case' : 'Photo of the disc', 700, (p) => {
    const now = c.state;
    c.save({ look: { ...now.look, [id]: { ...(now.look[id] || {}), [k]: p } } }, k === 'pc' ? 'That is the cover now, on the wheel and on the shelf.' : 'That is the disc now.');
  });
};

// ---- the order as a list: quicker than the wheel for moving one far. Drag a row, or select it and use the arrow keys.
const listOpen = (c) => c.setState({ cdl: !c.state.cdl, cdk: '', sel: '', apart: false, tray: false, pick: [], say: '', undo: false });
const listMove = (c, id, to) => { // to: the place it gets in the order
  const l = c.state.disc.filter((k) => k !== id);
  to = Math.max(0, Math.min(l.length, to));
  l.splice(to, 0, id);
  if (l.every((k, j) => k === c.state.disc[j])) return;
  c.save({ disc: l, cdk: id }, item(id).n + ' is number ' + (to + 1) + ' now.', 'list' + id);
  wheelTo(c, id);
  const el = c.el('[data-cdrow="' + id + '"]');
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
};
const listStep = (c, d) => { const id = c.state.cdk; if (id) listMove(c, id, c.state.disc.indexOf(id) + d); };
const listEls = (c) => [...((c.el('[data-cdlist]') || { querySelectorAll: () => [] }).querySelectorAll('[data-cdrow]'))];
const listRest = (c, d) => { for (const el of listEls(c)) Object.assign(el.style, { transform: '', zIndex: '', boxShadow: '' }); };
const listDrag = (c, e) => {
  const d = c.d, box = c.el('[data-cdlist]');
  if (!box) return;
  const r = box.getBoundingClientRect(), edge = e.clientY < r.top + 50 ? -1 : e.clientY > r.bottom - 50 ? 1 : 0;
  if (edge) box.scrollTop += edge * 14; // near the top or the bottom, the list moves along
  const els = listEls(c), me = els.find((q) => q.dataset.cdrow === d.ls);
  d.to = els.filter((q) => q !== me && e.clientY > q.getBoundingClientRect().top + q.offsetHeight / 2).length;
  const rest = els.filter((q) => q !== me);
  rest.forEach((q, j) => { q.style.boxShadow = j === d.to ? 'inset 0 4px 0 #f0c987' : d.to === rest.length && j === rest.length - 1 ? 'inset 0 -4px 0 #f0c987' : ''; });
  if (me) Object.assign(me.style, { transform: 'translateY(' + ((e.clientY - d.py) / d.k + box.scrollTop - d.top) + 'px)', zIndex: 3 });
};
const listDrop = (c, d) => { listRest(c, d); if (d.to != null) listMove(c, d.ls, d.to); };
const listView = (c, v) => {
  const s = c.state, on = !!s.cdl, own = (k) => c.stat(k) === 'own', q = s.q.trim() ? new Set(s.hs) : null;
  return {
    cdList: on, cdListT: on ? 'Close the list' : 'Order as a list', cdListGo: () => listOpen(c), cdListOn: on ? 'true' : 'false',
    cdSel: on && !!s.cdk, cdUp: () => listStep(c, -1), cdDown: () => listStep(c, 1), cdShow: () => { const id = s.cdk; c.setState({ cdl: false, cdk: '' }); discOpen(c, id); },
    cdListS: 'position:absolute;z-index:16;right:0;top:' + c.head() + 'px;width:' + (v.vw >= 900 ? 380 : v.vw) + 'px;bottom:' + (s.tray ? TRAY : 0) + 'px;box-sizing:border-box;display:flex;flex-direction:column;background:#171316;border-left:1px solid #3a3036',
    cdRows: on ? s.disc.map((k, i) => {
      const t = c.thumb(k, 44), sel = s.cdk === k, lit = q && q.has(k);
      return {
        id: k, num: String(i + 1), n: item(k).n, by: item(k).by + (own(k) ? '' : ', not yours yet'), t, on: sel ? 'true' : 'false', aria: (i + 1) + '. ' + item(k).n + ', ' + item(k).by + '. Drag it, or select it and use the arrow keys',
        go: () => { if (c.skip) { c.skip = false; return; } c.setState({ cdk: sel ? '' : k, say: '', undo: false }); if (!sel) wheelTo(c, k); },
        down: (e) => { if ((e.button || 0) > 0) return; const box = c.el('[data-cdlist]'); c.hold(e, { ls: k, top: box ? box.scrollTop : 0 }); },
        style: 'display:flex;align-items:center;gap:10px;width:100%;min-height:58px;padding:6px 14px;border:0;border-bottom:1px solid #2a2327;text-align:left;font-size:16px;line-height:1.15;color:#e4dac6;cursor:grab;touch-action:none;user-select:none;position:relative;background:' + (sel ? '#3a2a2d' : lit ? '#2a2216' : 'transparent'),
      };
    }) : [],
  };
};

// ---- what the page needs
const SPOKES = 'position:absolute;display:block;padding:0;border:0;background:none;';
const discArt = (id, size) => {
  const L = LOOK[id], my = L && L.pd && MYPIC[L.pd];
  if (my) return { cdC: '', cdS: 'position:absolute;inset:0;border-radius:50%;background:url("' + my + '") center/cover no-repeat;', ring: RING(true) };
  const n = ART.disc && ART.disc[id], own = n != null, g = own ? ART.cov.cdd : null, cv = own ? null : coverOf(base(id), size, size);
  return { cdC: own ? 'cv-cdd' : cv ? cv.cvC : '', cdS: 'position:absolute;inset:0;border-radius:50%;' + (own ? cut(n, g[0], g[1], size, size) : cv ? cv.cvS.replace('position:absolute;inset:0;', '') : 'background:#3a343a;'), ring: RING(own) };
};
// The hole in the middle (a photo of the real disc has the clear ring around it already) and the light on it
const RING = (own) => 'position:absolute;inset:0;border-radius:50%;box-shadow:0 2px 6px rgb(0 0 0 / .7);background:radial-gradient(circle,#0b0a0c 0 7%,' + (own ? 'transparent 7.5%' : '#9d98a3 7.5% 8.500%,rgb(214 210 222 / .6) 9% 15%,rgb(120 116 128 / .6) 15.500% 16.500%,transparent 17%') + '),conic-gradient(from 20deg,transparent 0 8%,rgb(255 255 255 / .16) 12%,transparent 17% 55%,rgb(255 255 255 / .13) 61%,transparent 67%)';
// One face of a case on the wheel. The pole is on one side, the disc looks out on the other.
const caseFace = (id, d, back) => {
  const H = Math.round(d * 0.8), W = Math.round(d * 0.9), R = Math.round(d * 0.74), hinge = W - H, cv = coverOf(base(id), H, H), x = back ? 'right' : 'left';
  return {
    ...discArt(id, R), cvC: cv ? cv.cvC : '', cvS: cv ? cv.cvS : '', t: item(id).n,
    style: 'position:absolute;inset:0;backface-visibility:hidden;-webkit-backface-visibility:hidden;opacity:var(--see,1)' + (back ? ';transform:rotateY(180deg)' : ''),
    disc: 'position:absolute;top:' + ((H - R) / 2) + 'px;' + x + ':' + (W - R) + 'px;width:' + R + 'px;height:' + R + 'px;transform:translateX(calc(' + (back ? '-1' : '1') + ' * var(--out)));transition:transform .35s ease',
    box: 'position:absolute;top:0;' + x + ':0;width:' + W + 'px;height:' + H + 'px;background:linear-gradient(90deg,#2b282e,#16141a 60%,#2b282e);box-shadow:inset 0 0 0 1px rgb(214 208 224 / .28)',
    pic: 'position:absolute;overflow:hidden;top:3px;bottom:3px;left:' + (hinge - 3) + 'px;width:' + H + 'px',
    shine: 'position:absolute;inset:0;background:linear-gradient(115deg,transparent 30%,rgb(255 255 255 / .12) 40%,rgb(255 255 255 / .03) 52%,transparent 62%)',
    shade: 'position:absolute;inset:0 ' + (back ? '0 0 -14%' : '-14% 0 0') + ';background:#08070a;opacity:var(--dark);pointer-events:none',
  };
};
const NOWHEEL = { choir: false, spokes: [], caps: [], parts: [], discUp: false, noDiscs: false, onWheel: false, wheelBox: '', pole: '', partBox: '', above: '', aboveTicks: '', apartT: '', apartGo: () => {}, wheelBack: () => {}, capsS: '', cardS: '' };
const choirView = (c, v, V) => {
  const s = c.state, N = s.disc.length, w = wheelNow(c), q = s.q.trim() ? new Set(s.hs) : null, d = Math.round(Math.min(v.sw * 0.36, v.sh * 0.52, 430)), H = Math.round(d * 0.8), up = onDisc(c), id = s.sel, own = (k) => c.stat(k) === 'own';
  const hits = q ? s.disc.filter((k) => q.has(k)).length : 0, r = realRooms(s), count = (P) => (q ? s.hs.filter((k) => P[k]).length : 0), far = [r, r.other].map((o) => [count(o.P), ROOMS[o.room].n]).filter((o) => o[0]), box = q ? s.hs.filter((k) => s.box.includes(k)).length : 0, not = q ? s.hs.filter((k) => !own(k)).length : 0;
  const cy = Math.round(v.sh * 0.47), cx = Math.round(v.sw / 2), two = frontTwo(c), D = Math.round(Math.min(v.sw * 0.235, v.sh * 0.42, 330));
  const answer = !q ? s.disc.filter(own).length + ' CDs on the wheel.' : !s.hs.length ? 'Nothing like that in any room.' : [hits ? hits + (hits > 1 ? ' here, glowing. Enter shows the next.' : ' here, glowing.') : '', ...far.map(([n, t]) => n + ' in the ' + t + '.'), box ? box + ' in the box.' : '', not ? 'You still miss ' + not + '.' : ''].filter(Boolean).join(' ');
  const part = (n, t, o) => { const k = n - 1.5; return { t, ...o, style: 'position:absolute;left:0;top:0;width:100%;height:100%;transition:transform .8s cubic-bezier(.3,.8,.3,1);transform:' + (s.apart ? 'translateX(' + (k * D * 0.86).toFixed(0) + 'px) translateZ(' + (k * D * 0.2).toFixed(0) + 'px)' : 'translateZ(' + (k * 5).toFixed(0) + 'px)') }; };
  const no = { cvC: '', cvS: 'display:none', cdC: '', cdS: 'display:none', ring: 'display:none', frame: '' }, cv = up ? coverOf(base(id), D, D) : null, gone = up && !own(id) ? ';filter:grayscale(1) brightness(.8)' : '', whole = cv ? { cvC: cv.cvC, cvS: cv.cvS + gone } : { cvC: '', cvS: 'position:absolute;inset:0;background:#3a343a' };
  return {
    ...NOWHEEL, choir: true, answer, asking2: false, calls: [], away: false, kept1: up && !own(id), elsewhere: !!id && !up && !!homeOf(c, id), onWheel: up && own(id), canLose: up && own(id), canWheel: false, noDiscs: !N, glows: [], redo: c.next.length > 0, canUndo: true, near: !up && N > 2, loseT: 'I don’t have it, only keep its place',
    stepL: () => wheelStep(c, -1), stepR: () => wheelStep(c, 1), arrowR: V.arrowR.replace(/right:\d+px/, 'right:0px'),
    wheelBox: 'position:absolute;z-index:8;left:0;top:0;width:' + v.sw + 'px;height:' + v.sh + 'px;perspective:1500px;perspective-origin:50% 34%;pointer-events:none;transition:opacity .35s;opacity:' + (up ? 0.16 : 1),
    wheelIn: 'position:absolute;left:' + cx + 'px;top:' + (cy - Math.round(H / 2)) + 'px;width:0;height:0;transform-style:preserve-3d;--hub:' + (d * 0.09).toFixed(1) + 'px',
    pole: 'position:absolute;left:-9px;top:' + -Math.round(d * 0.34) + 'px;width:18px;height:' + Math.round(H + d * 0.62) + 'px;background:linear-gradient(90deg,#211d22,#8a7758 32%,#4d4033 55%,#17131a);border-radius:9px 9px 3px 3px',
    spokes: s.disc.map((k, i) => {
      const m = spokeCss(fromFront(i, w.at, N), N), hit = q && q.has(k), dim = q && s.hs.length && !hit;
      return {
        id: k, i, aria: item(k).n + ', ' + item(k).by + (own(k) ? '' : '. You do not have it') + '. Open the case', faces: [caseFace(k, d, false), caseFace(k, d, true)],
        go: (e) => { e.stopPropagation(); if (c.skip || c.moved) { c.skip = c.moved = false; return; } discOpen(c, k); },
        style: SPOKES + 'left:0;top:0;width:' + d + 'px;height:' + H + 'px;transform-origin:0 50%;transform-style:preserve-3d;touch-action:none;cursor:pointer;pointer-events:' + (m.near ? 'auto' : 'none') + ';transform:' + spokeMove(m.a) + ';--dark:' + m.dark.toFixed(2),
        in: 'position:absolute;inset:0;transform-style:preserve-3d' + (hit ? ';outline:4px solid #f0c987;outline-offset:3px' : '') + (dim || !own(k) ? ';--see:' + (dim ? 0.3 : 0.55) : ''), // on the faces: an opacity here would show the back through the front
      };
    }),
    capsS: 'position:absolute;z-index:9;left:0;width:' + v.sw + 'px;top:' + Math.round(cy + H * 0.5 + d * 0.14) + 'px;display:flex;justify-content:center;gap:' + Math.round(d * 0.28) + 'px;pointer-events:none;transition:opacity .2s' + (up ? ';visibility:hidden' : ''),
    caps: [...new Set(two)].map((k) => ({ n: item(k).n, by: item(k).by + (own(k) ? '' : ', not yours yet'), style: 'width:' + Math.round(d * 0.86) + 'px;text-align:center;padding:6px 10px;box-sizing:border-box;background:rgb(15 13 16 / .78)' })),
    aboveTicks: s.disc.map((k, i) => { const a = (i + 0.5) * 2 * Math.PI / N, x = Math.sin(a), y = Math.cos(a); return 'M' + (x * 7).toFixed(1) + ' ' + (y * 7).toFixed(1) + 'L' + (x * 34).toFixed(1) + ' ' + (y * 34).toFixed(1); }).join(''),
    aboveHits: q ? s.disc.map((k, i) => { if (!q.has(k)) return ''; const a = (i + 0.5) * 2 * Math.PI / N, x = Math.sin(a), y = Math.cos(a); return 'M' + (x * 7).toFixed(1) + ' ' + (y * 7).toFixed(1) + 'L' + (x * 37).toFixed(1) + ' ' + (y * 37).toFixed(1); }).join('') : '', aboveAt: 'rotate(' + (w.at * 360 / Math.max(1, N)).toFixed(2) + ')',
    aboveS: 'position:absolute;z-index:9;left:14px;bottom:12px;pointer-events:none' + (up ? ';visibility:hidden' : ''),
    discUp: up, apartT: s.apart ? 'Put together' : 'Take apart', apartGo: (e) => { e.stopPropagation(); c.setState({ apart: !s.apart }); }, wheelBack: (e) => { e.stopPropagation(); c.setState({ sel: '', apart: false, say: '' }); },
    partBox: 'position:absolute;z-index:13;left:0;top:0;width:' + v.sw + 'px;height:' + v.sh + 'px;perspective:1500px;perspective-origin:50% 40%;pointer-events:none;display:' + (up ? 'block' : 'none'),
    partIn: 'position:absolute;left:' + (cx - Math.round(D * 0.45)) + 'px;top:' + (cy - Math.round(D / 2)) + 'px;width:' + D + 'px;height:' + D + 'px;transform-style:preserve-3d;transform:rotateX(-8deg) rotateY(30deg)',
    cardS: 'position:absolute;z-index:14;left:0;width:' + v.sw + 'px;top:' + Math.round(cy + D * 0.5 + 60) + 'px;display:flex;justify-content:center;gap:10px;pointer-events:none',
    parts: !up ? [] : [
      part(0, 'Back', { ...no, ...whole, cvS: whole.cvS + ';opacity:.3', frame: 'position:absolute;inset:0 0 0 -11%;background:#1a181d;box-shadow:inset 0 0 0 2px #4b464e', hub: 'position:absolute;left:43%;top:43%;width:14%;height:14%;border-radius:50%;background:radial-gradient(circle,#0b0a0c 0 30%,#5a545d 34% 60%,#2a262d 64%)' }),
      part(1, 'Disc', { ...no, ...discArt(id, Math.round(D * 0.94)), cdS: discArt(id, Math.round(D * 0.94)).cdS.replace('inset:0', 'inset:3%') + gone, ring: discArt(id, 100).ring.replace('inset:0', 'inset:3%'), frame: 'display:none', hub: 'display:none' }),
      part(2, 'Booklet', { ...no, ...whole, frame: 'position:absolute;inset:0;background:#171316;box-shadow:0 4px 12px rgb(0 0 0 / .6)', hub: 'position:absolute;left:0;top:0;bottom:0;width:8%;background:linear-gradient(90deg,rgb(0 0 0 / .5),transparent)' }),
      part(3, 'Lid', { ...no, frame: 'position:absolute;inset:0 0 0 -11%;background:linear-gradient(115deg,rgb(200 210 226 / .07) 30%,rgb(230 236 246 / .24) 42%,rgb(200 210 226 / .06) 56%);box-shadow:inset 0 0 0 2px rgb(206 212 226 / .55)', hub: 'position:absolute;left:-11%;top:0;bottom:0;width:11%;background:repeating-linear-gradient(0deg,rgb(206 212 226 / .2) 0 4px,transparent 4px 9px)' }),
    ].map((p) => ({ ...p, tag: 'position:absolute;left:0;right:0;top:calc(100% + 10px);text-align:center;font-size:17px;font-weight:700;transition:opacity .4s;opacity:' + (s.apart ? 1 : 0) })),
    discGo: { early: () => discShift(c, id, -1), late: () => discShift(c, id, 1), box: () => offWheel(c, id) },
    pics: up ? ['pc', 'pd'].map((k) => { const mine = !!(s.look[id] && s.look[id][k]); return { t: k === 'pc' ? (mine ? 'Back to the first cover' : 'Your own photo of the case') : (mine ? 'Back to the first disc' : 'Your own photo of the disc'), go: () => cdPhoto(c, id, k) }; }) : [],
    ...listView(c, v),
  };
};
