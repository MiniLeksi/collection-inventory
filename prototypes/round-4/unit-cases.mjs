// Moving bookcases, rows, Compact, the order in the unpacking box, deleting, "I don't have it", posters behind figures, and the Choir.
//   node unit-cases.mjs [how many random steps]
import assert from 'assert';
import { mk, wall } from './check.mjs';

let seed = 31;
const R = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; }, any = (l) => l[R(l.length)];
let m = mk(false), { c, IT, ALL, DISCS, geo, over, item, HANG, ROOMS, CRATE } = m;
let S0 = { ...c.state, far: false };
const reset = () => { c.state = { ...S0 }; c.past = []; c.next = []; c.key = ''; c.d = null; c.push = ''; c.renderVals(); };
const own = (k) => c.stat(k) === 'own';

// ---- what must always be true
const faults = () => {
  const s = c.state, P = s.P, o = wall(c), T = c.things(P), F = c.stands(), W = c.W();
  T.forEach((r, i) => {
    for (let j = i + 1; j < T.length; j++) if (over(r, T[j])) o.push(r.k + ' covers ' + T[j].k);
    const on = c.surf(P, P[r.k].s), B = c.board(r.k);
    if (!c.br(P, r.k) && Math.abs(r.y + r.h - on.y) > 0.6) o.push(r.k + ' floats');
    if (!c.stable(P, r.k)) o.push(r.k + ' would tip');
    if (r.x < -1 || r.x + r.w > W + 1) o.push(r.k + ' is past the end of the wall');
    if (B.c0 && (r.x < B.x - 0.6 || r.x + r.w > B.x + B.w + 0.6)) o.push(r.k + ' is out of its row');
    if (!B.c0) for (const f of F) if (over(r, f)) o.push(r.k + ' over ' + f.n);
  });
  F.forEach((a, i) => { for (const b of F.slice(i + 1)) if (over(a, b)) o.push(a.n + ' stands in ' + b.n); if (a.x < -1 || a.x + a.w > W + 1) o.push(a.n + ' is past the end of the wall'); });
  for (const k of ALL) { const n = (P[k] ? 1 : 0) + (s.other.P[k] ? 1 : 0) + (s.box.includes(k) ? 1 : 0) + (s.disc.includes(k) ? 1 : 0); if (own(k) ? n !== 1 : n > 1 || s.box.includes(k)) o.push(k + ' is there ' + n + ' times'); }
  return o;
};
const fine = (what) => assert.deepEqual(faults(), [], what);
// Where everything is, measured from the bookcase it is in
const within = () => Object.fromEntries(c.things(c.state.P).map((r) => { const b = c.board(r.k), q = b.c0 && c.kase(b.c0); return [r.k, q ? [b.id, +(r.x - q.x).toFixed(2), +(r.y).toFixed(2)].join() : 'free']; }));
fine('start');

// ---- rows: a new one anywhere, and any one out
for (const q of S0.cases) for (let j = 0; j <= geo(q).rows.length; j++) {
  reset(); const ids = geo(q).rows.map((r) => r.id), P = c.state.P; c.addRow(q.id, j);
  const now = geo(c.kase(q.id)).rows.map((r) => r.id);
  if (now.length === ids.length) { assert(c.state.say, 'it says why not'); continue; }
  assert.equal(now.filter((k) => !ids.includes(k)).length, 1); assert(!ids.includes(now[j]), 'it is where you asked: ' + j); assert.deepEqual(now.filter((k) => ids.includes(k)), ids);
  assert.equal(Object.keys(c.state.P).length, Object.keys(P).length); fine('row ' + j); c.back1(); assert.deepEqual(c.state.cases, S0.cases);
}
reset();
for (const q of S0.cases) for (let j = 0; j < geo(q).rows.length; j++) {
  reset(); const id = q.id + geo(q).rows[j].id, on = Object.keys(c.state.P).filter((k) => c.root(c.state.P, c.state.P[k].s)[0] === id), mine = on.filter((k) => IT[k] && own(k)), n = c.past.length;
  c.dropRow(q.id, j);
  if (on.length) { assert(c.state.ask && c.state.cases === S0.cases, 'it asks first'); assert(c.renderVals().askT.includes('Take out')); c.renderVals().askYes(); }
  if (c.state.cases === S0.cases) { assert(c.state.say); continue; }
  assert.equal(geo(c.kase(q.id)).rows.length, geo(q).rows.length - 1); assert(mine.every((k) => c.state.box.includes(k)), 'all of it is in the box'); assert(!c.state.box.some((k) => !IT[k]), 'and no decorations'); fine('row out'); assert.equal(c.past.length, n + 1, 'one edit'); c.back1(); assert.deepEqual(c.state.P, S0.P); assert.deepEqual(c.state.cases, S0.cases);
}
{ reset(); const v = (c.state.sel = 'c1', c.renderVals()).wd.rowsL, n = geo(c.kase('c1')).rows.length; assert.equal(v.length, 2 * n + 1); assert(v[0].add && v[2 * n].add && /bottom/.test(v[2 * n].t)); }
console.log('rows: a new one at the top, between any two and at the bottom; any one out, with what is on it, in one edit');

