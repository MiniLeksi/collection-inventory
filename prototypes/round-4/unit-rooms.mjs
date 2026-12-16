// The two rooms, figures and Pops.
//   node unit-rooms.mjs [how many random steps]
import assert from 'assert';
import { mk, wall, meet } from './check.mjs';

const m = mk(false, 'crypt'), { c, IT, ALL, ROOMS, item, size, over, enter, carry, viewOf, bears, cutOut, lookGo, plinthNew, hangNew } = m;
let seed = 17;
const R = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; };
const any = (l) => l[R(l.length)];
const has = (id) => c.stat(id) === 'own';
const S0 = c.state;
const reset = () => { c.state = S0; c.past = []; c.key = ''; c.d = null; c.renderVals(); };
const swap = () => enter(c, {});
let onBox = 0;
// drags a thing by its middle to a spot on the wall, as the mouse does
const mouse = (id, X, Y) => {
  const r = c.rect(c.state.P, id), x = r.x + r.w / 2, y = r.y + r.h / 2;
  c.state = { ...c.state, far: false, cx: (x + X) / 2, cy: (y + Y) / 2, sel: '', drag: null };
  const w = c.view(), B = { left: 0, top: c.head(), bottom: c.head() + w.sh, width: w.sw }, st = { getBoundingClientRect: () => B, offsetWidth: w.sw }, pg = { querySelector: () => st, getBoundingClientRect: () => ({ left: 0, top: 0 }) };
  const pt = (a, b) => ({ clientX: a * w.z + w.tx, clientY: b * w.z + w.ty + c.head(), buttons: 1, button: 0, pointerType: 'mouse', stopPropagation() {}, currentTarget: { closest: () => pg } });
  c.grab(pt(x, y), id); c.drag(pt(x + 9, y - 9)); c.drag(pt(X, Y)); c.drop(); if (c.fly) c.fly(); c.skip = c.moved = false;
};

// ---- what must always be true, in the room you are in
const nums = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);
const inside = (l, x, y) => { // the shape is convex: a point is inside when it is on the same side of every edge
  let side = 0;
  for (let i = 0; i < l.length; i++) {
    const [ax, ay] = l[i], [bx, by] = l[(i + 1) % l.length], k = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / Math.hypot(bx - ax, by - ay);
    if (Math.abs(k) < 1.5) continue;
    if (side && Math.sign(k) !== side) return false;
    side = Math.sign(k);
  }
  return true;
};
const room = () => {
  const s = c.state, P = s.P, o = wall(c), T = c.things(P), F = c.stands();
  T.forEach((r, i) => {
    for (let j = i + 1; j < T.length; j++) if (over(r, T[j])) o.push(r.k + ' covers ' + T[j].k);
    const at = P[r.k].s, on = c.surf(P, at), kids = c.kids(P, r.k).filter((k) => !c.br(P, k)), B = c.board(r.k);
    if (!on) { o.push(r.k + ' stands on nothing'); return; }
    if (!c.br(P, r.k) && Math.abs(r.y + r.h - on.y) > 0.6) o.push(r.k + ' floats');
    if (!c.stable(P, r.k)) o.push(r.k + ' would tip');
    if (kids.length > 1) o.push('two on one ' + r.k);
    if (P[at] && IT[at] && IT[at].vs && !(IT[at].k === 'pop' && !(P[at].v || 0) && IT[at].vs[0].t.match(/box/i))) o.push(r.k + ' stands on a loose figure ' + at);
    if (!B.c0) for (const f of F) if (over(r, f)) o.push(r.k + ' over ' + f.n);
    if (P[at]) { const q = c.rect(P, at); if (r.x + r.w / 2 < q.x - 1 || r.x + r.w / 2 > q.x + q.w + 1) o.push(r.k + ' hangs off ' + at); }
  });
  // a coffin, measured on the shape that is drawn
  const V = c.renderVals();
  s.cases.forEach((q, j) => {
    const k = V.cases[j], y0 = /top:(-?[\d.]+)(px|;|$)/.exec(k.box)[1] * 1, x0 = +/left:(-?[\d.]+)px/.exec(k.box)[1], n = nums(k.A.d), pts = [];
    if (q.k !== 'coffin') return;
    for (let i = 0; i < n.length; i += 2) pts.push([n[i] + x0, n[i + 1] + y0]);
    for (const r of T) if (c.board(r.k).c0 === q.id) for (const [x, y] of [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]) if (!inside(pts, x, y)) { o.push(r.k + ' sticks out of the coffin'); break; }
  });
  return o;
};
const bad = () => {
  const s = c.state, o = [];
  for (const id of ALL) {
    const n = (s.P[id] ? 1 : 0) + (s.other.P[id] ? 1 : 0) + (s.box.includes(id) ? 1 : 0) + (s.disc.includes(id) ? 1 : 0);
    if (has(id) ? n !== 1 : n > 1 || s.box.includes(id)) o.push(id + ' is there ' + n + ' times');
  }
  if (s.room === s.other.room) o.push('the same room twice');
  o.push(...room().map((q) => s.room + ': ' + q));
  const there = c.as({ ...m.around(s), sel: '' }, room);
  o.push(...there.map((q) => s.other.room + ': ' + q));
  for (const h of s.hang.concat(s.other.hang)) if (h.on && h.on.id && IT[h.on.id] && !s.P[h.on.id] && !s.other.P[h.on.id] && !s.box.includes(h.on.id)) o.push('a sticker on nothing ' + h.id);
  return o;
};

