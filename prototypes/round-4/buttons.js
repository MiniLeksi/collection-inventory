// The pictures on the buttons that add something. They use the same drawings as the room, so you see what you will get.
const BOOKCASE = { // one small bookcase of each kind, only for its picture
  ...Object.fromEntries(Object.keys(LOOKS).map((k) => [k, { id: 'pic-' + k, x: 0, n: '', w: 520, ...(k === 'wood' ? {} : { k }), rows: [1, 2, 3].map((n) => ({ id: 's' + n, h: 205, t: 18 })) }])),
};
const casePic = (q) => { const g = geo(q); return { F: LOOKS[q.k || 'wood'].F, A: artOf(q), vb: '0 ' + Math.round(24 + g.up) + ' ' + Math.round(g.W) + ' ' + Math.round(816 - g.up) }; };
// As large as it fits on a button
const hangPic = (c, k) => {
  const h = { id: 'pic', k, z: 1 }, r = hangSizeOf(h), z = Math.min(76 / r.w, 78 / r.h), a = hangArt(c, h);
  return { ...a, box: 'position:relative;display:block;width:' + (r.w * z).toFixed(1) + 'px;height:' + (r.h * z).toFixed(1) + 'px' };
};
const buttonsView = (c) => {
  const s = c.state;
  if (!s.decor || s.hall) return { decos: [], hangBtns: [], stickBtns: [], caseBtns: [], newCase: [] };
  return {
    decos: Object.keys(DEC).map((k) => ({ n: DEC[k][2], vb: '0 0 ' + DEC[k][0] + ' ' + DEC[k][1], sym: '#' + NS + 'd-' + k, go: () => c.bring(k) })),
    newCase: [{ n: 'Bookcase', ...casePic(BOOKCASE[s.room === 'crypt' ? 'stone' : 'wood']), go: () => caseNew(c) }],
    caseBtns: s.cases.map((q) => ({ n: q.n, ...casePic(q), go: () => c.setState({ sel: q.id, decor: false, far: false, cx: q.x + geo(q).W / 2, cy: 400, say: '', undo: false, live: false }) })),
  };
};
const caseNew = (c) => {
  const s = c.state, x = c.W(), id = uid('c');
  c.save({ cases: s.cases.concat([{ id, x, n: 'New bookcase', ...(s.room === 'crypt' ? { k: 'stone' } : {}) }]), sel: id, decor: false, far: false, cx: x + CW / 2, cy: 400 }, 'Four empty shelves. Give it a name and the size you want.');
};