// ---- moving a bookcase
for (const q of S0.cases) for (const d of [-1, 1]) {
  reset(); const was = within(); let went = 0;
  for (let k = 0; k < 60; k++) if (m.caseStep(c, q.id, d * 14)) { went++; fine('step ' + q.id + k); }
  const now = within(); for (const k in was) if (was[k].startsWith(q.id)) assert.equal(now[k], was[k], 'what is in it comes along');
  assert(went > 0 || (d < 0 && q.x < 1), q.id + ' can go ' + d + ': ' + c.state.say);
}
{ // never by itself past something: the first press stops, the second goes
  reset(); for (let k = 0; k < 400 && !/Press again/.test(c.state.say); k++) m.caseStep(c, 'c1', 14); assert(/It touches .*Press again/.test(c.state.say), c.state.say);
  const x = c.kase('c1').x; m.caseStep(c, 'c1', 14); assert(c.kase('c1').x > x + 20, 'and past it goes'); fine('past');
}
{ reset(); const [a, b] = S0.cases.slice().sort((p, q) => p.x - q.x), was = within(), o = m.caseSwap(c, a.id, b.id); assert(o, 'two trade places: ' + c.why); c.save(o, 'x'); assert(c.kase(b.id).x < c.kase(a.id).x); fine('traded'); const now = within(); for (const k in was) assert.equal(now[k], was[k]); }

// ---- a bookcase away leaves its gap; Compact closes it, and nothing changes its order
{
  reset(); const q = S0.cases.slice().sort((p, r) => p.x - r.x)[1], X = Object.fromEntries(c.state.cases.map((k) => [k.id, k.x])), W0 = c.W();
  m.caseDown(c, q.id); assert(c.state.ask); c.renderVals().askYes(); assert(!c.kase(q.id), c.state.say); for (const k of c.state.cases) assert.equal(k.x, X[k.id], 'nobody moves by itself'); fine('gap'); assert(/Compact/.test(c.state.say));
  const order = (s) => c.stands().concat(m.ROOMS ? [] : []).slice().sort((a, b) => a.x - b.x).map((o) => o.id || o.n).join(), was = order(), n = c.past.length;
  m.compact(c); assert.equal(order(), was, 'the same order'); assert(c.W() < W0, 'the wall got shorter'); fine('compact'); assert.equal(c.past.length, n + 1); const P = c.state.P; m.compact(c); assert.equal(c.state.P, P, 'twice changes nothing'); assert(/no gap/.test(c.state.say)); c.back1(); fine('undo');
}
for (const home of ['lib', 'crypt']) { const t = mk(false, home); m = t; c = t.c; S0 = { ...c.state, far: false }; reset(); m.compact(c); fine('compact ' + home); }
m = mk(false); c = m.c; S0 = { ...c.state, far: false }; reset();
{ const r = c.kids(S0.P, 'c1s2').filter((k) => !c.arcs(S0.P).includes(k)); c.pack([r[2]]); const l = c.row(c.state.P, c.plank('c1s2')).map((q) => q.k); m.rowTight(c, 'c1', 1); assert.deepEqual(c.row(c.state.P, c.plank('c1s2')).map((q) => q.k), l, 'the same order on the row'); fine('row tight'); }
console.log('bookcases: along the wall, past each other, trade places; a gap stays until Compact');