// ---- how it starts
assert.deepEqual(bad(), [], 'the rooms start with a mistake');
assert.equal(c.state.room, 'crypt');
assert.equal(mk(false).c.state.room, 'lib');
assert.deepEqual(ALL.filter((k) => IT[k].vs && has(k) && !c.state.P[k]).sort(), ['p_brid', 'p_crow'], 'the rest of the figures have a place');
const ghosts = ALL.filter((k) => !has(k) && c.state.P[k]);
console.log('start: ' + ALL.filter((k) => IT[k].k === 'fig').length + ' figures, ' + ALL.filter((k) => IT[k].k === 'pop').length + ' Pops, ' + ghosts.length + ' places kept for what you do not have');

// ---- a kept place
{
  const V = () => c.renderVals(), n = V().answer, id = 'f_grif';
  assert(!has(id) && c.state.P[id]);
  const at = c.state.P[id];
  c.got(id);
  assert(has(id) && c.state.P[id] === at && !c.state.box.includes(id), 'it lights up where it stands');
  assert.notEqual(V().answer, n, 'and counts now');
  c.back1(); assert(!has(id) && c.state.P[id] === at);
  swap(); c.got(id); assert(has(id) && c.state.other.P[id] && !c.state.box.includes(id), 'from the other room too'); reset();
  c.pack([id]); assert(!c.state.P[id] && !c.state.box.includes(id), 'what you do not have never goes in the box');
  c.settleIn(id, 'A place: '); assert(c.state.P[id] && !has(id), 'a place can be kept again'); assert.deepEqual(bad(), []); reset();
  console.log('kept places: light up, stay, go back, are never counted or packed');
}

// ---- poses: another picture, the same spot, or a clear no
{
  let ok = 0, no = 0;
  for (const id of Object.keys(c.state.P).filter((k) => IT[k] && IT[k].vs)) for (let v = 0; v < IT[id].vs.length; v++) {
    reset(); c.state = { ...c.state, sel: id };
    const A = c.state.P, r = c.rect(A, id); c.pose({ v });
    if (c.state.P === A) { if ((A[id].v || 0) !== v) { no++; assert(c.state.say, 'a no needs a reason'); } continue; }
    const q = c.rect(c.state.P, id); ok++;
    assert.equal(c.state.P[id].v || 0, v); assert(Math.abs(q.x + q.w / 2 - r.x - r.w / 2) <= 12.01, id + ' jumped ' + (q.x + q.w / 2 - r.x - r.w / 2));
    assert.deepEqual(bad(), []);
  }
  reset(); console.log('poses: ' + ok + ' changed, ' + no + ' did not fit and said why');
}

// ---- searching and walking
{
  const find = (q) => { c.find(q); clearTimeout(c.t); return c.state.hs; };
  assert.deepEqual(find('2437').concat(find('pop 217')), [], 'the number on the box is not a name'); assert(find('gojo').includes('f_gojo') && find('gojo').includes('p_yogo'));
  const b = find('berserk'); assert(b.includes('ber3') && b.includes('f_guts'), 'one search finds the manga and the figure');
  m.hop(c); assert.equal(c.state.room, 'lib', 'Enter goes to the other room'); assert.equal(c.state.q, 'berserk', 'and keeps the question'); reset();
  swap(); assert.equal(c.state.room, 'lib'); assert.deepEqual(bad(), []); swap(); assert.equal(c.state.P, S0.P, 'nothing changed by walking'); reset();
  carry(c, ['f_gojo']); assert.equal(c.state.room, 'lib'); assert(c.state.box.includes('f_gojo')); const N = c.boards().find((q) => { c.toBoard(['f_gojo'], q.id); return c.state.P.f_gojo; }); assert(N, 'a figure can live in the Library'); assert.deepEqual(bad(), []);
  while (c.past.length) c.back1(); assert.equal(c.state.room, 'crypt', 'undo finds its way back through the door'); assert.deepEqual(c.state.P, S0.P); reset();
  console.log('search, the door, carrying over and undo across rooms ok');
}

