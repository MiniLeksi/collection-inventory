// Action figures and Funko Pops. They have real pictures, cut out, drawn in the size of the real thing.
// A picture is a "view": {k: its name in sprites.json, w, h: its size in the room, t: what you see on it, box: it is a closed box}.
// P[id].v says which view a thing shows. A figure has one view for each pose. A Pop has two: in its box (0) and out of it (1).
// A closed box can carry things, like a book that lies flat. A loose figure cannot.
const PXMM = 0.7; // 7 px is 1 cm, the same as for the books

// id | who | maker | line | where it is from | year | what each picture shows ("-" is a picture that is not good enough)
const FIGS = `guts|Guts|Max Factory|figma 359, Repaint Edition|Berserk|2017|Standing|Sword on his shoulder|Crossbow arm|From behind
gber|Guts in the Berserker Armor|Max Factory|POP UP PARADE, size L|Berserk|2024|As it comes
grif|Griffith|Max Factory|figma 138|Berserk|2019|Standing|Sword drawn|Helmet on|From behind
hunt|The Hunter|Max Factory|figma 367|Bloodborne|2022|Standing|Saw raised|Taking aim|From behind
mari|Lady Maria|Max Factory|figma 536|Bloodborne|2023|Standing|Two blades|From behind
doll|The Doll|Good Smile Company|Nendoroid 1992|Bloodborne|2023|With a lantern|Hands together|Hair ornament
pyra|Red Pyramid Thing|Good Smile Company|POP UP PARADE|Silent Hill 2|2023|From the front|From behind
aluc|Alucard|Good Smile Company|POP UP PARADE, size L|Hellsing|2024|From the front|From behind
ande|Alexander Anderson|Good Smile Company|POP UP PARADE, size L|Hellsing|2024|From the front|From behind
cast|Alucard of Castlevania|Good Smile Company|Nendoroid 1899|Castlevania|2023|Standing|Sword up|Sword and shield
gojo|Satoru Gojo|Max Factory|figma 557|Jujutsu Kaisen|2022|Blindfold|Sunglasses|Hands together|Fighting stance|High kick
suku|Ryomen Sukuna|Good Smile Company|POP UP PARADE|Jujutsu Kaisen|2022|From the front|From behind
toji|Toji Fushiguro|Good Smile Company|Nendoroid 2280|Jujutsu Kaisen|2024|With the curse|Blade drawn
chai|Chainsaw Man|Good Smile Company|POP UP PARADE|Chainsaw Man|2023|As it comes|-
powr|Power|Good Smile Company|POP UP PARADE|Chainsaw Man|2023|From the front|From behind
maki|Makima|Good Smile Company|POP UP PARADE|Chainsaw Man|2023|From the front|From behind
kane|Ken Kaneki|Good Smile Company|POP UP PARADE|Tokyo Ghoul|2022|From the front|From behind
levi|Levi|Good Smile Company|POP UP PARADE|Attack on Titan|2022|From the front|From behind
eren|Eren, Attack Titan|Good Smile Company|POP UP PARADE|Attack on Titan|2023|From the front|Half turned|From the side
edel|Edward Elric|Good Smile Company|POP UP PARADE|Fullmetal Alchemist|2022|From the front|Half turned|From behind
alel|Alphonse Elric|Good Smile Company|POP UP PARADE|Fullmetal Alchemist|2022|-|Facing right|Facing left
ligh|Light Yagami|Good Smile Company|Nendoroid 1160|Death Note|2023|With the notebook|With the apple|With the scythe
ell|L|Good Smile Company|Nendoroid 1200|Death Note|2023|In his chair|With cake|Standing
emma|Emma|Good Smile Company|Nendoroid 1092|Promised Neverland|2019|Waving|With a pen|-
norm|Norman|Good Smile Company|Nendoroid 1505|Promised Neverland|2021|Waving|With a letter
frie|Frieren|Good Smile Company|Nendoroid 2367|Frieren|2024|With her staff|With a suitcase|With a flower`;
// id | who | the number on the box | where it is from | what is special about it
const POPS = `ryuk|Ryuk|217|Death Note|
ell|L|218|Death Note|
kane|Ken Kaneki|61|Tokyo Ghoul|
touk|Touka Kirishima|62|Tokyo Ghoul|
levi|Levi|235|Attack on Titan|
mika|Mikasa Ackermann|21|Attack on Titan|
colo|Colossal Titan|23|Attack on Titan|15 cm tall
edel|Edward Elric|391|Fullmetal Alchemist|
alel|Alphonse Elric|392|Fullmetal Alchemist|
suku|Ryomen Sukuna|1116|Jujutsu Kaisen|Deluxe, glows in the dark
yuji|Yuji Itadori|1163|Jujutsu Kaisen|Summer Convention 2022
go14|Satoru Gojo|1114|Jujutsu Kaisen|With blindfold
gojo|Satoru Gojo|1226|Jujutsu Kaisen|Wondrous Convention 2023
yogo|Satoru Gojo|2437|Jujutsu Kaisen|With glasses
reze|Reze|2348|Chainsaw Man|
powr|Power|1973|Chainsaw Man|Deluxe
poch|Pochita|2035|Chainsaw Man|Jumbo, 25 cm tall
nosf|Nosferatu|136|Nosferatu|
crow|The Crow|133|The Crow|
brid|The Bride of Frankenstein|113|Universal Monsters|
poe|Edgar Allan Poe|22|Icons|With his raven
mort|Morticia Addams|809|The Addams Family|
vlad|Vlad Dracula Tepes|582|Castlevania|
cast|Adrian Tepes||Castlevania|
othr|The Other Mother|427|Coraline|
emil|Emily|987|Corpse Bride|
vict|Victor with Scraps|986|Corpse Bride|
seba|Sebastian|16|Black Butler|
ciel|Ciel|17|Black Butler|
grel|Grell|18|Black Butler|
unde|Undertaker|19|Black Butler|`;
// Not here yet: what you would pay at most, in euro
const WISHED = { f_grif: 90, f_ande: 55, f_toji: 50, f_norm: 45, p_go14: 15 };

