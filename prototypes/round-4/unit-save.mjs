// Undo, redo and saving, and the third room that keeps nothing.
//   node unit-save.mjs [how many random steps]
import assert from 'assert';
import { mk, meet } from './check.mjs';

// a disk like the one in a browser
const disk = (max = Infinity) => {
  const m = {};
  const f = { getItem: (k) => (Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null), setItem: (k, v) => { const n = Object.entries(m).reduce((t, [a, b]) => t + (a === k ? 0 : b.length), 0); if (n + v.length > f.max) throw new Error('QuotaExceededError'); m[k] = String(v); }, removeItem: (k) => { delete m[k]; } };
  Object.defineProperty(f, 'max', { value: max, writable: true, enumerable: false });
  for (const k of ['getItem', 'setItem', 'removeItem']) Object.defineProperty(f, k, { enumerable: false });
  return new Proxy(f, { ownKeys: () => Reflect.ownKeys(f).concat(Object.keys(m)), getOwnPropertyDescriptor: (t, k) => (k in m ? { value: m[k], enumerable: true, configurable: true, writable: true } : Reflect.getOwnPropertyDescriptor(t, k)), get: (t, k) => (k in m ? m[k] : t[k]), set: (t, k, v) => { t[k] = v; return true; } });
};
const J = (o) => JSON.parse(JSON.stringify(o));
let seed = 5;
const R = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return (seed >> 8) % n; }, any = (l) => l[R(l.length)];
const real = (m) => { const s = m.c.state; return J(m.snap(s.hall ? { ...s, ...s.hall.mine, other: s.hall.other } : s)); };

// ---- differences: there and back
{
  const a = { x: 1, p: { a: { s: 'r', x: 2 }, b: 3 }, l: [1, 2], n: null }, b = { x: 1, p: { a: { s: 'r', x: 9, f: true }, c: {} }, l: [2], z: 'new', n: 0 }, { diff, patch } = mk(false), frozen = J(a);
  assert.deepEqual(patch(a, J(diff(a, b))), b); assert.deepEqual(patch(b, J(diff(b, a))), a); assert.deepEqual(diff(a, J(a)), []); assert.deepEqual(a, frozen, 'the old one is not touched');
}

// ---- many edits, then all the way back and all the way forward, also after closing the page
const n = +(process.argv[2] || 400);
{
  window.localStorage = disk();
  const m = mk(false), { c, ALL, IT, enter, hangNew, plinthNew, lookGo, carry, caseNew } = m, pics = [real(m)];
  const step = () => {
    const s = c.state, w = R(13), P = Object.keys(s.P), id = any(P);
    if (w < 4) c.toBoard([any(P.filter((k) => IT[k]))], any(c.boards()).id);
    else if (w === 4) c.pack([id]);
    else if (w === 5) enter(c, {});
    else if (w === 6) { c.state = { ...c.state, sel: id }; c.nudge(1); c.key = ''; }
    else if (w === 7) hangNew(c, any(['raven', 'moons', 'web', 'memento']));
    else if (w === 8) c.save({ wall: any(['Soot', 'Moss', 'Slate']) }, 'x');
    else if (w === 9) lookGo(c, any(s.cases).id, any(['wood', 'glass', 'stone']));
    else if (w === 10) carry(c, [any(P.filter((k) => IT[k]))]);
    else if (w === 11) c.save({ look: { ...s.look, jjk1: { bg: '#' + (100000 + R(899999)) } }, roman: { ...s.roman, jjk: !s.roman.jjk } }, 'x');
    else R(4) ? plinthNew(c) : caseNew(c);
  };
  const about = (p) => { const q = J(p); if (q.room !== 'lib') { const { room, other, P, cases, sh, hang, fu, wall, ...rest } = q; return { ...rest, ...other, other: { room, P, cases, sh, hang, fu, wall } }; } return q; }; // whichever room you look from
  const same = (a, b, t) => assert.deepEqual(about(a), about(b), t);
  while (c.past.length < Math.min(95, n)) { const k = c.past.length; step(); c.key = ''; if (c.past.length > k) pics.push(real(m)); }
  const end = pics.length - 1;
  for (let i = end - 1; i >= 0; i--) { c.back1(); same(real(m), pics[i], 'undo to ' + i); }
  assert.equal(c.back1(), false, 'nothing left to undo');
  for (let i = 1; i <= end; i++) { c.forth1(); same(real(m), pics[i], 'redo to ' + i); }
  assert.equal(c.forth1(), false);
  for (let i = 0; i < 30; i++) c.back1();
  assert(m.writeRoom(c));
  const size = localSize();
  // the page is opened again
  const m2 = mk(false, 'crypt'); assert.equal(m2.c.state.room, 'crypt');
  same(real(m2), pics[end - 30], 'the rooms are as you left them'); assert.equal(m2.c.past.length, end - 30); assert.equal(m2.c.next.length, 30);
  for (let i = end - 29; i <= end; i++) { m2.c.forth1(); same(real(m2), pics[i], 'redo after opening again'); }
  for (let i = end - 1; i >= 0; i--) { m2.c.back1(); same(real(m2), pics[i], 'undo after opening again'); }
  for (let i = 0; i < 9; i++) m2.c.forth1();
  m2.c.save({ wall: 'Moss' }, 'x'); assert.equal(m2.c.next.length, 0, 'a new edit ends the redo');
  for (let i = 0; i < 130; i++) { m2.c.key = ''; m2.c.save({ wall: 'W' + i }, 'x'); } assert.equal(m2.c.past.length, 100, 'never more than the last 100');
  m2.startOver(m2.c); same(real(m2), pics[0], 'start over'); m2.c.back1(); assert.equal(m2.c.state.wall, m2.c.state.room === 'crypt' ? 'W129' : m2.c.state.wall, 'and back');
  const ids = ALL.filter((k) => m2.c.stat(k) === 'own' && !m2.c.state.P[k] && !m2.c.state.other.P[k] && !m2.c.state.box.includes(k) && !m2.c.state.disc.includes(k)); assert.deepEqual(ids, []);
  console.log('undo and redo: ' + end + ' edits back and forth, before and after opening the page again; ' + (size / 1024).toFixed(0) + ' KB on the disk');
}
function localSize() { const d = window.localStorage; return Object.keys(d).reduce((t, k) => t + d.getItem(k).length, 0); }

