// The fourth version: webs that hold on, stickers, the box that takes everything, and the keyboard.
//   node unit-extras.mjs [how many random steps]
import assert from 'assert';
import { mk, wall } from './check.mjs';

const { c, IT, ALL, HANG, item, stickPlace, hangNew, hangSize, hangStep, onKey, takeOut, keepHang, SIDE } = mk(false);
let seed = 9;
const R = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
const any = (l) => l[R(l.length)];
const S0 = { ...c.state, far: false };
const reset = () => { c.state = { ...S0 }; c.past = []; c.key = ''; c.d = null; };
const V = () => c.renderVals();

// The mouse, in the measures of the room
const ev = (x, y) => {
  const w = c.view(), B = { left: 0, top: c.head(), bottom: c.head() + w.sh, width: w.sw };
  const stage = { getBoundingClientRect: () => B, offsetWidth: w.sw }, page = { querySelector: () => stage, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  return { clientX: x * w.z + w.tx, clientY: y * w.z + w.ty + c.head(), buttons: 1, button: 0, pointerType: 'mouse', stopPropagation() {}, currentTarget: { closest: () => page } };
};
const look = (x, y) => { c.state.cx = x; c.state.cy = y; };
const end = () => { c.drop(); if (c.fly) c.fly(); c.skip = c.moved = false; };
const handle = (h) => { const v = V(); return v.hangs.concat(v.flats, v.things.flatMap((q) => q.stk || [])).find((q) => q.id === h.id); };
const middle = (h) => (h.on ? stickPlace(c, h) : HANG[h.k].web ? { x: h.x + 10, y: h.y + 10 } : { x: h.x + (h.w || HANG[h.k].w) * h.z / 2, y: h.y + (h.h || HANG[h.k].h) * h.z / 2 });
const dragTo = (h, x, y) => {
  c.state.sel = h.id;
  const p = middle(h);
  look(p.x, p.y);
  handle(h).down(ev(p.x, p.y));
  c.drag(ev(p.x + 9, p.y));
  look(x, y);
  c.drag(ev(x, y));
  end();
  return c.state.hang.find((q) => q.id === h.id);
};
const boxAt = () => { const k = c.crate(); return [k.x + 100, k.y + 40]; };
const press = (key, o = {}) => { let stopped = false; V().key({ key, target: { tagName: 'DIV' }, preventDefault() { stopped = true; }, stopPropagation() {}, ...o }); return stopped; };

// Stickers, measured from what is drawn: inside the thing they are on, whatever way it stands
const px = (s, p) => +new RegExp('(?:^|;)' + p + ':(-?[\\d.]+)px').exec(s)[1];
const loose = () => {
  const v = V(), out = [];
  const inside = (s, w, h, what) => {
    const a = +/rotate\((-?[\d.]+)deg\)/.exec(s)[1] * Math.PI / 180, W = px(s, 'width'), H = px(s, 'height'), bw = W * Math.abs(Math.cos(a)) + H * Math.abs(Math.sin(a)), bh = H * Math.abs(Math.cos(a)) + W * Math.abs(Math.sin(a));
    const x = px(s, 'left') + W / 2, y = px(s, 'top') + H / 2;
    if (x - bw / 2 < w[0] - 0.1 || x + bw / 2 > w[1] + 0.1 || y - bh / 2 < h[0] - 0.1 || y + bh / 2 > h[1] + 0.1) out.push(what + ' hangs over the edge');
  };
  for (const t of v.things) for (const s of t.stk || []) inside(s.style, [0, px(t.inner, 'width')], [0, px(t.inner, 'height')], s.id + ' on a thing');
  for (const f of v.flats) {
    const on = c.state.hang.find((h) => h.id === f.id).on, p = c.state.hang.find((h) => h.id === on.id), b = c.state.sh.find((q) => q.id === on.id), k = c.state.cases.find((q) => q.id === on.id);
    if (p) inside(f.style, [p.x, p.x + (p.w || HANG[p.k].w) * p.z], [p.y, p.y + (p.h || HANG[p.k].h) * p.z], f.id + ' on a poster');
    else if (b) inside(f.style, [b.x - 8, b.x + b.w + 8], [b.y, b.y + (b.t || 22)], f.id + ' on a shelf');
    else if (k) inside(f.style, [k.x + 24, k.x + (k.w || 700) + 96], [-480, 812], f.id + ' on a bookcase');
    else inside(f.style, [864 + c.state.fu.bay, 1096 + c.state.fu.bay], [728, 802], f.id + ' on the chest');
  }
  return out;
};
// Nothing is ever lost or doubled
const count = () => {
  const s = c.state, hang = s.hang.concat(s.kept.filter((q) => q.t === 'hang').map((q) => q.v)).map((h) => h.id), things = Object.keys(s.P).concat(s.box), sh = s.sh.concat(s.kept.filter((q) => q.t === 'shelf').map((q) => q.v)).map((b) => b.id);
  for (const l of [hang, things, sh]) assert.equal(new Set(l).size, l.length, 'twice');
  return [hang.length, things.filter((k) => IT[k]).length, sh.length, things.length];
};
const fine = (what) => { assert.deepEqual(wall(c), [], what); assert.deepEqual(loose(), [], what); };
reset(); fine('start');

// 1. Webs
const web = () => c.state.hang.find((h) => h.id === 'h7');
assert.equal(dragTo(web(), 2310, 470).y, web().y);
reset();
{ const before = web(), n = dragTo(web(), 2250, 120); assert.deepEqual(n, before, 'a web may not float on bare wall'); assert(/nothing to hold on to/.test(c.state.say)); }
reset();
{ const x = c.state.cases[1].x + 820 - 24, n = dragTo(web(), x + 60, 250); assert.equal(n.f, false); assert.equal(n.x, x, 'it turns around and takes hold of the bookcase'); fine('web on a bookcase'); c.caseW('c1', 800); assert.equal(c.state.hang.find((h) => h.id === 'h7').x, x + 100, 'it goes along when the bookcase gets wider'); fine('wider'); }
reset();
{ c.save({ P: c.state.P, sh: c.state.sh.map((b) => (b.id === 'w1' ? { ...b, y: b.y - 30 } : b)) }); assert.equal(web().y, 552, 'it goes along with its shelf'); }
reset();
{ const s = c.state.sh.find((b) => b.id === 'w1'); for (const k of c.kids(c.state.P, 'w1').slice()) if (c.state.P[k]) c.pack([k]); for (const k of c.kids(c.state.P, 'w1').slice()) c.pack([k]); c.state.sel = 'w1'; V().gone(); assert(!c.state.sh.includes(s)); fine('shelf gone'); const w = web(); assert(!w || w.at.e !== 'w1'); assert(!c.state.kept.length, 'a shelf is no thing for the box'); c.back1(); assert(c.state.sh.includes(s)); fine('shelf back'); }
reset(); c.state.cx = 2300; hangNew(c, 'spider'); fine('a new spider'); console.log('webs: hold on, go along, turn around, or are put away');

// 2. Stickers
reset();
{
  hangNew(c, 'sbat'); const id = c.state.sel, st = () => c.state.hang.find((h) => h.id === id); assert(!st().on); fine('on the wall');
  const book = Object.keys(c.state.P).find((k) => IT[k] && IT[k].k === 'book' && c.state.P[k].p === 'stand' && !c.state.P[k].a && !c.state.P[k].f && c.board(k).id === 'c1s2'), r = () => c.rect(c.state.P, book);
  dragTo(st(), r().x + 12, r().y + 60); assert.equal(st().on.id, book); assert.equal(st().on.s, 'spine'); fine('on a spine');
  assert(stickPlace(c, st()).w <= r().w + 0.01, 'not wider than the book'); assert(/smaller/.test(c.state.say));
  c.state.sel = book; c.pose({ a: 0, p: 'flat' }); fine('lying down'); assert(handle(st()), 'it lies down with the book');
  c.pack([book]); assert(st(), 'the book takes it along into the box'); c.state.tray = true; assert(V().boxItems.some((q) => q.stk.some((s) => s.id === id)), 'and you see it there'); c.back1();
  c.state.sel = book; c.pose({ p: 'stand' }); c.widen(); c.widen(); c.widen(); c.widen();
  if (c.pose({ p: 'face' })) { assert(!handle(st()), 'the spine is turned away now'); c.state.sel = id; assert(/you do not see now/.test(V().hg.tip)); c.state.sel = book; c.pose({ p: 'stand' }); }
  const x = stickPlace(c, st()).x - r().x; c.state.sel = book; c.nudge(1); assert(Math.abs(stickPlace(c, st()).x - r().x - x) < 0.01, 'it moves with the book');
  c.resize(book, 'w', 14); fine('thin book'); assert(stickPlace(c, st()).w <= 14.01);
  for (const [k, where] of [['chest', [1000, 765]], ['c1', [1100 + 37, 400]], ['h2', [2344, 150]], ['w1', [2200, 567]]]) { const n = dragTo(st(), ...where); assert.equal(n.on && n.on.id, k, k + ' ' + c.state.say); fine(k); }
  const poster = c.state.hang.find((h) => h.id === 'h2'); dragTo(st(), 2344, 150); const a = stickPlace(c, st()); hangStep(c, poster, 6, 0); const b = stickPlace(c, st()); assert(Math.abs(b.x - a.x - 6) < 0.01, 'a poster takes it along');
  const jar = Object.keys(SIDE).map((k) => { c.bring(k); const j = c.state.sel, q = c.rect(c.state.P, j), m = SIDE[k], n = dragTo(st(), q.x + m[0] + m[2] / 2, q.y + m[1] + m[3] / 2); assert.equal(n.on && n.on.id, j, k + ' ' + c.state.say); fine(k); c.state.sel = j; c.resize(j, 'k', 70); fine(k + ' small'); c.pose({ f: true }); fine(k + ' turned'); return k; });
  const spot = st(); dragTo(st(), 1500, 250 + 0); if (!st().on) assert.fail('in the air inside a bookcase'); void spot;
  console.log('stickers: book, chest, bookcase, poster, shelf,', jar.join(', '));
}

// 3. The box takes no decorations. Only what has a picture of your own on it is kept, and comes back as it was
reset();
for (const id of ['h1', 'h2', 'h5', 'h6', 'h8']) {
  const before = c.state.hang.find((h) => h.id === id); c.state.sel = id; c.state.far = false; dragTo(before, ...boxAt());
  assert(!c.state.hang.some((h) => h.id === id), id + ' did not go in'); assert(!c.state.kept.length && c.state.box === S0.box, 'a decoration does not go in'); reset();
  if (HANG[before.k].web) continue;
  const mine = { ...before, p: 'p1234567890123' }; c.state.hang = c.state.hang.map((h) => (h.id === id ? mine : h)); keepHang(c, mine); assert(c.state.kept.some((q) => q.v === mine));
  c.state.tray = true; assert(V().kept.length === 1 && V().boxN === S0.box.length + 1); V().kept[0].go(); assert(V().trayUp && V().traySel); V().trayUpGo(); const now = c.state.hang.find((h) => h.id === id);
  assert.deepEqual(now, mine); fine('back from the box ' + id); reset();
}
for (const id of ['candle-1', 'raven-1', 'bottle-1']) { const r = c.rect(c.state.P, id); look(r.x, r.y); c.grab(ev(r.x + 20, r.y + 20), id); c.drag(ev(r.x + 30, r.y + 12)); look(...boxAt()); c.drag(ev(...boxAt())); end(); assert(!c.state.P[id] && c.state.box.join() === S0.box.join(), id + ' is put away'); reset(); }
{ c.pack(['skull-2']); const n = Object.keys(c.state.P).length; c.bring('skull'); assert(Object.keys(c.state.P).length === n + 1 && c.state.box.join() === S0.box.join(), 'Decorate brings another one'); }
{ reset(); const v = V(); v.crate.click(); assert(c.state.tray); V().crate.click(); assert(!c.state.tray, 'a second click closes it'); V().trayGo(); V().trayEnd(); assert(!c.state.tray, 'Close closes it'); V().trayGo(); assert(press('Escape') && !c.state.tray, 'Esc closes it'); }
{ reset(); c.state.sel = 'w2'; press('Delete'); assert(c.state.sh.length === 3 && /Take the things off/.test(c.state.say), 'a full shelf stays'); }
console.log('the box: no posters, webs, decorations or shelves in it, only your own pictures, which come back as they were; it closes three ways');

// 4. The keyboard
reset();
{
  const book = Object.keys(c.state.P).find((k) => IT[k] && !c.kids(c.state.P, k).length && c.board(k).id === 'c1s2'), P = c.state.P;
  c.state.sel = book; assert(press('Delete')); assert(c.state.P === P && V().asking && V().askT.includes(IT[book].n), 'it asks first');
  press('Delete'); press('ArrowLeft'); assert(c.state.P === P); V().askNo(); assert(c.state.P === P && !V().asking);
  press('Delete'); press('Escape'); assert(c.state.P === P && !V().asking, 'Esc means no'); press('Delete'); V().askYes(); assert(c.state.box.includes(book) && !c.state.P[book]);
  assert(press('z', { ctrlKey: true })); assert(c.state.P[book], 'Ctrl Z');
  c.state.sel = 'candle-1'; press('Delete'); assert(!c.state.P['candle-1'] && !c.state.box.includes('candle-1') && !c.state.ask, 'a candle goes without a question'); c.back1(); assert(c.state.P['candle-1']);
  c.state.sel = 'h1'; press('Delete'); assert(!c.state.hang.some((h) => h.id === 'h1') && !c.state.kept.length); c.back1(); assert(c.state.hang.some((h) => h.id === 'h1'), 'undo');
  c.state.sel = book; const x = c.rect(c.state.P, book).x; for (const t of [{ tagName: 'INPUT', type: 'text' }, { tagName: 'TEXTAREA' }]) { for (const k of ['Delete', 'Backspace', 'ArrowLeft']) assert(!press(k, { target: t })); } assert(!press('ArrowLeft', { target: { tagName: 'INPUT', type: 'range' } })); assert(!c.state.ask && c.rect(c.state.P, book).x === x, 'never while you type');
  c.state.sel = 'h1'; const h = c.state.hang[0]; press('ArrowDown'); assert.equal(c.state.hang[0].y, h.y + 6); press('ArrowDown', { shiftKey: true }); assert.equal(c.state.hang[0].y, h.y + 7);
  c.state.sel = 'w3'; const y = c.state.sh[2].y; press('ArrowUp'); assert.equal(c.state.sh[2].y, y - 6); fine('shelf by key');
  c.state.sel = 'c1'; press('Delete'); assert.equal(c.state.cases.length, 3); assert(!press('a') && !press('Tab') && !press('Enter'), 'other keys are left alone');
  c.state.sel = ''; c.state.pick = [book, 'fri9'].filter((k) => c.state.P[k]); press('Delete'); assert(V().asking);
}
console.log('keyboard: asks for books, undo, arrows, Esc, quiet while typing');

// 5. Everything at random
const done = {}, N = +(process.argv[2] || 2000);
reset();
for (let t = 0; t < N; t++) {
  if (t % 150 === 0) reset();
  const was = count();
  const s = c.state, h = any(s.hang), w = R(13); const top = c.past[c.past.length - 1]; let what = ''; c.state.say = ''; c.state.ask = null; c.key = '';
  if (w === 0 && s.hang.length < 16) { what = 'new'; look(R(3400), 300); const k = any(Object.keys(HANG)); hangNew(c, k); }
  else if (w < 5 && h && middle(h) && (c.state.sel = h.id) && (look(middle(h).x, 400), handle(h))) {
    what = 'drag'; let x = middle(h).x + R(900) - 450, y = R(1200) - 400; if (HANG[h.k].stick && R(3)) { const id = any(Object.keys(s.P)), r = c.rect(s.P, id); x = r.x + R(Math.ceil(r.w)); y = r.y + R(Math.ceil(r.h)); } if (R(9) === 0) [x, y] = boxAt(); dragTo(h, x, y);
  } else if (w === 5 && h) { what = 'size'; hangSize(c, h, 15 + R(300)); } else if (w === 6 && h) { what = 'step'; hangStep(c, h, R(13) - 6, R(13) - 6); }
  else if (w === 7 && s.kept.length) { what = 'out'; c.state.cx = R(3400); takeOut(c, any(s.kept).v.id); } else if (w === 8) { what = 'key'; c.state.sel = any([h && h.id, any(Object.keys(s.P)), any(s.sh) && any(s.sh).id]) || ''; press(any(['Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'])); if (c.state.ask) V().askYes(); }
  else if (w === 9) { what = 'things'; const pool = R(3) ? Object.keys(s.P) : s.box, id = any(pool); c.state.sel = id; if (s.box.includes(id)) c.toBoard([id], any(c.boards()).id); else any([() => c.pose({ f: !s.P[id].f }), () => c.pose({ p: 'face' }), () => c.pose({ p: 'flat', a: 0 }), () => c.resize(id, IT[id] && IT[id].k === 'book' ? 'w' : 'k', 14 + R(150)), () => c.toBoard([id], any(c.boards()).id)])(); }
  else if (w === 10) { what = 'bookcase'; const q = any(s.cases); any([() => c.caseW(q.id, 500 + R(600)), () => c.caseH(q.id, 500 + R(800))])(); }
  else if (w === 11 && s.sh.length) { what = 'shelf'; const b = any(s.sh), x = b.x + 30, y = b.y + 8; look(x, y); c.state.sel = ''; const q = V().planks[s.sh.indexOf(b)]; q.down(ev(x, y)); c.drag(ev(x + 9, y)); if (R(5)) c.drag(ev(x + R(500) - 250, y + R(400) - 200)); else { look(...boxAt()); c.drag(ev(...boxAt())); } end(); }
  else if (w === 12 && h && HANG[h.k].stick) { what = 'tilt'; c.state.sel = h.id; V().hg.tilt({ target: { value: R(73) * 5 - 180 } }); }
  if (c.state.hang !== s.hang || c.state.kept !== s.kept || c.state.P !== s.P || c.state.sh !== s.sh) done[what] = (done[what] || 0) + 1;
  try { fine(what); const now = count(); assert.equal(now[1], was[1], 'something of the collection is lost'); if (now.some((k, i) => k < was[i])) assert(/put away/.test(c.state.say), 'a decoration is gone without a word'); } catch (e) { console.log('FAIL', t, what, JSON.stringify(h), c.state.say); throw e; }
  if (R(4) === 0 && c.past.length && c.past[c.past.length - 1] !== top && what !== 'new') { c.back1(); fine('undo'); assert.deepEqual(count(), was, 'undo lost something'); }
}
console.log('at random:', JSON.stringify(done), '- nothing lost, nothing floating, no sticker over an edge');
