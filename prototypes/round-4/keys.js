// The keyboard. It listens on the room itself, so it only works after you clicked in the room, and never while you type.
const ask = (c, ids) => c.setState({ ask: ids, say: '', undo: false });
// Take away what is selected. Only things from the collection ask first; everything can be taken back with Undo.
const takeAway = (c) => {
  const s = c.state, id = s.sel;
  if (!id && s.tray && s.kept.some((q) => q.v.id === s.kp)) { keptDelete(c, s.kp); return; }
  if (!id && s.pick.length && s.pick.every((k) => s.box.includes(k))) { boxDelete(c, s.pick); return; }
  if (!id) { // several at once
    if (s.pick.some((k) => s.P[k])) ask(c, s.pick.filter((k) => s.P[k])); return; }
  const h = s.hang.find((q) => q.id === id), b = s.sh.find((q) => q.id === id);
  if (h) { keepHang(c, h); return; }
  if (b) { keepShelf(c, b); return; }
  if (s.P[id]) { c.tower(s.P, id).some((k) => IT[k] && c.stat(k) === 'own') ? ask(c, [id]) : c.pack([id]); return; }
  if (s.box.includes(id)) { boxDelete(c, [id]); return; }
  if (c.kase(id)) { caseDown(c, id); return; }
  const w = c.timber(id);
  if (w) w.gone();
};
const askText = (c, ids) => {
  if (!Array.isArray(ids)) return ids.t; // a question about wood
  const up = new Set(ids.flatMap((k) => c.tower(c.state.P, k))), more = up.size - ids.length;
  return 'Put ' + (ids.length > 1 ? 'these ' + ids.length + ' things' : item(ids[0]).n) + ' in the unpacking box?' + (more ? ' What lies on top goes along.' : '');
};