// ---- furniture
{
  for (const q of S0.cases) for (const k of ['wood', 'glass', 'stone', 'coffin']) { reset(); lookGo(c, q.id, k); assert.deepEqual(bad(), [], q.id + ' ' + k); }
  reset(); plinthNew(c); const p = c.state.sh[c.state.sh.length - 1]; assert.equal(p.k, 'plinth'); assert.deepEqual(bad(), []); c.toBoard(['f_gber'], p.id); assert.equal(c.state.P.f_gber.s, p.id, 'the big one fits on a new plinth'); reset();
  console.log('looks and plinths ok');
}

// ---- own photos: the background goes, the figure stays
{
  const W = 60, H = 80, make = (f) => { const data = new Uint8ClampedArray(W * H * 4); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) data.set(f(x, y), (y * W + x) * 4); return { data, width: W, height: H }; }, body = (x, y) => x >= 20 && x < 40 && y >= 10 && y < 70;
  let p = make((x, y) => (body(x, y) ? [90, 20, 30, 255] : [225 + (y >> 4), 225, 222, 255])), r = cutOut(p);
  assert(r.cut && Math.abs(r.x - 20) < 2 && Math.abs(r.y - 10) < 2 && Math.abs(r.w - 20) < 3 && Math.abs(r.h - 60) < 3, JSON.stringify(r)); assert.equal(p.data[3], 0); assert.equal(p.data[(40 * W + 30) * 4 + 3], 255);
  r = cutOut(make((x, y) => (body(x, y) ? [200, 200, 200, 255] : [0, 0, 0, 0]))); assert(r.cut && r.x === 20 && r.w === 20, 'already cut out');
  p = make((x, y) => [(x * 37 + y * 91) % 256, (x * 73 + y * 11) % 256, (x * 5 + y * 53) % 256, 255]); r = cutOut(p); assert(!r.cut && r.w === W && p.data[3] === 255, 'a busy photo stays as it is');
  p = make((x, y) => (body(x, y) ? (x > 26 && x < 34 && y > 30 && y < 40 ? [226, 225, 222, 255] : [90, 20, 30, 255]) : [226, 225, 222, 255])); cutOut(p); assert.equal(p.data[(35 * W + 30) * 4 + 3], 255, 'a white shirt is not a hole');
  console.log('photos: plain backgrounds go, busy ones stay');
}

// ---- what each kind of thing is found by
{
  const { search, IT, ALL } = mk(false), kinds = (q) => [...new Set(search(q).map((k) => IT[k].kind))].sort().join(), has = (q, id) => search(q).includes(id);
  assert.equal(kinds('jujutsu kaisen'), 'Figure,Funko Pop,Manga'); assert.equal(kinds('jujutsu kaizen'), 'Figure,Funko Pop,Manga', 'with a typing mistake'); // manga by name, figures and Pops by the series
  for (const k of ALL) { const i = IT[k]; if (i.vs) assert(has(i.t, k) && has(i.from, k), k); else if (i.s) assert(has(i.t, k)); else assert(has(i.n, k) && has(i.by, k), k); } // a book: title and author; a CD: album and artist; a figure or a Pop: character and series
  assert.deepEqual(search('jujutsu 7'), ['jjk7']); assert.equal(search('7').filter((k) => IT[k].s).length, 0, 'a number alone is not a name');
  for (const q of ['Gege Akutami', 'Kentaro Miura', 'Max Factory', 'figma', 'Funko', 'manga', '217']) assert.deepEqual(search(q), [], q + ' is not a name');
  console.log('found by name, author, artist, character and series, and by nothing else');
}