// ---- slider steps are one edit; what you hold is not saved; nothing to do is not written
{
  window.localStorage = disk();
  const m = mk(false), c = m.c; c.state = { ...c.state, sel: 'jjk1' };
  const k = c.past.length; for (let i = 101; i < 110; i++) c.resize('jjk1', 'h', i); assert(c.past.length <= k + 1, 'one slider, one edit');
  c.d = {}; assert.equal(m.writeRoom(c), false); assert.equal(window.localStorage.getItem('shelf-room'), null); c.d = null;
  c.wrote = c.state; c.st0 = 0; m.remember(c); assert(!c.st0); c.save({ wall: 'Moss' }, 'x'); m.remember(c); assert(c.st0, 'a change is saved a moment later'); clearTimeout(c.st0);
}
// ---- own pictures come back, and go when nobody uses them
{
  window.localStorage = disk();
  let m = mk(false), c = m.c; const p = 'p' + 1797000000001, q = 'p' + 1797000000002;
  c.setState({ hp: { [p]: 'data:AAA', [q]: 'data:BBB' } }); c.save({ look: { ...c.state.look, jjk1: { bg: p } } }, 'x'); m.writeRoom(c);
  assert.equal(window.localStorage.getItem('shelf-room-pic:' + p), 'data:AAA'); assert.equal(window.localStorage.getItem('shelf-room-pic:' + q), null);
  window.localStorage.setItem('shelf-room-pic:' + q, 'old'); m = mk(false); assert.equal(m.c.state.hp[p], 'data:AAA'); assert.equal(window.localStorage.getItem('shelf-room-pic:' + q), null);
}
// ---- a disk that is broken, full, forbidden, or from another time
{
  const fresh = (() => { window.localStorage = disk(); return real(mk(false)); })();
  for (const t of ['', '{', 'null', '[]', '{"v":1}', '{"v":1,"now":{}}', '{"v":99,"now":{}}', '{"v":1,"now":{"P":5}}']) { window.localStorage = disk(); window.localStorage.setItem('shelf-room', t); assert.deepEqual(real(mk(false)), fresh, 'broken: ' + t); }
  Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new Error('SecurityError'); } }); { const m = mk(false); m.c.save({ wall: 'Moss' }, 'x'); assert.equal(m.writeRoom(m.c), false); assert.deepEqual(m.c.renderVals().savedT.includes('does not let'), true); }
  delete window.localStorage; window.localStorage = disk(50); { const m = mk(false); m.c.save({ wall: 'Moss' }, 'x'); assert.equal(m.writeRoom(m.c), false); assert(m.c.state.say.includes('no room')); assert.equal(m.c.state.wall, 'Moss'); }
  // things and shelves that no longer exist
  window.localStorage = disk(); const m = mk(false); m.writeRoom(m.c); const o = JSON.parse(window.localStorage.getItem('shelf-room')), gone = o.now.cases[0].id, on = Object.keys(o.now.P).filter((k) => m.IT[k] && m.c.board(k).c0 === gone && m.c.stat(k) === 'own');
  o.now.cases.shift(); o.now.P.ghostbook = { s: 'floor', x: 5 }; window.localStorage.setItem('shelf-room', JSON.stringify(o));
  const m2 = mk(false); assert(on.length > 5 && on.every((k) => m2.c.state.box.includes(k)), 'they are in the box'); assert(!m2.c.state.P.ghostbook); m2.c.renderVals();
  for (const k of m.ALL) if (m2.c.stat(k) === 'own') assert.equal((m2.c.state.P[k] ? 1 : 0) + (m2.c.state.other.P[k] ? 1 : 0) + (m2.c.state.box.includes(k) ? 1 : 0) + (m2.c.state.disc.includes(k) ? 1 : 0), 1, k);
  console.log('saving: own pictures, a full or forbidden disk, broken and old data ok');
}