// ---- the order in the box
{
  reset(); c.pack(c.kids(S0.P, 'c1s1').filter((k) => IT[k]).slice(0, 5)); const b = c.state.box.slice(), [x, y] = [b[1], b[4]];
  m.trayPut(c, [x], y); let want = b.filter((k) => k !== x); want.splice(want.indexOf(y), 0, x); assert.deepEqual(c.state.box, want); m.trayPut(c, [x], ''); assert.equal(c.state.box[b.length - 1], x); c.back1(); c.back1(); assert.deepEqual(c.state.box, b);
  m.trayPut(c, [b[0], b[2]], ''); assert.deepEqual(c.state.box.slice(-2), [b[0], b[2]], 'two at once, in their own order'); c.back1();
  c.state.tray = true; c.state.pick = [x]; const key = (k, o = {}) => m.onKey(c, { key: k, target: {}, preventDefault() {}, stopPropagation() {}, ...o });
  key('ArrowRight'); assert.equal(c.state.box.indexOf(x), 2); c.state.pick = [x]; key('ArrowLeft'); assert.equal(c.state.box.indexOf(x), 1); fine('box order');
  // deleting
  c.state.pick = [x]; key('Delete'); assert(c.state.ask && c.state.box.includes(x), 'it asks first'); c.renderVals().askYes(); assert(!c.state.box.includes(x) && c.stat(x) === 'gone'); fine('deleted'); assert(!m.seek(c, IT[x].n).includes(x), 'it is found nowhere'); assert(!c.groups().some((g) => g.ids.includes(x)));
  c.back1(); assert(c.state.box.includes(x) && own(x)); c.state.tray = true; c.state.pick = [b[0], b[2]]; const v = c.renderVals(); assert(v.traySel && /2/.test(v.trayDelT)); v.trayDel(); c.renderVals().askYes(); assert.equal(c.state.box.length, b.length - 2); fine('two deleted');
}
console.log('the box: your own order by mouse and keys, and deleting with a question');

// ---- found it by mistake
for (const id of ['jjk7', 'jjk12', 'blue']) {
  reset(); const at = !!c.state.P[id], P = c.state.P; c.got(id); assert(own(id)); fine('found'); c.state.sel = id; c.lose(id); assert(!own(id), id); fine('not found'); assert.equal(!!c.state.P[id], at || false); c.back1(); assert(own(id)); c.back1(); assert(!own(id)); assert.equal(c.state.P, P);
}
{ reset(); const id = 'jjk3'; c.state.sel = id; const v = c.renderVals(); assert(v.canLose); const r = c.rect(c.state.P, id); v.lose(); assert(!own(id)); assert.deepEqual(c.rect(c.state.P, id), r, 'its place stays'); fine('only a place'); c.state.sel = id; assert(c.renderVals().kept1, 'and Found it is there again'); assert(/opacity:.5/.test(c.renderVals().things[ALL.indexOf(id)].style)); }
console.log('“I don’t have it” keeps the place, and can be taken back');

// ---- regression, request 70: things stand in front of the wall, so they do not stop a poster
{
  const t = mk(false, 'crypt'), q = t.c; q.state.far = false;
  const on = q.things(q.state.P).filter((r) => !q.board(r.k).c0 && IT[r.k]), w = Object.entries(q.state.P); let grew = 0;
  for (const r of on) {
    const h = { id: 'hx', k: 'raven', x: r.x + r.w / 2 - 30, y: r.y - 60, z: 0.5 }, b = t.wallBlocks(q); if (t.hangHit(q, h, b)) continue;
    q.save({ hang: q.state.hang.concat([h]) }, 'x'); for (let z = 55; z <= 120; z += 5) { const before = q.state.hang.find((k) => k.id === 'hx').z; t.hangSize(q, q.state.hang.find((k) => k.id === 'hx'), z); const now = q.state.hang.find((k) => k.id === 'hx'); if (now.z > before && t.over(t.hangBox(now), r)) grew++; assert(!/Any bigger and it would touch/.test(q.state.say) || !on.some((k) => q.state.say.includes(item(k.k).n)), q.state.say); }
    assert.deepEqual(wall(q), []); q.state.hang = q.state.hang.filter((k) => k.id !== 'hx');
  }
  assert(grew > 0, 'a poster grows behind a figure'); assert.equal(w.length, Object.keys(q.state.P).length);
  const win = { id: 'hy', k: 'raven', x: ROOMS.crypt.hole.x - 130, y: 160, z: 0.8 }; if (!t.hangHit(q, win, t.wallBlocks(q))) { q.save({ hang: q.state.hang.concat([win]) }, 'x'); t.hangSize(q, win, 220); assert(/window/.test(q.state.say) || q.state.hang.find((k) => k.id === 'hy').z < 2.2, 'the window still stops it'); assert.deepEqual(wall(q), []); }
  console.log('posters: grew behind a figure', grew, 'times; windows, shelves and bookcases still stop them');
}

