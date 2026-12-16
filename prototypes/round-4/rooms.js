// The two real rooms: the Library for books, the Crypt for figures and Pops. A doorway joins them. (The third one is in summon.js.)
// This table holds what is built into a room and cannot be moved. Everything else works the same in both.
// state holds the room you are in, state.other the room you are not in. The unpacking box, the search and Undo are shared.
const DOOR = 260; // the doorway stands beside the wall, where nothing can be put, so nothing can ever block it
const ROOMS = {
  lib: {
    n: 'Library', door: 'r', svg: 260, art: 'bay', mid: 950, look: [950, 300],
    shelf: [{ id: 'sill', x: 830, y: 440, w: 240, c: 300, n: 'Window sill' }, { id: 'chest', x: 860, y: 702, w: 240, c: 260, n: 'Chest' }],
    solid: [{ n: 'the window sill', x: 830, y: 440, w: 240, h: 24 }, { n: 'the chest', x: 860, y: 702, w: 240, h: 136 }],
    feet: [838, 1082], // the strip of floor it stands on
    hole: { n: 'the window', x: 832, y: 86, w: 236, h: 354 },
    edges: [{ id: 'sill', y: 470, a: 842, b: 1058, n: 'the window sill' }, { id: 'win:l', x: 834, left: true, a: 214, b: 440, n: 'the window' }, { id: 'win:r', x: 1066, left: false, a: 214, b: 440, n: 'the window' }],
    webs: [{ n: 'the window', x: 834, y: 92, w: 232, h: 378 }, { n: 'the chest', x: 858, y: 702, w: 244, h: 110 }],
    flats: [{ id: 'chest', n: 'Chest', x: 866, y: 730, w: 228, h: 70 }],
    glass: 'left:LEFTpx;top:112px;width:202px;height:328px;border-radius:100px 100px 0 0', glassX: 850, glassN: 'Look out of the window',
    fx: { guest: 'Someone at the window', dust: 'Dust in the air' }, noises: ['wind', 'creak', 'owl', 'bell', 'whisper'],
    paper: 'paper', arch: 'vault', ground: '#2a1d1e;border-top:12px solid #3d2b2d', floor: 'none',
    ceil: 'border-bottom:16px solid #3d2b2d;background:repeating-linear-gradient(90deg,#1f1719 0 30px,#131013 30px 234px);box-shadow:0 5px 0 #171012,0 26px 46px rgb(0 0 0 / .55)',
  },
  crypt: {
    n: 'Crypt', door: 'l', svg: 700, art: 'tomb', mid: 1010, look: [1020, 620],
    shelf: [{ id: 'tomb', x: 826, y: 690, w: 388, c: 300, n: 'Tomb' }],
    solid: [{ n: 'the tomb', x: 820, y: 690, w: 400, h: 148 }],
    feet: [798, 1202],
    hole: { n: 'the rose window', x: 866, y: 138, w: 308, h: 308 },
    edges: [],
    webs: [{ n: 'the rose window', x: 866, y: 138, w: 308, h: 308 }, { n: 'the tomb', x: 820, y: 690, w: 400, h: 122 }],
    flats: [{ id: 'tomb', n: 'Tomb, left side', s: 'l', x: 846, y: 722, w: 104, h: 92 }, { id: 'tomb', n: 'Tomb, right side', s: 'r', x: 1090, y: 722, w: 104, h: 92 }],
    glass: 'left:LEFTpx;top:716px;width:110px;height:104px;border-radius:55px 55px 0 0', glassX: 965, glassN: 'Knock on the tomb',
    fx: { guest: 'Something in the tomb', dust: 'Fog on the floor' }, noises: ['drip', 'drip', 'scrape', 'hum', 'bell', 'whisper'],
    paper: 'stones', arch: 'ribs', ground: '#201d21;border-top:12px solid #3a343a', floor: 'flags',
    ceil: 'border-bottom:16px solid #3a343a;background:repeating-linear-gradient(90deg,#1d1a1e 0 60px,#141216 60px 180px);box-shadow:0 5px 0 #141115,0 26px 46px rgb(0 0 0 / .6)',
  },
};
const roomOf = (c) => ROOMS[c.state.room];
const shift = (l, d) => l.map((q) => ({ ...q, x: q.x + d }));
// What belongs to one room. The rest of the state is shared by both.
const OWN = ['room', 'P', 'cases', 'sh', 'hang', 'fu', 'wall'];
const around = (s) => ({ ...s.other, other: Object.fromEntries(OWN.map((k) => [k, s[k]])) });
// Works something out as if you stood in the other room
const there = (c, f) => c.as(around(c.state), f);
// From where to where you can see: the wall, and the doorway beside it
const span = (c) => { const W = c.W(); return roomOf(c).door === 'r' ? [0, W + DOOR] : [-DOOR, W]; };
const doorX = (c) => (roomOf(c).door === 'r' ? c.W() : -DOOR);