const viewAt = (k, t, box) => { const s = SPR.at[k]; return { k: s ? k : '', t, w: +(s[5] * PXMM).toFixed(1), h: +(s[6] * PXMM).toFixed(1), ...(box ? { box } : {}) }; };
const figureItems = () => {
  const o = {};
  const add = (id, i) => { o[id] = { id, ...i, w: i.vs[0].w, h: i.vs[0].h, ...(WISHED[id] ? { st: 'want', max: WISHED[id] } : { st: 'own' }) }; };
  FIGS.split('\n').forEach((r) => {
    const [id, t, maker, line, from, y, ...views] = r.split('|');
    add('f_' + id, { k: 'fig', t, n: t, from, line, by: from + '. ' + line + ', ' + maker + '.', kind: 'Figure', y: +y, c: '#3d3038', vs: views.map((q, j) => (q === '-' ? null : viewAt(id + j, q))).filter(Boolean) });
  });
  POPS.split('\n').forEach((r) => {
    const [id, t, no, from, more] = r.split('|'), big = SPR.at['b_' + id];
    const box = big ? viewAt('b_' + id, 'In its box', true) : { k: '', t: 'In its box', w: 79.8, h: 111.3, box: true };
    add('p_' + id, { k: 'pop', t, n: t + ', Pop' + (no ? ' ' + no : ''), from, no: no ? +no : null, by: from + '. Funko Pop' + (no ? ' ' + no : '') + (more ? ', ' + more[0].toLowerCase() + more.slice(1) : '') + '.', kind: 'Funko Pop', c: '#b7ae9d', vs: [box, viewAt('p_' + id, 'Out of the box')] });
  });
  return o;
};
const viewOf = (i, o) => i.vs && (i.vs[(o && o.v) || 0] || i.vs[0]);
// Can something stand or lie on it? A flat book carries, and so does a Pop in its box.
const bears = (id, o) => o.p === 'flat' || (base(id).k === 'pop' && !!(viewOf(item(id), o) || {}).box);