// ---- the Choir
{
  const D = {}; window.localStorage = { getItem: (k) => D[k] ?? null, setItem: (k, v) => { D[k] = v; }, removeItem: (k) => { delete D[k]; } };
  m = mk(false); c = m.c; S0 = { ...c.state, far: false }; reset(); assert.equal(DISCS.length, 50); assert(DISCS.every((k) => IT[k].by && c.state.disc.includes(k)));
  for (const N of [1, 2, 3, 7, 50, 73]) for (let a = -2; a < 3; a += 0.25) { let last = -999; const l = [...Array(N).keys()].map((i) => m.fromFront(i, a, N)).sort((p, q) => p - q); for (const u of l) { const g = m.wheelAngle(u, N); assert(g > last && g >= -180.01 && g <= 180.01, [N, a, u, g].join()); last = g; } }
  c.state.q = 'him'; c.state.hs = m.seek(c, 'him'); m.walk(c, {}, null, 'choir'); let v = c.renderVals(); assert(v.choir && v.canUndo && !v.inRoom && v.spokes.length === 50 && c.state.q === 'him', 'the search goes along'); assert.equal(v.spokes.filter((k) => /outline/.test(k.in)).length, DISCS.filter((k) => IT[k].by === 'HIM').length);
  for (const [q, n] of [['poisonblack', 8], ['toni storaro', 8], ['venus doom', 1], ['dali e lyubov', 1], ['lyubov', 1]]) { m.wheelFind(c, q); assert.equal(c.state.hs.filter((k) => c.state.disc.includes(k)).length, n, q); }
  m.wheelTo(c, 't05'); assert(m.frontTwo(c).includes('t05')); m.wheelTo(c, 'h01'); assert(m.frontTwo(c).includes('h01')); const two = m.frontTwo(c); m.wheelStep(c, 1); assert.equal(m.frontTwo(c)[0], two[1]); m.wheelStep(c, -1); assert.deepEqual(m.frontTwo(c), two);
  m.discOpen(c, 'h24'); v = c.renderVals(); assert(v.discUp && v.parts.length === 4 && v.onWheel && v.canLose); const l0 = c.state.disc; m.discShift(c, 'h24', 1); assert.equal(c.state.disc.indexOf('h24'), l0.indexOf('h24') + 1); c.back1(); assert.deepEqual(c.state.disc, l0); c.forth1(); assert.notDeepEqual(c.state.disc, l0); c.back1();
  c.lose('h24'); assert(!own('h24') && c.state.disc.includes('h24')); assert(c.renderVals().kept1); c.got('h24'); assert(own('h24')); c.back1(); c.back1(); assert(own('h24'));
  c.state.sel = 'h24'; m.offWheel(c, 'h24'); assert(c.state.box.includes('h24') && !c.state.disc.includes('h24')); m.writeRoom(c); let t = mk(false); assert(t.c.state.box.includes('h24') && !t.c.state.disc.includes('h24'), 'it is saved'); t.c.back1(); assert(t.c.state.disc.includes('h24'), 'and can be undone tomorrow');
  m.walk(c, {}, null, 'hall'); assert(c.state.room === 'hall' && c.state.hall.mine.room === 'lib' && !c.state.q); m.call(c, 'him'); m.summon(c); assert(Object.keys(c.state.P).includes('h05')); m.walk(c, {}, null, 'choir'); m.walk(c, {}, null, 'lib'); assert.equal(c.state.room, 'lib'); assert.deepEqual(c.state.P, S0.P, 'the real rooms are untouched'); c.back1(); fine('back in the Library');
  const b = Object.keys(c.state.P).find((k) => IT[k] && IT[k].kind === 'CD'); m.onWheel(c, b); if (!c.state.disc.includes(b)) console.log('  ', c.state.say); fine('onto the wheel'); c.got('blue'); assert(c.state.disc.includes('blue')); fine('a new CD goes on the wheel');
  c.state.q = 'venus doom'; c.state.hs = m.seek(c, 'venus doom'); m.hop(c); assert.equal(c.state.room, 'choir'); assert(m.frontTwo(c).includes('h32'), 'Enter goes to it');
  // saved by the version before: no wheel yet
  const o = JSON.parse(D['shelf-room']); o.v = 2; delete o.now.disc; o.now.box = o.now.box.filter((k) => !DISCS.includes(k)); D['shelf-room'] = JSON.stringify({ ...o, past: [], next: [] }); t = mk(false); assert.deepEqual(new Set(t.c.state.disc.filter((k) => DISCS.includes(k))), new Set(DISCS));
  console.log('the Choir: found by artist and album, turned, taken apart, reordered, saved, undone, and reached by Enter');
}

