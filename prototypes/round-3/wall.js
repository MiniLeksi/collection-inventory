  constructor(props) {
    super(props);
    this.SC = __SC__; this.ZH = __ZH__; this.PL = __PL__; this.WW = __WW__; this.WH = __WH__;
    this.initCatalog();
    const pack = (ids) => { let x = 8; return ids.map((id) => { const o = { id, x }; x += this.size(this.CAT[id])[0] + 3; return o; }); };
    this.pack = pack;
    this.state = {
      q: '', sel: null, drag: null, drop: null, full: null,
      boards: __BOARDS__.map((b) => Object.assign({}, b, { items: pack(b.items) })),
      tray: ['fr3', 'makima', 'cd3', 'bk3'],
    };
  }

  zones() { return this.state.boards.map((b) => ({ id: b.id, name: b.name, items: b.items.map((o) => o.id) })); }

  canFit(zone, id) {
    if (zone === 'tray') return true;
    const b = this.state.boards.find((x) => x.id === zone);
    return !!b && this.widthOf(b.items.map((o) => o.id).filter((x) => x !== id).concat([id])) + 6 <= b.w;
  }

  // Keep items where they were dropped, only nudging them so none overlap or hang off the end.
  arrange(list, w) {
    const a = list.slice().sort((p, q) => p.x - q.x).map((o) => Object.assign({}, o));
    let end = 2;
    a.forEach((o) => { o.x = Math.max(o.x, end); end = o.x + this.size(this.CAT[o.id])[0] + 3; });
    let lim = w - 2;
    for (let i = a.length - 1; i >= 0; i--) { const iw = this.size(this.CAT[a[i].id])[0]; a[i].x = Math.min(a[i].x, lim - iw); lim = a[i].x - 3; }
    return a.length && a[0].x < 0 ? null : a;
  }

  applyDrop(id, d) {
    const boards = this.state.boards.map((b) => Object.assign({}, b, { items: b.items.filter((o) => o.id !== id) }));
    const tray = this.state.tray.filter((x) => x !== id);
    if (d.shelf === 'tray') { tray.splice(Math.min(d.index, tray.length), 0, id); return { boards, tray, sel: null }; }
    const b = boards.find((x) => x.id === d.shelf); if (!b) return null;
    const items = this.arrange(b.items.concat([{ id, x: d.fx }]), b.w);
    if (!items) return { full: b.id };
    b.items = items;
    return { boards, tray, sel: null };
  }

  tidy(bid) { this.setState({ boards: this.state.boards.map((b) => (b.id === bid ? Object.assign({}, b, { items: this.pack(this.sortIds(b.items.map((o) => o.id))) }) : b)) }); }

  startBoard(bid, mode, e) {
    if (e.button !== undefined && e.button !== 0) return;
    e.stopPropagation();
    const root = e.currentTarget.closest('[data-root]');
    const r = root.getBoundingClientRect();
    const b = this.state.boards.find((x) => x.id === bid);
    this.pd = { kind: 'board', bid, mode, root, sc: r.width / root.offsetWidth, sx: e.clientX, sy: e.clientY, b0: Object.assign({}, b), live: false };
  }

  moveBoard(p, e) {
    const dx = (e.clientX - p.sx) / p.sc; const dy = (e.clientY - p.sy) / p.sc;
    const snap = (v) => Math.round(v / 10) * 10;
    const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
    const boards = this.state.boards.map((b) => {
      if (b.id !== p.bid) return b;
      if (p.mode === 'move') return Object.assign({}, b, { x: clamp(snap(p.b0.x + dx), 0, this.WW - b.w), y: clamp(snap(p.b0.y + dy), this.ZH, this.WH - this.PL) });
      const minW = this.widthOf(b.items.map((o) => o.id)) + 8;
      const w = clamp(snap(p.b0.w + dx), Math.max(minW, 90), this.WW - b.x);
      return Object.assign({}, b, { w, items: this.arrange(b.items, w) || b.items });
    });
    this.setState({ boards });
  }

  addBoard() {
    const n = this.state.boards.length + 1;
    this.setState({ boards: this.state.boards.concat([{ id: 'b' + Date.now(), name: 'Shelf ' + n, x: Math.round(this.WW / 2 - 100), y: this.ZH + 30, w: 200, items: [] }]) });
  }

  renderVals() {
    const s = this.state; const ZH = this.ZH; const PL = this.PL;
    const wall = this.props.wall ?? '#25272e';
    const dragIt = s.drag ? this.CAT[s.drag.id] : null;
    return Object.assign(this.common(), {
      rootStyle: 'width:__W__px;height:__H__px;box-sizing:border-box;position:relative;overflow:hidden;display:flex;__DIR__background:' + wall + ';color:#eceae4;font-family:Figtree, sans-serif',
      addBoard: () => this.addBoard(),
      boards: s.boards.map((b) => {
        const d = s.drop && s.drop.shelf === b.id && dragIt ? s.drop : null;
        const iw = dragIt ? this.size(dragIt)[0] : 0; const ih = dragIt ? this.size(dragIt)[1] : 0;
        const ok = d ? this.canFit(b.id, dragIt.id) : true;
        return {
          id: b.id, name: b.name,
          style: 'position:absolute;left:' + b.x + 'px;top:' + (b.y - ZH) + 'px;width:' + b.w + 'px;height:' + (ZH + PL) + 'px',
          light: 'position:absolute;left:-30%;right:-30%;top:-50px;bottom:' + PL + 'px;pointer-events:none;background:radial-gradient(closest-side at 50% 100%, rgb(255 214 150 / .20), transparent)',
          entries: b.items.map((o) => this.entry(o.id, b.id, 'position:absolute;bottom:' + PL + 'px;left:' + o.x + 'px;')),
          hasPreview: !!d,
          preview: d ? 'position:absolute;bottom:' + PL + 'px;left:' + Math.max(0, Math.min(b.w - iw, d.fx)) + 'px;width:' + iw + 'px;height:' + ih + 'px;box-sizing:border-box;border:2px dashed ' + (ok ? '#ffd36a' : '#ff6b6b') + ';border-radius:3px;background:' + (ok ? 'rgb(255 211 106 / .12)' : 'rgb(255 107 107 / .15)') + ';pointer-events:none' : '',
          plank: 'position:absolute;left:0;right:0;bottom:0;height:' + PL + 'px;border-radius:2px;background:linear-gradient(#d9ab6f, #b98a52 40%, #8e6433);box-shadow:0 10px 16px rgb(0 0 0 / .55)' + (s.full === b.id ? ', 0 0 0 3px #ff6b6b' : ''),
          moveDown: (e) => this.startBoard(b.id, 'move', e),
          sizeDown: (e) => this.startBoard(b.id, 'size', e),
          tidy: () => this.tidy(b.id),
        };
      }),
    });
  }

  placeText(name) { return 'On ' + name; }