// ---- walking
// You come in through the door. Stickers on things in the unpacking box come along with the box.
const enter = (c, o) => {
  const s = c.state, n = around(s), packed = new Set(s.box.concat(s.kept.map((q) => q.v.id))), come = s.hang.filter((h) => h.on && packed.has(h.on.id));
  if (come.length) { n.hang = n.hang.concat(come); n.other.hang = s.hang.filter((h) => !come.includes(h)); }
  Haunt.clear(c, 'guest'); Haunt.clear(c, 'bats');
  c.trail = []; c.glide = null; c.key = '';
  c.setState({ ...n, sel: '', decor: false, pick: [], picking: false, lk: '', wish: null, drag: null, live: false, ask: null, say: '', undo: false, ...o });
  if (!c.state.far) c.setState({ cx: roomOf(c).door === 'r' ? c.W() + DOOR : -DOOR, cy: 620 });
};
// The gate opens, it gets dark for a moment, and you are in the other room. then: what to do when you are there.
// to: which room, when it is not simply the other one
const walk = (c, o, then, to) => {
  if (c.going || to === c.state.room) return;
  if (c.d) c.quit();
  if (c.fly) c.fly();
  const go = () => { if (to === 'hall' || to === 'choir') enterHall(c, to); else if (c.state.hall) { leaveHall(c, o, to); if (!then && c.state.q.trim()) c.travel(c.state.q, c.state.hs); } else enter(c, o); if (then) then(); }, fade = CALM || PHONE ? null : c.el('[data-fade]');
  if (!fade || !fade.animate) { go(); return; }
  c.going = true;
  Haunt.say(c, 'creak');
  document.querySelectorAll('[data-gate]').forEach((g) => g.animate([{ transform: 'none' }, { transform: 'perspective(900px) rotateY(' + (g.dataset.gate === 'l' ? -72 : 72) + 'deg)' }], { duration: 420, easing: 'ease-in', fill: 'forwards' }));
  const dark = fade.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1 }], { duration: 420, easing: 'ease-in', fill: 'forwards' });
  dark.onfinish = () => {
    c.going = false;
    if (c.gone) return;
    go();
    document.querySelectorAll('[data-gate]').forEach((g) => g.getAnimations().forEach((a) => a.cancel()));
    const light = fade.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
    dark.cancel();
    light.onfinish = () => light.cancel();
  };
};
// To one thing, in whichever room it is
const goTo = (c, id) => {
  if (c.state.disc.includes(id)) { const open = () => discOpen(c, id); if (c.state.room === 'choir') open(); else walk(c, {}, open, 'choir'); return; }
  const sel = () => c.setState({ sel: id, decor: false, pick: [], picking: false, tray: c.state.box.includes(id), say: '', ...c.aim(id) });
  if (c.state.hall) walk(c, {}, sel, homeOf(c, id)); else if (c.state.other.P[id]) walk(c, {}, sel); else sel();
};
// Enter in the search field: on to the next room that has hits
const ROUND = ['lib', 'crypt', 'choir'];
const hitsIn = (c, k) => { const s = c.state, r = realRooms(s), P = k === 'choir' ? null : (r.room === k ? r : r.other).P; return s.hs.filter((id) => (P ? P[id] : s.disc.includes(id))).length; };
const hop = (c) => {
  const s = c.state, hs = s.hs;
  if (s.room === 'hall') { summon(c); return; }
  if (!s.q.trim() || !hs.length) return;
  clearTimeout(c.t);
  if (s.room === 'choir' && wheelNext(c)) return;
  const at = ROUND.indexOf(s.room), next = [1, 2].map((d) => ROUND[(at + d) % 3]).find((k) => hitsIn(c, k));
  if (next) walk(c, {}, next === 'choir' ? null : () => c.travel(c.state.q, hs), next);
  else if (s.room === 'choir') wheelFind(c, s.q);
  else c.travel(s.q, hs);
};
// The button next to the search field, and Esc: everything looks normal again, and you stay where you are
const wipe = (c) => {
  clearTimeout(c.t);
  if (c.state.room === 'hall') call(c, ''); else c.setState({ q: '', hs: [], say: '' });
  const f = c.el('[data-find]');
  if (f) f.focus({ preventScroll: true });
};
// Into the box, and you take the box to the other room
const carry = (c, ids) => {
  const out = ids.filter((k) => !c.state.box.includes(k));
  if (out.length) c.pack(out);
  if (ids.every((k) => c.state.box.includes(k))) walk(c, { tray: true }, () => c.setState({ say: (ids.length === 1 ? 'It is' : 'They are') + ' in the unpacking box. Drag ' + (ids.length === 1 ? 'it' : 'them') + ' to a place here.' }));
};