// ---- a room saved before the tall cabinets were there
{
  window.localStorage = disk();
  const m = mk(false), c = m.c, less = (o) => { const r = o.room === 'crypt' ? o : o.other, P = Object.fromEntries(Object.entries(r.P).filter(([, p]) => !/^k[34]s/.test(p.s))), n = { ...r, P, cases: r.cases.filter((q) => !/^k[34]$/.test(q.id)) }; return r === o ? n : { ...o, other: n }; };
  const old = less(m.snap(c.state)), older = { ...old, wall: 'Moss' }; c.state = { ...c.state, ...old }; c.past = [older]; assert(m.writeRoom(c));
  const o = JSON.parse(window.localStorage.getItem('shelf-room')); o.v = 1; window.localStorage.setItem('shelf-room', JSON.stringify(o));
  const n = mk(false, 'crypt'); assert.deepEqual(n.c.state.cases.map((q) => q.id), ['k0', 'k1', 'k2', 'k3', 'k4']); assert.equal(n.c.past.length, 1);
  assert.deepEqual(real(n).P, J(m.c.first.other.P), 'the rest of the Crypt is as it was saved'); n.c.back1(); assert.equal(n.c.state.cases.length + n.c.state.other.cases.length, 8, 'undo does not take the cabinets away');
  n.writeRoom(n.c); n.c.state = { ...n.c.state, ...(n.c.state.room === 'crypt' ? {} : m.around(n.c.state)) }; n.c.save({ cases: n.c.state.cases.filter((q) => q.id !== 'k4') , P: Object.fromEntries(Object.entries(n.c.state.P).filter(([, p]) => !/^k4s/.test(p.s))) }, 'x'); n.writeRoom(n.c);
  assert(!mk(false, 'crypt').c.state.cases.some((q) => q.id === 'k4'), 'a cabinet you took away stays away');
  console.log('older saved rooms get the new cabinets once, and keep their edits');
}