const shelfStep = (c, b, dx, dy) => {
  if (b.k === 'plinth') dy = 0;
  const sh = c.state.sh.map((q) => (q.id === b.id ? { ...q, x: q.x + dx, y: q.y + dy } : q)), n = sh.find((q) => q.id === b.id);
  const why = n.x < 10 || n.x + n.w > c.W() - 10 ? 'the end of the wall' : n.y > 700 ? 'the floor' : n.y < CEIL + 80 ? 'the ceiling' : c.bump(sh, b.id);
  if (why) c.setState({ say: 'It touches ' + why + '.', undo: false });
  else c.save({ sh }, 'Moved.', 'step' + b.id);
};
const arrow = (c, dx, dy, e) => {
  const s = c.state, id = s.sel, k = e.shiftKey ? 1 : 6, h = s.hang.find((q) => q.id === id), b = s.sh.find((q) => q.id === id);
  if (!id) { if (dx && s.tray && s.pick.some((q) => s.box.includes(q))) trayStep(c, dx); else if (dx && !s.far && !s.decor) c.step(dx); return; }
  if (h) hangStep(c, h, dx * k, dy * k);
  else if (b) shelfStep(c, b, dx * k, dy * k);
  else if (s.P[id]) { if (dx) c.nudge(dx, e.repeat); } else {
    for (const q of s.cases) {
      if (q.id === id && dx) { caseStep(c, id, dx * k, e.repeat); return; }
      const d = (q.div || []).find((o) => o.id === id);
      if (d && dx) c.divSet(q.id, { ...d, x: d.x + dx * k }, 'step', 0.6, (w) => c.setState({ say: c.tell(w), undo: false }));
    }
  }
};
const escape = (c) => {
  const s = c.state;
  if (s.ask) c.setState({ ask: null });
  else if (c.d) c.quit();
  else if (s.lk) c.setState({ lk: '', say: '', undo: false });
  else if (s.cdl) c.setState({ cdl: false, cdk: '' });
  else if (c.open()) c.setState({ apart: false, sel: '', decor: false, pick: [], picking: false, say: '', undo: false });
  else if (s.tray) c.setState({ tray: false });
  else if (s.q) wipe(c);
  else return false;
  return true;
};
const onKey = (c, e) => {
  if (PHONE || e.defaultPrevented || e.altKey) return;
  const t = e.target, tag = t && t.tagName, kind = tag === 'INPUT' ? t.type : '', typing = tag === 'TEXTAREA' || (tag === 'INPUT' && !/^(range|checkbox|color)$/.test(kind));
  const ctrl = e.ctrlKey || e.metaKey, done = () => { e.preventDefault(); e.stopPropagation(); };
  if (Haunt.on(c, 'sound')) Sound.wake();
  if (e.key === 'Escape') { if (escape(c)) done(); return; }
  if (e.key === 'Enter' && t.dataset && t.dataset.find) { done(); hop(c); return; }
  if (typing || c.state.ask || c.d) return;
  if (ctrl) {
    const k = e.key.toLowerCase(), again = k === 'y' || (k === 'z' && e.shiftKey);
    if (again || k === 'z') { done(); if (again) c.forth1(); else c.back1(); }
    return;
  }
  if (c.state.room === 'choir') { // only the wheel, and the history
    if (c.state.cdl && c.state.cdk && /^Arrow(Up|Down)$/.test(e.key)) { done(); listStep(c, e.key === 'ArrowDown' ? 1 : -1); return; }
    if (ctrl && e.key.toLowerCase() === 'z') { done(); if (e.shiftKey) c.forth1(); else c.back1(); } else if (ctrl && e.key.toLowerCase() === 'y') { done(); c.forth1(); } else if (!ctrl && /^Arrow(Left|Right)$/.test(e.key) && !/^(range|checkbox|color)$/.test(kind)) { done(); wheelStep(c, e.key === 'ArrowRight' ? 1 : -1); } else if (!ctrl && e.key === 'Delete' && onDisc(c) && c.stat(c.state.sel) === 'own') { done(); offWheel(c, c.state.sel); }
    return;
  }
  if (c.state.hall) return; // nothing to change in there
  if (e.key === 'Delete' || e.key === 'Backspace') { done(); takeAway(c); return; }
  const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
  if (a && kind !== 'range' && tag !== 'SELECT') { done(); arrow(c, a[0], a[1], e); }
};
// When the thing you clicked is gone, the room keeps the keyboard
const keepKeys = (c) => {
  if (typeof document === 'undefined' || PHONE) return;
  const pg = c.el('[data-page]');
  if (c.state.ask && c.state.ask !== c.asked) { const y = c.el('[data-yes]'); if (y) y.focus({ preventScroll: true }); }
  c.asked = c.state.ask;
  if (c.keyed && pg && (!document.activeElement || document.activeElement === document.body)) pg.focus({ preventScroll: true });
};
const keysView = (c) => ({
  key: (e) => onKey(c, e), keyed: () => { c.keyed = true; }, asking: !!c.state.ask, askT: c.state.ask ? askText(c, c.state.ask) : '',
  askYes: () => { const q = c.state.ask; c.setState({ ask: null }); if (Array.isArray(q)) c.pack(q); else q.go(); },
  askY: (c.state.ask && c.state.ask.y) || 'Put it in', askN: (c.state.ask && c.state.ask.n) || 'Keep it here',
  askNo: () => c.setState({ ask: null }),
});
// Tab reaches things out of view too. The room itself can not scroll (overflow: clip), so you walk there.
const tabbed = (c, e) => {
  const s = c.state, t = e.target;
  if (s.far || s.room === 'choir' || c.d || !t.closest || !t.closest('[data-cam]') || !t.matches(':focus-visible')) return;
  const R = e.currentTarget.getBoundingClientRect(), r = t.getBoundingClientRect(), v = c.view();
  if (r.left >= R.left && r.right <= R.right && r.top >= R.top && r.bottom <= R.bottom) return;
  c.setState({ cx: (r.left + r.width / 2 - R.left - v.tx) / v.z, cy: (r.top + r.height / 2 - R.top - v.ty) / v.z });
};