// ---- pictures
const hasSheet = (s) => typeof PICS !== 'undefined' && PICS.includes(s);
// One picture out of its sheet, stretched to w by h
const sprite = (k, w, h) => {
  const s = SPR.at[k], [W, H] = SPR.sheets[s[0]], a = w / s[3], b = h / s[4];
  return { c: 'cv-' + s[0], s: 'position:absolute;background-repeat:no-repeat;background-size:' + (W * a).toFixed(1) + 'px ' + (H * b).toFixed(1) + 'px;background-position:' + (-s[1] * a).toFixed(1) + 'px ' + (-s[2] * b).toFixed(1) + 'px;' };
};
const shownKey = (q) => !!q && !!q.k && hasSheet(SPR.at[q.k][0]);
const bareOf = (i) => i.vs.find((q) => !q.box) || i.vs[0];
// How it looks in the room, the hand and the box, in the measures of this view.
// wished: a dark shape that keeps the place of something you do not have yet
const figFace = (c, i, o, wished) => {
  const q = viewOf(i, o), mine = q.p ? c.state.hp[q.p] || '' : '', has = !mine && shownKey(q), boxed = !!q.box, drawn = boxed && (wished || !has), b = drawn ? bareOf(i) : null, bs = b && shownKey(b);
  const pic = has && !drawn ? sprite(q.k, q.w, q.h) : null, dark = 'filter:brightness(0) drop-shadow(0 0 1.2px rgb(216 205 184 / .95));opacity:.75;';
  const v = { fig: true, pic: !!pic, picC: pic ? pic.c : '', picS: pic ? pic.s + 'inset:0;' + (wished ? dark : '') : '', mine: !!mine, mineP: mine, mineS: 'position:absolute;inset:0;width:100%;height:100%;' + (q.frame ? 'box-sizing:border-box;object-fit:cover;border:4px solid #d8cdb8' : 'object-fit:contain;object-position:50% 100%'),
    foot: !wished, footS: 'position:absolute;left:' + (boxed ? 0 : 5) + '%;right:' + (boxed ? 0 : 5) + '%;bottom:-4px;height:9px;background:radial-gradient(closest-side,rgb(0 0 0 / .75),transparent)',
    card: drawn, blank: !boxed && !has && !mine, blankH: '#' + NS + (i.k === 'pop' ? 'popshape' : 'figshape'), blankS: 'position:absolute;inset:0;width:100%;height:100%;' + (wished ? 'opacity:.5' : '') };
  if (!drawn) return v;
  // a box without a picture: a window with the real Pop in it, its name and its number
  const w = q.w - 12, h = q.h - 37, z = Math.min((w - 4) / b.w, (h - 3) / b.h, 1), s = bs ? sprite(b.k, b.w * z, b.h * z) : null, long = i.t.length > 15;
  return { ...v, cardS: 'position:absolute;inset:0;box-sizing:border-box;overflow:hidden;' + (wished ? 'border:2px dashed #a3968a;background:rgb(15 13 16 / .55);color:#c4b89f' : 'background:linear-gradient(90deg,#4b1b1f,#33171c 70%,#231216);color:#e4dac6;box-shadow:inset 0 0 0 1px rgb(216 205 184 / .35)'),
    cardT: i.from, cardTS: 'position:absolute;left:5px;top:3px;width:' + (q.w - 36) + 'px;font-size:8px;line-height:1;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis',
    cardN: i.no == null ? '' : String(i.no), cardNS: 'position:absolute;right:4px;top:2px;font-family:Grenze,Georgia,serif;font-weight:700;font-size:12px;line-height:1',
    cardW: 'position:absolute;left:6px;top:15px;width:' + w + 'px;height:' + h + 'px;overflow:hidden;background:' + (wished ? 'none' : 'linear-gradient(115deg,rgb(255 255 255 / .16),transparent 40%),#191418'),
    cardP: !!s, cardPC: s ? s.c : '', cardPS: s ? s.s + 'left:' + ((w - b.w * z) / 2).toFixed(1) + 'px;bottom:0;width:' + (b.w * z).toFixed(1) + 'px;height:' + (b.h * z).toFixed(1) + 'px;' + (wished ? dark : '') : '',
    cardL: i.t, cardLS: 'position:absolute;left:3px;right:3px;bottom:3px;height:17px;display:flex;align-items:center;justify-content:center;text-align:center;font-family:Grenze,Georgia,serif;font-weight:700;font-size:' + (long ? 8.5 : 11) + 'px;line-height:.95' };
};
// The same picture for a list or a button: as big as fits in w by h, standing on the bottom edge
const figThumb = (c, i, w, h, j = 0, light) => {
  const q = i.vs[j] || i.vs[0], mine = q.p ? c.state.hp[q.p] || '' : '', b = mine || shownKey(q) ? q : i.vs.find(shownKey), z = b ? Math.min(w / b.w, h / b.h) : 1;
  if (!b) return { pc: false, pcC: '', pcS: '', pcI: false, pcM: '' };
  const s = mine ? null : sprite(b.k, b.w * z, b.h * z), at = 'position:absolute;left:' + ((w - b.w * z) / 2).toFixed(1) + 'px;bottom:0;width:' + (b.w * z).toFixed(1) + 'px;height:' + (b.h * z).toFixed(1) + 'px;' + (light || '');
  return { pc: !mine, pcC: s ? s.c : '', pcS: s ? s.s + at : '', pcI: !!mine, pcM: mine, pcMS: at + 'object-fit:contain' };
};
// Other things of the same person that you have: the reason why you would not buy this one again
const alsoHave = (c, i) => ALL.filter((k) => k !== i.id && IT[k].vs && IT[k].t === i.t && c.stat(k) === 'own').map((k) => (IT[k].k === 'pop' ? 'Pop ' + (IT[k].no || '') : IT[k].line.split(',')[0]).trim());

