// Undo, redo and saving. Every change in the two real rooms is saved by itself, in this browser, together with the last edits.
// The real app saves in its own database. The third room (summon.js) is never saved.
// An edit in the history is a picture of everything you can change. Two pictures share all that stayed the same, so they are cheap.
// What goes to the disk is today, and for every edit only what is different from the one next to it.
const EDITS = 100; // how many edits you can take back
const SAVED = 'shelf-room', SAVEDPIC = 'shelf-room-pic:';
const TOLD = ['room', 'other', 'P', 'box', 'kept', 'st', 'cases', 'sh', 'fu', 'hang', 'look', 'roman', 'ph', 'wall', 'disc'];
const snap = (s) => Object.fromEntries(TOLD.map((k) => [k, s[k]]));
// The same two rooms, seen from the room called n
const seenFrom = (s, n) => (s.room === n ? s : { ...s, ...around(s) });

// Takes the last edit from one pile and puts what is there now on the other
const turnBack = (c, from, to, word) => {
  const s = c.state, o = from[from.length - 1];
  if (!o || (s.hall && s.room !== 'choir')) return false;
  from.pop(); to.push(snap(seenFrom(realRooms(s), o.room)));
  if (s.hall) { // in the Choir the real rooms change behind it
    const { room, other, P, cases, sh, fu, hang, wall, ...both } = seenFrom(o, s.hall.mine.room);
    c.glide = null; c.key = ''; LOOK = o.look;
    c.setState({ ...both, hall: { ...s.hall, mine: { room, P, cases, sh, hang, fu, wall }, other }, other: { ...s.other, P: { ...other.P, ...P } }, say: word + (o.disc === s.disc && o.st === s.st ? ', in the ' + ROOMS[o.room].n : '') + '.', undo: true, sel: s.sel && o.disc.includes(s.sel) ? s.sel : '' });
    return true;
  }
  c.glide = null; c.key = ''; LOOK = o.look;
  const away = o.room !== s.room;
  c.setState({ ...o, ...(away ? { far: true, live: false, drag: null } : {}), wish: null, say: word + (away ? ', in the ' + ROOMS[o.room].n : '') + '.', undo: true, pick: [], sel: c.known(o, s.sel) ? s.sel : '' });
  return true;
};
// Everything as it was the very first time. That is one edit too, so it can be taken back.
const startOver = (c) => {
  if (c.state.hall) return;
  const o = seenFrom(c.first, c.state.room);
  c.past.push(snap(c.state)); c.next = []; c.key = ''; c.glide = null; LOOK = o.look;
  if (c.past.length > EDITS) c.past.shift();
  c.setState({ ...o, sel: '', pick: [], picking: false, wish: null, q: '', hs: [], far: true, live: false, undo: true, say: 'Both rooms are as they were at the very beginning.' });
};