// ---- the box seen from the Choir, the order as a list, and your own photos of a CD (requests 71 to 76)
{
  const D = {}; window.localStorage = { getItem: (k) => D[k] ?? null, setItem: (k, v) => { D[k] = v; }, removeItem: (k) => { delete D[k]; } };
  m = mk(false); c = m.c; S0 = { ...c.state, far: false }; reset(); m.walk(c, {}, null, 'choir');
  let v = c.renderVals(); assert(v.choir && v.boxN === c.state.box.length + c.state.kept.length && !v.cdList, 'the box button is in the Choir');
  // a CD in the box shows its cover, square, as big as the box allows
  c.state.sel = 'h24'; m.offWheel(c, 'h24'); c.setState({ tray: true }); v = c.renderVals();
  const cd = v.boxItems.find((q) => q.id === 'h24'); assert(cd && cd.out && /width:124px;height:124px/.test(cd.style), 'a CD in the box is a square cover, not a thin spine: ' + (cd && cd.style.slice(0, 260)));
  // clicking it shows what it is, and it can move along the box or onto the wheel
  c.toggle('h24'); v = c.renderVals(); assert(v.prev && v.prevN === item('h24').n && v.prevWheel && /Number \d+ of \d+/.test(v.prevNum) && v.prevT.pc, 'the preview');
  const j0 = c.state.box.indexOf('h24'); v.prevEarlier(); assert.equal(c.state.box.indexOf('h24'), j0 - 1, 'one place earlier'); v = c.renderVals(); v.prevLater(); assert.equal(c.state.box.indexOf('h24'), j0);
  c.toggle('h24'); const bk = c.state.box.find((k) => IT[k] && IT[k].kind !== 'CD'); if (bk) { c.toggle(bk); v = c.renderVals(); assert(v.prev && !v.prevWheel, 'a book has no wheel'); c.toggle(bk); }
  // dragged along the box, or let go above it
  m.trayDrop(c, { tr: 'h24', slot: c.state.box[0] }); assert.equal(c.state.box[0], 'h24', 'dragged to the front of the box');
  m.trayDrop(c, { tr: 'h24', slot: null }); assert(c.state.disc.includes('h24') && !c.state.box.includes('h24'), 'let go above the box: on the wheel'); assert(m.frontTwo(c).includes('h24'), 'the wheel turns to it');
  c.back1(); assert(c.state.box.includes('h24')); c.toggle('h24'); v = c.renderVals(); v.prevWheelGo(); assert(c.state.disc.includes('h24') && !c.state.pick.includes('h24'), 'from the preview onto the wheel');
  // the CD panel has one button to the box, and none to the Library
  m.discOpen(c, 'h24'); v = c.renderVals(); assert(v.discGo.box && !v.discGo.lib && v.pics.length === 2, 'no second button that does the same');
  // the order as a list
  m.listOpen(c); v = c.renderVals(); assert(v.cdList && v.cdRows.length === c.state.disc.length && !c.state.sel, 'the list');
  const l0 = c.state.disc.slice(), last = l0[l0.length - 1]; m.listMove(c, last, 0); assert.equal(c.state.disc[0], last, 'from the end to the front in one move'); assert.deepEqual(c.state.disc.slice(1), l0.slice(0, -1), 'nothing else changed its order');
  assert(m.frontTwo(c).includes(last), 'the wheel follows'); c.back1(); assert.deepEqual(c.state.disc, l0, 'one undo');
  v = c.renderVals(); v.cdRows[3].go(); assert.equal(c.state.cdk, l0[3]); m.listStep(c, 1); m.listStep(c, 1); assert.equal(c.state.disc.indexOf(l0[3]), 5); c.back1(); assert.deepEqual(c.state.disc, l0, 'arrow steps are one undo');
  m.listStep(c, -99); assert.equal(c.state.disc[0], l0[3]); c.back1(); m.listOpen(c); assert(!c.state.cdl);
  // your own photo of the case and of the disc
  const fake = (pic) => (cc, label, max, then) => { const p = 'p' + (1700000000000 + Object.keys(cc.state.hp).length); cc.setState({ hp: { ...cc.state.hp, [p]: pic } }); then(p, 1, null); };
  m.discOpen(c, 'h24');
  m.cdPhoto(c, 'h24', 'pc', fake('data:image/webp;base64,CASE')); m.cdPhoto(c, 'h24', 'pd', fake('data:image/webp;base64,DISC')); c.renderVals();
  assert(/CASE/.test(m.coverOf(item('h24'), 100, 100).cvS) && /DISC/.test(m.discArt('h24', 100).cdS), 'both photos are used');
  v = c.renderVals(); assert(/CASE/.test(v.spokes.map((q) => JSON.stringify(q)).join()), 'on the wheel'); assert(/Back to/.test(v.pics[0].t) && /Back to/.test(v.pics[1].t));
  m.writeRoom(c); let t = mk(false); t.c.renderVals(); assert(/CASE/.test(t.m ? '' : t.coverOf(t.item('h24'), 100, 100).cvS), 'saved with the room: ' + JSON.stringify(t.c.state.look.h24));
  c.back1(); c.renderVals(); assert(!/DISC/.test(m.discArt('h24', 100).cdS) && /CASE/.test(m.coverOf(item('h24'), 100, 100).cvS), 'undo takes the last one back');
  v.pics[0].go(); c.renderVals(); assert(!c.state.look.h24 && !/CASE/.test(m.coverOf(item('h24'), 100, 100).cvS), 'back to the first cover');
  console.log('the box in the Choir: CDs as covers, a preview, earlier and later, onto the wheel; the order as a list with one undo; own photos of case and disc, saved and undone');
}