// ---- room for 150 figures, next to everything that is there at the start
{
  reset();
  const r = mk(false, 'crypt'), k = r.c, figs = r.ALL.filter((q) => r.IT[q].k === 'fig'), more = [], air = 14;
  for (let j = 0; figs.length + more.length < 150; j++) { const q = figs[j % figs.length], id = q + '_' + j; r.IT[id] = { ...r.IT[q], id, st: 'own' }; r.ALL.push(id); more.push(id); }
  let P = k.state.P; const left = more.sort((a, b) => r.size(r.item(b), { p: 'stand' })[1] - r.size(r.item(a), { p: 'stand' })[1]); // the tall ones first
  let put = 0;
  for (const id of left) {
    const [w, h] = r.size(r.item(id), { p: 'stand' });
    const ok = k.boards().filter((b) => b.c0 && b.c >= h).some((b) => {
      const row = k.row(P, k.surf(P, b.id)).sort((x, y) => x.x - y.x);
      for (let x = 8; x + w < b.w - 8;) {
        const hit = row.find((q) => q.x < x + w + air && q.x + q.w + air > x);
        if (hit) { x = hit.x + hit.w + air + 0.5; continue; }
        const N = k.put(P, id, { p: 'stand' }, b.id, x, 0); if (N) { P = N; return true; }
        x += 20;
      }
      return false;
    });
    if (ok) put++;
  }
  assert.equal(put, more.length, 'not all 150 fit: ' + put + ' of ' + more.length);
  k.state = { ...k.state, P };
  const T = k.things(P); T.forEach((q, i) => { assert(k.stable(P, q.k)); for (let j = i + 1; j < T.length; j++) assert(!over(q, T[j]), q.k + ' covers ' + T[j].k); });
  const t0 = performance.now(); for (let i = 0; i < 20; i++) k.renderVals();
  console.log('room for 150 figures, with ' + air + ' px of air between them, and the ' + T.filter((q) => r.IT[q.k] && r.IT[q.k].k === 'pop').length + ' Pops; ' + ((performance.now() - t0) / 20).toFixed(1) + ' ms to work out the page');
}

// ---- everything at random, in both rooms
{
  const n = +(process.argv[2] || 1500), did = {}, t0 = performance.now();
  for (let t = 0; t < n; t++) {
    if (t % 300 === 0 || Object.keys(c.state.P).length < 9) reset(); // a full room again
    const s = c.state, A = s.P, w = R(14), P = Object.keys(A), id = any(P), pops = P.filter((k) => IT[k] && IT[k].vs);
    let what = '', ids = [];
    if (w < 3) { what = 'put'; const pool = R(3) ? P : s.box.filter((k) => IT[k]); ids = [...new Set([any(pool), ...(R(3) ? [] : [any(pool)])])].filter(Boolean); if (ids.length) c.toBoard(ids, any(c.boards()).id); }
    else if (w === 3) { // with the mouse, one thing on top of another: it may say no, but never do it wrongly
      what = 'stack'; const boxes = P.filter((k) => IT[k] && IT[k].k === 'pop' && !(A[k].v || 0)), a = any(R(4) && boxes.length ? boxes : P), b = any((R(5) && boxes.length > 1 ? boxes : P).filter((k) => k !== a)); ids = [a, b];
      const r = c.rect(A, a), q = c.rect(A, b); mouse(a, q.x + q.w / 2 + R(21) - 10, q.y - r.h / 2 - 3); if (c.state.P[a] && c.state.P[a].s === b && IT[b] && IT[b].vs && A[a].s !== b) onBox++;
    }
    else if (w === 4) { what = 'pose'; if (pops.length) { const k = any(pops); ids = [k]; c.state = { ...c.state, sel: k }; c.pose({ v: R(IT[k].vs.length) }); } }
    else if (w === 5) { what = 'size'; ids = [id]; c.state = { ...c.state, sel: id }; c.resize(id, item(id).k === 'book' ? 'h' : 'k', 60 + R(110)); }
    else if (w === 6) { what = 'look'; const q = any(s.cases); lookGo(c, q.id, any(['wood', 'glass', 'stone', 'coffin'])); }
    else if (w === 7) { what = 'walk'; swap(); }
    else if (w === 8) { what = 'undo'; c.back1(); }
    else if (w === 9) { what = 'pack'; c.pack([id]); }
    else if (w === 10) { what = 'carry'; carry(c, [id]); }
    else if (w === 11) { what = 'found'; const k = any(ALL.filter((q) => IT[q].vs && !has(q)).concat('f_grif')); if (!has(k)) c.got(k); }
    else if (w === 12) { what = 'keep'; const k = ALL.find((q) => !has(q) && !s.P[q] && !s.other.P[q]); if (k) { ids = [k]; c.settleIn(k, 'x '); } }
    else { what = 'step'; ids = [id]; c.state = { ...c.state, sel: id }; c.nudge(R(2) ? 1 : -1); }
    if (c.state !== s) did[what] = (did[what] || 0) + 1;
    const e = bad();
    if (e.length) { console.log('FAIL at', t, what, ids, e.slice(0, 5)); process.exit(1); }
  }
  console.log('at random: ' + JSON.stringify(did) + ' - ' + n + ' steps, ' + onBox + ' times onto a boxed Pop, ' + ((performance.now() - t0) / n).toFixed(1) + ' ms each with all checks: nothing lost, doubled, floating, covered, tipped or out of the coffin');
}