// ---- to and from the disk
const plainObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// What to change in a to get b: [[where], new value], or only [where] for something that is gone
const diff = (a, b, at = [], out = []) => {
  if (a === b) return out;
  if (!plainObj(a) || !plainObj(b)) { if (JSON.stringify(a) !== JSON.stringify(b)) out.push([at, b]); return out; }
  for (const k in a) if (a[k] !== undefined && b[k] === undefined) out.push([at.concat(k)]);
  for (const k in b) if (b[k] !== undefined) diff(a[k], b[k], at.concat(k), out);
  return out;
};
const patch = (a, d) => {
  const o = { ...a }, mine = new Map([['', o]]);
  for (const [at, ...v] of d) {
    let q = o, name = '';
    for (const k of at.slice(0, -1)) { name += '/' + k; if (!mine.has(name)) { q[k] = { ...q[k] }; mine.set(name, q[k]); } q = mine.get(name); }
    if (v.length) q[at[at.length - 1]] = v[0]; else delete q[at[at.length - 1]];
  }
  return o;
};
const disk = () => { try { return window.localStorage || null; } catch (e) { return null; } };
const KEPT = TOLD.concat(['dark', 'fx']); // candles and the haunting are saved, but they are no edits
const realRooms = (s) => (s.hall ? { ...s, ...s.hall.mine, other: s.hall.other } : s);
// Edits as differences, the newest first. Each one starts from the one before it, and the first one from today.
// They are all told as seen from the Library, with the room you stood in beside it: else every walk through the door would repeat both rooms.
const steps = new WeakMap(); // differences between two edits never change, so they are worked out once
const chain = (now, pile) => {
  let a = now;
  return pile.slice().reverse().map((b) => {
    let l = steps.get(b);
    if (!l || l[0] !== a) steps.set(b, l = [a, [b.room, diff(seenFrom(a, 'lib'), seenFrom(b, 'lib'))]]);
    a = b;
    return l[1];
  });
};
const unchain = (now, l) => { let a = seenFrom(now, 'lib'); return l.map(([room, d]) => seenFrom(a = patch(a, d), room)).reverse(); };
const writeRoom = (c) => {
  clearTimeout(c.st0); c.st0 = 0;
  const D = disk(), s = realRooms(c.state), now = snap(s);
  if (!D || PHONE || c.d) return false;
  const text = JSON.stringify({ v: 3, now, dark: s.dark, fx: s.fx, past: chain(now, c.past), next: chain(now, c.next) }), pics = new Set(text.match(/p\d{13}/g) || []);
  try {
    for (const p of pics) if (s.hp[p] && !c.onDisk.has(p)) { D.setItem(SAVEDPIC + p, s.hp[p]); c.onDisk.add(p); }
    D.setItem(SAVED, text);
    c.wrote = s; c.full = false;
    return true;
  } catch (e) { // no room left, or the browser does not allow it
    if (!c.full) c.setState({ say: 'This browser has no room to save that. Take a picture of your own away and it will try again.', undo: false });
    c.full = true; c.wrote = s;
    return false;
  }
};
// After every change, a moment later. Never while something is in your hand.
const remember = (c) => {
  if (PHONE || c.d || !c.wrote) return;
  const s = realRooms(c.state);
  if (KEPT.every((k) => s[k] === c.wrote[k])) return;
  clearTimeout(c.st0); c.st0 = setTimeout(() => writeRoom(c), 350);
};
// Something saved by an older version can name things that are no longer there. What stood on them goes in the box.
const mended = (o) => {
  const real = (k) => !!IT[k] || !!DEC[k.split('-')[0]], rooms = [o, o.other], box = o.box.filter(real), disc = o.disc.filter((k) => IT[k] && !o.P[k] && !o.other.P[k] && !box.includes(k) && o.st[k] !== 'gone');
  for (const r of rooms) {
    const on = new Set(boardsOf(r.cases, r.sh, r.fu, r.room).map((b) => b.id));
    r.P = { ...r.P };
    for (let again = true; again;) { again = false; for (const k in r.P) if (!real(k) || !(on.has(r.P[k].s) || r.P[r.P[k].s])) { delete r.P[k]; again = true; if (IT[k] && (o.st[k] || IT[k].st) === 'own') box.push(k); } }
    r.hang = r.hang.filter((h) => HANG[h.k]);
  }
  for (const k of ALL) if ((o.st[k] || IT[k].st) === 'own' && !o.P[k] && !o.other.P[k] && !box.includes(k) && !disc.includes(k)) (CDS[k] ? disc : box).push(k);
  return { ...o, box: [...new Set(box)], disc: [...new Set(disc)] };
};
// What was saved, or null when there is nothing (or nothing that makes sense)
const readRoom = () => {
  const D = disk();
  try {
    const o = D && JSON.parse(D.getItem(SAVED));
    if (!o || ![1, 2, 3].includes(o.v)) return null;
    if (o.v < 3) o.now.disc = DISCS.slice(); // saved before there was a room for CDs
    const was = JSON.stringify(o.now), fit = mended(o.now), same = JSON.stringify(fit) === was, hp = {}, onDisk = new Set();
    for (const p of new Set(JSON.stringify(o).match(/p\d{13}/g) || [])) { const q = D.getItem(SAVEDPIC + p); if (q) { hp[p] = q; onDisk.add(p); } }
    for (const k of Object.keys(D)) if (k.startsWith(SAVEDPIC) && !onDisk.has(k.slice(SAVEDPIC.length))) D.removeItem(k); // nobody uses it any more
    let past = same ? unchain(fit, o.past) : [], next = same ? unchain(fit, o.next) : [], now = fit;
    if (o.v === 1) { const all = roomier([fit, ...past, ...next]); now = all[0]; past = all.slice(1, 1 + past.length); next = all.slice(1 + past.length); }
    return { now, dark: o.dark || {}, fx: { ...FX, ...o.fx }, hp, onDisk, past, next };
  } catch (e) { return null; }
};
// Puts the saved rooms in place, seen from the room you are in
const takeIn = (c, r) => {
  const s = c.state, at = s.hall ? s.hall.mine.room : s.room, o = seenFrom(r.now, at);
  c.past = r.past; c.next = r.next; c.key = ''; c.onDisk = r.onDisk; LOOK = o.look;
  const { room, other, P, cases, sh, fu, hang, wall, ...both } = o, mine = { room, P, cases, sh, hang, fu, wall };
  c.state = { ...s, ...both, ...(s.hall ? { hall: { ...s.hall, mine, other } } : { ...mine, other }), dark: r.dark, fx: CALM ? s.fx : r.fx, hp: { ...s.hp, ...r.hp }, sel: '', pick: [], drag: null, undo: false };
  c.wrote = realRooms(c.state);
};
const saving = (c) => {
  c.bye = () => { if (c.st0) writeRoom(c); };
  c.told = (e) => { // the same room is open in another tab, and something changed there
    if (e.key !== SAVED || !e.newValue || c.d) return;
    const r = readRoom();
    if (r) { clearTimeout(c.st0); c.st0 = 0; takeIn(c, r); c.setState({}); }
  };
  window.addEventListener('pagehide', c.bye); window.addEventListener('blur', c.bye); window.addEventListener('storage', c.told);
};
const savingEnd = (c) => { if (!c.bye) return; c.bye(); window.removeEventListener('pagehide', c.bye); window.removeEventListener('blur', c.bye); window.removeEventListener('storage', c.told); };
const saveView = (c) => {
  const s = c.state, n = c.past.length, m = c.next.length, look = (on) => 'width:44px;height:46px;padding:0;border:1px solid #5f555a;background:transparent;display:flex;align-items:center;justify-content:center' + (on ? '' : ';opacity:.35');
  return {
    back: () => c.back1(), forth: () => c.forth1(), backS: look(n), forthS: look(m), redo: m > 0 && !s.hall, canUndo: !s.hall,
    backT: n ? 'Undo, Ctrl Z. ' + n + (n === 1 ? ' edit' : ' edits') + ' to take back' : 'Nothing to undo', forthT: m ? 'Redo, Ctrl Y. ' + m + (m === 1 ? ' edit' : ' edits') + ' to bring back' : 'Nothing to redo',
    startOver: () => startOver(c), savedT: !disk() ? 'This browser does not let the page save, so changes last until you close it.' : 'Every change is saved by itself, in this browser. The last ' + EDITS + ' edits can be taken back, also tomorrow.',
  };
};