// ---- at random
m = mk(false); c = m.c; S0 = { ...c.state, far: false }; reset(); delete window.localStorage;
const done = {}, N = +(process.argv[2] || 600);
for (let t = 0; t < N; t++) {
  if (t % 60 === 0) { if (t % 120 === 0) reset(); else m.enter(c, {}); }
  const s = c.state, q = any(s.cases), w = R(11); let what = '';
  c.state.ask = null; c.state.say = ''; c.key = '';
  if (w < 4) { what = 'move'; for (let k = 0, d = any([-1, 1]) * any([1, 6, 14, 90]); k < 5; k++) m.caseStep(c, q.id, d); }
  else if (w === 4) { what = 'trade'; const p = any(s.cases); const o = p !== q && m.caseSwap(c, p.id, q.id); if (o) c.save(o, 'x'); }
  else if (w === 5) { what = 'compact'; m.compact(c); }
  else if (w === 6) { what = 'add row'; c.addRow(q.id, R(geo(q).rows.length + 1)); }
  else if (w === 7) { what = 'take row'; c.dropRow(q.id, R(geo(q).rows.length), true); }
  else if (w === 8 && s.cases.length > 2) { what = 'take bookcase'; m.caseDown(c, q.id, true); }
  else if (w === 9) { what = 'tight row'; m.rowTight(c, q.id, R(geo(q).rows.length)); }
  else { what = 'other'; any([() => m.caseNew(c, 'wood'), () => m.hangNew(c, any(['raven', 'web', 'moons'])), () => m.plinthNew(c), () => c.caseW(q.id, 400 + R(600)), () => c.toBoard([any(Object.keys(s.P))], any(c.boards()).id)])(); }
  if (c.state.P !== s.P || c.state.cases !== s.cases) done[what] = (done[what] || 0) + 1; else assert(c.state.say || what === 'trade' || what === 'other', what + ' did nothing and said nothing');
  try { fine(what); c.renderVals(); } catch (e) { console.log('FAIL', t, what, q.id, c.state.say, faults().slice(0, 5)); throw e; }
  if (R(5) === 0 && c.past.length) { c.back1(); fine('undo'); }
}
console.log('at random:', JSON.stringify(done), '- nothing floats, covers, sticks out or gets lost');