// ---- what the page needs
const isBook = (i) => i.k === 'book' && i.kind !== 'CD';
const answerLine = (c) => {
  const s = c.state, hs = s.hs, O = ROOMS[s.other.room].n, box = s.box.length + s.kept.length, own = (f) => ALL.filter((k) => f(IT[k]) && c.stat(k) === 'own').length;
  if (!s.q.trim()) return (s.room === 'lib' ? own(isBook) + ' books' : own((i) => i.k === 'fig') + ' figures, ' + own((i) => i.k === 'pop') + ' Pops') + ', ' + box + ' in the box.';
  if (!hs.length) return 'Nothing like that in any room.';
  const has = (k) => c.stat(k) === 'own', here = hs.filter((k) => s.P[k]).length, far = hs.filter((k) => s.other.P[k]).length, inBox = hs.filter((k) => s.box.includes(k)).length, not = hs.filter((k) => !has(k)).length, discs = hs.filter((k) => s.disc.includes(k)).length;
  if (hs.length === 1) return (c.where(hs[0]) || IT[hs[0]].n + ': you do not have it yet.') + (far || discs ? ' Press Enter to go there.' : '');
  return [here ? here + ' here, glowing.' : '', far ? far + ' in the ' + O + (here ? '.' : ': press Enter.') : '', discs ? discs + ' in the Choir' + (here || far ? '.' : ': press Enter.') : '', inBox ? inBox + ' in the box.' : '', not ? 'You still miss ' + not + '.' : ''].filter(Boolean).join(' ');
};
// How far the wall, the ceiling and the floor go on past the ends. Summoning and the Choir show the whole room at once, so a wide window sees further there.
const WALLRUN = (s) => (s.hall ? 4000 : 900);
const roomView = (c, far, v) => {
  const s = c.state, R = roomOf(c), O = ROOMS[s.other.room], bay = s.fu.bay, q = s.q.trim() ? s.hs : null, W = c.W(), x = doorX(c), up = s.room === 'crypt';
  const go = () => walk(c, {}, q && q.some((k) => s.other.P[k]) ? () => c.travel(c.state.q, q) : null), things = Object.keys(s.other.P).filter((k) => IT[k] && c.stat(k) === 'own').length;
  const hits = q ? q.filter((k) => s.other.P[k]).length : 0;
  return {
    rooms: ['lib', 'crypt', 'choir', 'hall'].map((k) => {
      const on = k === s.room, hall = k === 'hall', there = s.hall && !on ? (s.hall.mine.room === k ? s.hall.mine : s.hall.other).P : s.other.P, hits = q && !hall ? (k === 'choir' ? q.filter((p) => s.disc.includes(p)) : q.filter((p) => there[p])).length : 0, num = !on && !hall && !!q;
      return { n: ROOMS[k].n, on: on ? 'page' : 'false', go: () => { if (on && hall) call(c, ''); else if (on && k === 'choir') c.setState({ sel: '', apart: false }); else if (on) c.setState({ far: true, live: false }); else if (hall || k === 'choir' || s.hall) walk(c, {}, null, k); else go(); }, num: num ? String(hits) : '', hasNum: num, aria: ROOMS[k].n + (on ? ', you are here' : num ? ', ' + hits + ' found there' : hall ? ', an empty room to call things up in' : k === 'choir' ? ', the CDs' : ', go there'),
        style: 'padding:0;border:0;background:none;font-family:Grenze,Georgia,serif;font-weight:700;line-height:1;' + (on ? 'font-size:36px;color:#e4dac6' : 'font-size:24px;color:#b0a491;text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:5px') };
    }),
    isLib: !up, isCrypt: up, bayRef: '#' + NS + R.art, bay: 'position:absolute;top:0;left:' + (R.svg + bay) + 'px', paperF: 'url(#' + NS + R.paper + ')', archF: 'url(#' + NS + R.arch + ')', floorF: R.floor === 'none' ? 'none' : 'url(#' + NS + R.floor + ')',
    glassN: R.glassN, glass: 'position:absolute;padding:0;border:0;background:none;touch-action:none;cursor:' + (far ? 'zoom-in' : 'pointer') + ';' + R.glass.replace('LEFT', R.glassX + bay),
    rose: 'position:absolute;padding:0;border:0;background:none;touch-action:none;border-radius:50%;cursor:' + (far ? 'zoom-in' : 'pointer') + ';left:' + (880 + bay) + 'px;top:152px;width:280px;height:280px', ring: () => { if (c.skip || c.moved) { c.skip = false; return; } if (!far) Haunt.say(c, 'bell'); },
    doors: [{ go: () => { if (c.skip || c.moved) { c.skip = c.moved = false; return; } go(); }, aria: 'Go ' + (up ? 'up to the Library' : 'down to the Crypt'), sign: O.n, ref: '#' + NS + (up ? 'stairup' : 'stairdown'), style: 'position:absolute;top:0;left:' + x + 'px;width:' + DOOR + 'px;height:848px;padding:0;border:0;background:none;cursor:pointer;touch-action:none;color:#d9c7a0' }],
    inRoom: true, inHall: false, burst: false, asking2: false, calls: [], answerS: 'margin:0;flex:1 1 150px;min-width:0;font-size:16px;line-height:1.2;font-weight:700',
    doorTag: 'position:absolute;pointer-events:none;display:flex;flex-direction:column;align-items:center;white-space:nowrap;color:#e4dac6;transform:translateX(-50%);left:' + ((x + DOOR / 2) * v.z + v.tx) + 'px;top:' + ((up ? 96 : 96) * v.z + v.ty - 58) + 'px',
    doorN: O.n, doorNote: q ? (hits ? hits + ' there' : 'none there') : things + ' things', doorNoteS: 'font-size:17px;font-weight:700;color:' + (hits ? '#f0c987' : '#c4b89f'),
    ceil: 'position:absolute;left:' + -WALLRUN(s) + 'px;top:-2600px;width:' + (W + 2 * WALLRUN(s)) + 'px;height:' + (2600 + CEIL) + 'px;box-sizing:border-box;pointer-events:none;' + R.ceil,
    ground: 'position:absolute;left:' + -WALLRUN(s) + 'px;top:790px;width:' + (W + 2 * WALLRUN(s)) + 'px;height:900px;box-sizing:border-box;overflow:hidden;background:' + R.ground,
    rug: up ? 'display:none' : 'position:absolute;left:260px;top:880px;width:' + (W - 520) + 'px;height:150px;box-sizing:border-box;background:#3a1719;border:7px solid #6b4a33;outline:5px solid #24100f;transform:perspective(900px) rotateX(38deg)',
    beam: 'position:absolute;pointer-events:none;left:' + (870 + bay) + 'px;top:292px;width:620px;height:560px;background:linear-gradient(158deg,rgb(150 176 206 / .17),rgb(150 176 206 / .03) 62%,transparent 78%);clip-path:polygon(2% 0,47% 0,100% 100%,36% 100%)',
    fogOn: up && s.fx.dust, fogs: [0, 1].map((k) => ({ style: 'position:absolute;pointer-events:none;z-index:5;left:-1500px;width:' + (W + 3000) + 'px;top:' + (k ? 742 : 716) + 'px;height:' + (k ? 190 : 170) + 'px;opacity:' + (k ? 0.5 : 0.36) + ';background:radial-gradient(closest-side,rgb(158 164 176 / .5),transparent) ' + (k ? '0 0/760px' : '300px 0/980px') + ' 100% repeat-x;--w:' + (k ? 760 : 980) + 'px;animation:fog ' + (k ? 46 : 71) + 's linear infinite' + (k ? ' reverse' : '') })),
  };
};