// ---- the third room
{
  window.localStorage = disk();
  let shown = 0;
  for (const home of ['lib', 'crypt']) for (const [w, h] of [[1280, 848], [1920, 950], [1024, 700]]) {
    window.innerWidth = w; window.innerHeight = h;
    const m = mk(false, home), { c, IT, ALL, search, enterHall, leaveHall, conjure, hallEye } = m, was = real(m);
    c.save({ wall: 'Moss' }, 'x'); const now = real(m), edits = c.past.length;
    const check = (q) => {
      const hs = search(q); c.state = { ...c.state, q, hs, sel: '' }; c.state = { ...c.state, ...conjure(c, hs) };
      const s = c.state, P = s.P, T = c.things(P), e = [];
      assert.deepEqual(Object.keys(P).sort(), hs.slice().sort(), q + ': exactly what was found');
      T.forEach((r, i) => { const on = c.surf(P, P[r.k].s); if (!on || Math.abs(r.y + r.h - on.y) > 0.6) e.push(r.k + ' floats'); else if (P[r.k].x < -0.6 || P[r.k].x + r.w > on.w + 0.6) e.push(r.k + ' sticks out'); else if (r.h > on.c) e.push(r.k + ' too tall'); for (let j = i + 1; j < T.length; j++) if (meet(r, T[j])) e.push(r.k + ' covers ' + T[j].k); });
      const at = (k) => { const r = c.rect(P, k); return [r.y + r.h, r.x]; }, before = (a, b) => { const [y, x] = at(a), [v, u] = at(b); return y < v - 1 || (Math.abs(y - v) < 1 && x < u); };
      const by = {}; for (const k of hs) if (IT[k].s) (by[IT[k].s] ||= []).push(k);
      for (const l of Object.values(by)) { l.sort((a, b) => IT[a].v - IT[b].v); for (let i = 1; i < l.length; i++) if (!before(l[i - 1], l[i])) e.push(l[i] + ' is before ' + l[i - 1]); }
      const bk = hs.filter((k) => !IT[k].vs), fg = hs.filter((k) => IT[k].vs); if (bk.length && fg.length && Math.max(...bk.map((k) => at(k)[0])) >= Math.min(...fg.map((k) => c.rect(P, k).y))) e.push('figures between the books');
      const V = c.renderVals(), v = c.view(); assert(v.z > 0 && isFinite(v.tx) && isFinite(v.ty)); assert.equal(V.things.filter((t) => t.show).length, hs.length); assert.equal(V.asking2, !hs.length);
      if (hs.length && !v.wide && !v.tall) for (const r of T) if (r.x * v.z + v.tx < -1 || (r.x + r.w) * v.z + v.tx > v.sw + 1 || r.y * v.z + v.ty < -1) e.push(r.k + ' is out of sight');
      assert.deepEqual(e, [], home + ' ' + w + ' ' + q); shown += hs.length; return V;
    };
    enterHall(c); assert.equal(c.state.room, 'hall'); assert.equal(Object.keys(c.state.P).length + c.state.cases.length, 0, 'empty'); assert.equal(c.renderVals().asking2, true);
    for (const q of ['jujutsu kaisen', 'berserk', 'chainsaw', 'death note', 'pop', 'figure', 'manga', 'gojo', 'cd', 'a', 'e', '7', 'frieren 3', 'zzzz', '', 'miura', ...Object.values(IT).filter((i, j) => j % 9 === 0).map((i) => i.n)]) check(q);
    // nothing can be changed in there
    check('jujutsu kaisen'); const P0 = c.state.P, id = Object.keys(P0)[0]; c.save({ P: {} }, 'x'); assert.equal(c.state.P, P0); c.tap({}, id); assert.equal(c.state.sel, id); const V = c.renderVals(); assert(V.elsewhere && !V.undo); assert(c.where(id).length > 8, c.where(id));
    c.back1(); c.forth1(); m.startOver(c); assert.equal(c.past.length, edits); assert.deepEqual(real(m), now);
    m.writeRoom(c); assert.deepEqual(real(mk(false, home)), now, 'what is saved are the two real rooms'); window.localStorage = disk();
    const to = m.homeOf(c, id); leaveHall(c, {}, to); assert.equal(c.state.room, to); assert(c.state.P[id] || c.state.box.includes(id)); if (c.state.room !== home) m.enter(c, {});
    assert.deepEqual(real(m), now, 'both rooms are as they were'); assert.equal(c.state.q, 'jujutsu kaisen', 'what you called stays');
    enterHall(c); assert.equal(Object.keys(c.state.P).length, 0, 'empty again'); assert.equal(c.state.q, '', 'the search is empty too'); leaveHall(c, {}, home); c.back1(); assert.deepEqual(real(m), was);
  }
  window.innerWidth = 1280; window.innerHeight = 848;
  for (const to of ['lib', 'crypt']) { // what you called stays when you go to a room, until you clear it
    const { c, search, walk, wipe } = mk(false, 'hall'); c.setState({ q: 'jujutsu', hs: search('jujutsu') }); walk(c, {}, null, to);
    assert.equal(c.state.room, to); assert.equal(c.state.q, 'jujutsu'); assert.deepEqual(c.state.hs, search('jujutsu')); assert(c.state.hs.some((k) => c.state.P[k])); assert.equal(c.renderVals().hasQ, true);
    wipe(c); assert.equal(c.state.q + c.state.hs.length, '0'); assert.equal(c.renderVals().hasQ, false); assert.equal(c.state.room, to);
  }
  const m = mk(false, 'hall'); assert.equal(m.c.state.room, 'hall'); assert.equal(Object.keys(m.c.state.P).length, 0);
  m.c.state = { ...m.c.state, q: 'radiohead', hs: m.search('radiohead') }; assert.equal(m.hallLine(m.c), 'You have 1 CD. Nothing is missing.');
  const s = m.c.state; m.c.state = { ...s, q: 'jujutsu kaisen', hs: m.search('jujutsu kaisen') }; console.log('the third room: ' + m.hallLine(m.c)); console.log('empty at every visit, only what was found (' + shown + ' things shown), books by volume, figures below, nothing floats or covers, nothing changed afterwards');
}
// ---- pictures on the buttons
{
  const m = mk(false), c = m.c; c.state = { ...c.state, decor: true, sel: '' }; const V = c.renderVals();
  assert(V.decos.length === 15 && V.decos.every((d) => d.n && /^#.*d-/.test(d.sym) && /^0 0 \d+ \d+$/.test(d.vb))); assert(V.hangBtns.length > 5 && V.hangBtns.concat(V.stickBtns).every((d) => d.n && d.box && (d.href || d.img || d.par || d.cv || d.own))); assert(V.newCase[0].A && V.caseBtns.length === c.state.cases.length);
  console.log('every button that adds something has a picture and its name');
}
process.exit(0);