// ---- a picture of your own
// Takes a plain background away. px: {data, width, height} as a canvas gives it. Says what is left: {x, y, w, h, cut}.
// cut is false when there is no plain background: then the picture stays whole and gets a frame.
const cutOut = (px) => {
  const { data: d, width: W, height: H } = px, N = W * H, edge = [];
  for (let x = 0; x < W; x++) edge.push(x, (H - 1) * W + x);
  for (let y = 1; y < H - 1; y++) edge.push(y * W, y * W + W - 1);
  const clear = edge.filter((p) => d[p * 4 + 3] < 30).length;
  let cut = clear > edge.length * 0.5; // it came without a background
  if (!cut) {
    const mid = (o) => { const l = edge.map((p) => d[p * 4 + o]).sort((a, b) => a - b); return l[l.length >> 1]; }, M = [mid(0), mid(1), mid(2)];
    const off = (p, r, g, b) => Math.abs(d[p * 4] - r) + Math.abs(d[p * 4 + 1] - g) + Math.abs(d[p * 4 + 2] - b);
    if (edge.filter((p) => off(p, ...M) < 60).length < edge.length * 0.72) return { x: 0, y: 0, w: W, h: H, cut: false };
    const out = new Uint8Array(N), todo = [];
    for (const p of edge) if (off(p, ...M) < 72 && !out[p]) { out[p] = 1; todo.push(p); }
    while (todo.length) {
      const p = todo.pop(), x = p % W, y = (p - x) / W;
      for (const q of [x > 0 ? p - 1 : -1, x < W - 1 ? p + 1 : -1, y > 0 ? p - W : -1, y < H - 1 ? p + W : -1]) {
        if (q < 0 || out[q]) continue;
        if (off(q, ...M) < 72 && off(q, d[p * 4], d[p * 4 + 1], d[p * 4 + 2]) < 30) { out[q] = 1; todo.push(q); }
      }
    }
    for (let p = 0; p < N; p++) {
      if (out[p]) { d[p * 4 + 3] = 0; continue; }
      const x = p % W, n = (x > 0 && out[p - 1]) + (x < W - 1 && out[p + 1]) + (p >= W && out[p - W]) + (p < N - W && out[p + W]);
      if (n) d[p * 4 + 3] = Math.round(d[p * 4 + 3] * (n > 1 ? 0.45 : 0.7)); // a soft edge
    }
    cut = true;
  }
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let p = 0; p < N; p++) if (d[p * 4 + 3] > 40) { const x = p % W, y = (p - x) / W; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; y1 = y; }
  return x1 - x0 < 8 || y1 - y0 < 8 ? { x: 0, y: 0, w: W, h: H, cut: false, gone: true } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, cut };
};
// Cuts a picture along its shape: see-through and plain backgrounds go, and so does the empty room around it
const shaped = (k) => {
  const g = k.getContext('2d'), px = g.getImageData(0, 0, k.width, k.height), keep = new Uint8ClampedArray(px.data), r = cutOut(px);
  if (r.gone) px.data.set(keep);
  g.putImageData(px, 0, 0);
  const t = document.createElement('canvas');
  t.width = r.w; t.height = r.h;
  t.getContext('2d').drawImage(k, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
  return { url: t.toDataURL('image/webp', 0.9), w: r.w, h: r.h, cut: r.cut };
};
// The picture becomes one more view of the thing, as tall as the thing is
const ownView = (c, id) => readPicture(c, 'Photo of it', 700, (p, ratio, k) => {
  const i = base(id), r = shaped(k);
  c.setState({ hp: { ...c.state.hp, [p]: r.url } });
  ownPut(c, id, { p, h: bareOf(i).h, w: +(bareOf(i).h * Math.max(0.2, Math.min(2.4, r.w / r.h))).toFixed(1), frame: !r.cut });
});
const ownPut = (c, id, q) => {
  const s = c.state, look = { ...s.look, [id]: { ...s.look[id], own: q } }, v = base(id).vs.length, at = s.P[id];
  c.save({ look }, q.frame ? 'Your photo is in. Its background was not plain, so it got a frame.' : 'Your photo is in, without its background.');
  if (at && !c.pose({ v, quiet: true })) c.setState({ say: 'Your photo is in, but it needs more room than there is. Make a gap and choose it.' });
};
const ownGone = (c, id) => {
  const s = c.state, at = s.P[id], n = base(id).vs.length;
  if (at && at.v === n && !c.pose({ v: 0 })) return;
  const { own, ...l } = s.look[id] || {}, look = { ...c.state.look, [id]: l };
  if (!Object.keys(l).length) delete look[id];
  c.save({ look }, 'Your photo is gone. The other pictures are still there.');
};

// ---- the panel beside the room
const KIND = { fig: 'figure', pop: 'Pop' };
const figPanel = (c, i, here, boxed, other) => {
  if (!i.vs) return { fig: false, pc: false, pcI: false, blank: false, poses: [], hasPoses: false, hasAlso: false, inBox: false, canKeep: false, ownOn: false, ownOff: false, canSeries: false };
  const o = here ? c.state.P[i.id] : {}, now = here ? Math.min(o.v || 0, i.vs.length - 1) : 0, own = c.stat(i.id) === 'own', have = alsoHave(c, i), mine = i.vs.length > base(i.id).vs.length, same = ALL.filter((k) => IT[k].vs && IT[k].from === i.from).length, t = figThumb(c, i, 244, 236, now);
  const poses = here ? i.vs.map((q, j) => ({ ...figThumb(c, i, 66, 74, j), n: q.t, on: j === now ? 'true' : 'false', go: () => { if (j !== now) c.pose({ v: j }); }, style: 'display:flex;flex-direction:column;align-items:center;gap:5px;padding:6px 1px;min-width:0;font-size:14px;line-height:1.05;font-weight:700;' + (j === now ? 'border:2px solid #d8cdb8;background:#2b2529' : 'border:1px solid #5f555a;background:none') })) : [];
  return {
    ...t, fig: true, blank: !t.pc && !t.pcI, blankH: '#' + NS + (i.k === 'pop' ? 'popshape' : 'figshape'), poses, hasPoses: poses.length > 1, poseT: i.k === 'pop' ? 'In or out of its box' : 'Pose',
    box: 'position:relative;width:100%;height:250px;flex:none;overflow:hidden;background:radial-gradient(ellipse at 50% 92%,#3b3035,#221c20 62%)' + (own ? '' : ';filter:grayscale(1) brightness(.62)'),
    also: 'You also have ' + i.t + ' as: ' + have.join(', ') + '.', hasAlso: have.length > 0, canSeries: same > 1, seriesT: 'Find all of ' + i.from, series: () => c.find(i.from),
    canKeep: !here && !boxed && !other, keepGo: () => c.settleIn(i.id, 'Its place is kept on: '), ownOn: here && own && !mine, ownOff: here && own && mine, ownGo: () => ownView(c, i.id), ownEnd: () => ownGone(c, i.id),
  };
};
