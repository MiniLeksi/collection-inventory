  // ---- Shared engine: catalogue, item drawing, drag and drop ----
  // Each concept adds: zones() -> [{id, name, items:[ids]}], applyDrop(id, drop) -> state patch or null,
  // canFit(zoneId, id) -> bool, and its own renderVals().

  initCatalog() {
    const C = {};
    const M = (id, series, vol, bg, fg, band) => ({ id, kind: 'manga', type: 'Manga', series, vol, title: series + ', vol. ' + vol, bg, fg, band });
    [1, 2, 3, 4, 5, 6, 8].forEach((v) => { C['jjk' + v] = M('jjk' + v, 'Jujutsu Kaisen', v, '#232a3a', '#f4f1f8', '#c2413a'); });
    [1, 2, 3].forEach((v) => { C['csm' + v] = M('csm' + v, 'Chainsaw Man', v, '#ece7dc', '#141414', '#d1402f'); });
    [1, 2, 3].forEach((v) => { C['fr' + v] = M('fr' + v, 'Frieren', v, '#7fa7a0', '#10201d', '#f2efe6'); });
    C.gojo = { id: 'gojo', kind: 'fig', type: 'Figure', title: 'Satoru Gojo', series: 'Jujutsu Kaisen', bg: '#e9ecf5', fg: '#1d2a5c', band: '#4c6fd6' };
    C.pochita = { id: 'pochita', kind: 'pop', type: 'Funko Pop', title: 'Pochita', series: 'Chainsaw Man', bg: '#f08a3c', fg: '#2a1406', band: '#2a1406' };
    C.makima = { id: 'makima', kind: 'pop', type: 'Funko Pop', title: 'Makima', series: 'Chainsaw Man', bg: '#b8323a', fg: '#ffffff', band: '#2a0b0e' };
    C.cd1 = { id: 'cd1', kind: 'cd', type: 'CD', title: 'Hounds of Love', creator: 'Kate Bush', bg: '#b9c3cf', fg: '#16202c', band: '#6c3b8c' };
    C.cd2 = { id: 'cd2', kind: 'cd', type: 'CD', title: 'In Rainbows', creator: 'Radiohead', bg: '#c8b28a', fg: '#1d170c', band: '#c0392b' };
    C.cd3 = { id: 'cd3', kind: 'cd', type: 'CD', title: 'Blue', creator: 'Joni Mitchell', bg: '#2f5f9e', fg: '#ffffff', band: '#e9e2c8' };
    C.bk1 = { id: 'bk1', kind: 'book', type: 'Book', title: 'Piranesi', creator: 'Susanna Clarke', bg: '#3e6f86', fg: '#f2f6f8', band: '#e7b94a' };
    C.bk2 = { id: 'bk2', kind: 'book', type: 'Book', title: 'The Hobbit', creator: 'J. R. R. Tolkien', bg: '#2f4a2c', fg: '#efe6c8', band: '#c9a24a' };
    C.bk3 = { id: 'bk3', kind: 'book', type: 'Book', title: 'Dune', creator: 'Frank Herbert', bg: '#c98a3a', fg: '#1f1408', band: '#5a2a0a' };
    this.CAT = C;
  }

  size(it) {
    const S = { manga: [30, 150], book: [42, 176], cd: [16, 126], fig: [88, 118], pop: [74, 96] }[it.kind];
    return [Math.round(S[0] * this.SC), Math.round(S[1] * this.SC)];
  }

  widthOf(ids) { return ids.reduce((n, id) => n + this.size(this.CAT[id])[0] + 3, 0); }

  match(it) {
    const q = (this.state.q || '').trim().toLowerCase();
    if (!q) return true;
    const hay = (it.title + ' ' + (it.series || '') + ' ' + it.type + ' ' + (it.creator || '')).toLowerCase();
    if (hay.includes(q)) return true;
    const dist = (a, b) => { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; };
    const words = hay.split(/[\s,.]+/);
    return q.split(/\s+/).every((w) => words.some((h) => h.startsWith(w) || (w.length >= 5 && dist(w, h) <= 1)));
  }

  // One drawn item: a spine for manga, books and CDs, a box for figures and Pops.
  entry(id, zone, extra, plain) {
    const it = this.CAT[id]; const s = this.state; const SC = this.SC;
    const [w, h] = this.size(it);
    const box = it.kind === 'fig' || it.kind === 'pop';
    const on = !plain && s.sel === id;
    const faded = !plain && s.drag && s.drag.id === id;
    const hit = plain || this.match(it);
    let st = 'position:relative;flex:none;box-sizing:border-box;width:' + w + 'px;height:' + h + 'px;margin:0;border:0;border-radius:' + (box ? 4 : 2) + 'px 2px 1px 1px;background:' + it.bg + ';color:' + it.fg + ';display:flex;flex-direction:column;align-items:center;overflow:hidden;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none;font-family:Archivo, sans-serif;transition:transform 160ms ease-out, opacity 160ms, box-shadow 160ms;box-shadow:inset -3px 0 0 rgb(0 0 0 / .12);';
    st += box
      ? 'border-top:' + Math.round(8 * SC) + 'px solid ' + it.band + ';justify-content:flex-start;gap:2px;padding:' + Math.round(6 * SC) + 'px;'
      : 'border-top:' + Math.max(4, Math.round((it.kind === 'cd' ? 5 : 9) * SC)) + 'px solid ' + it.band + ';padding:' + Math.round(6 * SC) + 'px 0 0;gap:' + Math.round(6 * SC) + 'px;';
    if (on) st += 'transform:translateY(-' + Math.round(12 * SC) + 'px);box-shadow:0 0 0 3px #ffd36a, 0 12px 20px rgb(0 0 0 / .45);';
    if (faded) st += 'opacity:.25;outline:2px dashed currentColor;outline-offset:-2px;';
    if (!hit) st += 'opacity:.22;';
    if (hit && s.q && !plain && !on) st += 'box-shadow:0 0 0 3px #ffd36a, 0 0 18px rgb(255 211 106 / .8);';
    if (extra) st += extra;
    const vertical = 'writing-mode:vertical-rl;transform:rotate(180deg);white-space:nowrap;overflow:hidden;font-weight:700;max-height:' + (h - 30 * SC) + 'px;';
    const fs = Math.max(8, Math.round((it.kind === 'cd' ? 10 : it.kind === 'book' ? 14 : 13) * SC));
    return {
      id, real: true, marker: false, on,
      aria: it.title + (it.kind === 'manga' ? '' : ', ' + it.type) + '. Drag to move it, or press for options',
      style: st,
      top: box ? (it.kind === 'pop' ? 'Pop' : 'Figure') : it.vol ? String(it.vol) : '',
      topStyle: 'font-size:' + Math.max(8, Math.round(11 * SC)) + 'px;font-weight:700;line-height:1;' + (box ? 'align-self:flex-start;' : ''),
      text: box ? it.title : it.kind === 'manga' ? it.series : it.title,
      textStyle: box ? 'font-size:' + Math.max(9, Math.round(14 * SC)) + 'px;font-weight:800;line-height:1.05;text-align:left;align-self:flex-start' : vertical + 'font-size:' + fs + 'px;font-stretch:' + (it.kind === 'cd' ? '75%' : '90%'),
      winStyle: box ? 'width:100%;flex:1;margin-top:3px;border-radius:3px;background:radial-gradient(circle at 50% 42%, rgb(255 255 255 / .55) 0 22%, rgb(255 255 255 / .28) 23%);box-shadow:inset 0 0 0 1px rgb(0 0 0 / .15)' : 'display:none',
      down: (e) => this.startDrag(id, zone, e),
      click: () => this.pick(id),
    };
  }

  marker(ok) {
    const h = Math.round(140 * this.SC);
    return { real: false, marker: true, style: 'flex:none;align-self:flex-end;width:5px;height:' + h + 'px;margin:0 2px;border-radius:3px;background:' + (ok ? '#ffd36a' : '#ff6b6b') + ';box-shadow:0 0 14px ' + (ok ? '#ffd36a' : '#ff6b6b') };
  }

  // Items of one zone in order, with a glowing marker where a dragged item would land.
  entries(list, zone) {
    const s = this.state;
    const dragId = s.drag ? s.drag.id : null;
    const d = s.drop && dragId && s.drop.shelf === zone ? s.drop : null;
    const ok = d ? this.canFit(zone, dragId) : true;
    const out = []; let k = 0; let placed = false;
    list.forEach((id) => {
      if (d && !placed && id !== dragId && k === d.index) { out.push(this.marker(ok)); placed = true; }
      if (id !== dragId) k++;
      out.push(this.entry(id, zone));
    });
    if (d && !placed) out.push(this.marker(ok));
    return out;
  }

  pick(id) {
    if (Date.now() - (this.lastDrag || 0) < 350) return;
    this.setState({ sel: this.state.sel === id ? null : id });
  }

  startDrag(id, zone, e) {
    if (e.button !== undefined && e.button !== 0) return;
    const root = e.currentTarget.closest('[data-root]');
    if (!root) return;
    const r = root.getBoundingClientRect(); const sc = r.width / root.offsetWidth;
    const ir = e.currentTarget.getBoundingClientRect();
    this.pd = { kind: 'item', id, zone, root, sc, sx: e.clientX, sy: e.clientY, ox: (e.clientX - ir.left) / sc, oy: (e.clientY - ir.top) / sc, live: false };
  }

  hitAt(e, p) {
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const z = el && el.closest('[data-shelf]');
    if (!z) return null;
    const kids = Array.from(z.querySelectorAll('[data-item]')).filter((n) => n.getAttribute('data-item') !== p.id);
    let index = kids.length;
    for (let i = 0; i < kids.length; i++) { const r = kids[i].getBoundingClientRect(); if (e.clientX < r.left + r.width / 2) { index = i; break; } }
    const zr = z.getBoundingClientRect();
    return { shelf: z.getAttribute('data-shelf'), index, fx: Math.round((e.clientX - zr.left) / p.sc - p.ox) };
  }

  onMove(e) {
    const p = this.pd; if (!p) return;
    if (!p.live && Math.hypot(e.clientX - p.sx, e.clientY - p.sy) < 6) return;
    p.live = true;
    const r = p.root.getBoundingClientRect();
    const x = (e.clientX - r.left) / p.sc; const y = (e.clientY - r.top) / p.sc;
    if (p.kind === 'board') { this.moveBoard(p, e); return; }
    this.setState({ drag: { id: p.id, x: x - p.ox, y: y - p.oy }, drop: this.hitAt(e, p) });
  }

  onUp(e) {
    const p = this.pd; this.pd = null;
    if (!p || !p.live) { if (this.state.drag) this.setState({ drag: null, drop: null }); return; }
    this.lastDrag = Date.now();
    if (p.kind === 'board') { this.setState({}); return; }
    const d = this.hitAt(e, p);
    let patch = null;
    if (d) patch = d.shelf === 'tray' || this.canFit(d.shelf, p.id) ? this.applyDrop(p.id, d) : { full: d.shelf };
    this.setState(Object.assign({ drag: null, drop: null }, patch || {}));
    if (patch && patch.full) setTimeout(() => this.setState({ full: null }), 1400);
  }

  onCancel() { this.pd = null; this.setState({ drag: null, drop: null }); }

  ghost() {
    const s = this.state;
    if (!s.drag) return { show: false, wrap: '', style: '', top: '', topStyle: '', text: '', textStyle: '', winStyle: '' };
    const g = this.entry(s.drag.id, null, '', true);
    return Object.assign(g, { show: true, wrap: 'position:absolute;left:' + s.drag.x + 'px;top:' + s.drag.y + 'px;z-index:60;pointer-events:none;transform:rotate(-5deg) scale(1.06);filter:drop-shadow(0 18px 16px rgb(0 0 0 / .45))', style: g.style.replace('cursor:grab', 'cursor:grabbing') });
  }

  whereIs(id) {
    if (this.state.tray.includes(id)) return { id: 'tray', name: 'The box' };
    const z = this.zones().find((x) => x.items.includes(id));
    return z ? { id: z.id, name: z.name } : { id: 'tray', name: 'The box' };
  }

  missingFor(series) {
    const owned = Object.values(this.CAT).filter((it) => it.kind === 'manga' && it.series === series).map((it) => it.vol);
    const out = []; for (let v = 1; v <= Math.max(...owned); v++) if (!owned.includes(v)) out.push(v);
    return out;
  }

  missingOnShelf(ids) {
    const series = Array.from(new Set(ids.map((id) => this.CAT[id]).filter((it) => it.kind === 'manga').map((it) => it.series)));
    const parts = series.map((sr) => { const m = this.missingFor(sr); return m.length ? sr + ' ' + m.join(', ') : ''; }).filter(Boolean);
    return parts.length ? 'Missing: ' + parts.join('; ') : '';
  }

  sortIds(ids) {
    const order = { manga: 0, fig: 1, pop: 2, cd: 3, book: 4 };
    return ids.slice().sort((a, b) => { const x = this.CAT[a]; const y = this.CAT[b]; return (x.series || '~').localeCompare(y.series || '~') || order[x.kind] - order[y.kind] || (x.vol || 0) - (y.vol || 0) || x.title.localeCompare(y.title); });
  }

  detail() {
    const s = this.state;
    if (!s.sel || !this.CAT[s.sel]) return { show: false, none: true, title: '', sub: '', where: '', missing: '', hasMissing: false, at: '', opts: [], moveTo: () => {}, close: () => {}, tidy: () => {} };
    const it = this.CAT[s.sel]; const at = this.whereIs(s.sel);
    const miss = it.kind === 'manga' ? this.missingFor(it.series) : [];
    return {
      show: true, none: false, title: it.title,
      sub: it.type + (it.creator ? ' by ' + it.creator : it.series && it.kind !== 'manga' ? ', ' + it.series : ''),
      where: at.id === 'tray' ? 'Waiting in the box' : this.placeText(at.name),
      missing: miss.length ? 'You are missing vol. ' + miss.join(', ') + ' of ' + it.series : '', hasMissing: miss.length > 0,
      at: at.id,
      opts: [{ id: 'tray', name: 'The box (to place later)' }].concat(this.zones().map((z) => ({ id: z.id, name: z.name }))),
      moveTo: (e) => { const to = e.target.value; if (to !== 'tray' && !this.canFit(to, s.sel)) { this.setState({ full: to }); setTimeout(() => this.setState({ full: null }), 1400); return; } this.setState(this.applyDrop(s.sel, { shelf: to, index: 999, fx: 9999 })); },
      close: () => this.setState({ sel: null }),
      tidy: () => at.id !== 'tray' && this.tidy(at.id),
    };
  }

  common() {
    return {
      move: (e) => this.onMove(e), up: (e) => this.onUp(e), cancel: () => this.onCancel(),
      q: this.state.q, onQ: (e) => this.setState({ q: e.target.value }),
      ghost: this.ghost(), det: this.detail(),
      tray: this.entries(this.state.tray, 'tray'), trayCount: String(this.state.tray.length),
      trayEmpty: this.state.tray.length === 0,
    };
  }

