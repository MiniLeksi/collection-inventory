  constructor(props) {
    super(props);
    this.SC = __SC__; this.CAP = __CAP__;
    this.initCatalog();
    this.state = {
      q: '', sel: null, drag: null, drop: null, full: null,
      zones: [
        { id: 's1', name: 'Jujutsu Kaisen', items: ['jjk1', 'jjk2', 'jjk3', 'jjk4', 'jjk5', 'jjk6', 'jjk8', 'gojo'] },
        { id: 's2', name: 'Chainsaw Man and Frieren', items: ['csm1', 'csm2', 'csm3', 'pochita', 'fr1', 'fr2'] },
        { id: 's3', name: 'Music', items: ['cd1', 'cd2'] },
        { id: 's4', name: 'Books', items: ['bk1', 'bk2'] },
      ],
      tray: ['fr3', 'makima', 'cd3', 'bk3'],
    };
  }

  renderVals() {
    const s = this.state;
    const woodName = this.props.wood ?? 'walnut';
    const W = { walnut: ['#6b4428', '#4a2e19', '#8a5a36', '#fff4e6'], oak: ['#c99a5e', '#8f6a3a', '#dcb57c', '#2a1a08'], white: ['#ecebe6', '#bdb9ae', '#f7f6f2', '#2a2a2a'] }[woodName] || ['#6b4428', '#4a2e19', '#8a5a36', '#fff4e6'];
    const wall = this.props.wall ?? '#2f3e57';
    return Object.assign(this.common(), {
      wallStyle: 'width:__W__px;height:__H__px;box-sizing:border-box;position:relative;overflow:hidden;display:flex;__DIR__background:linear-gradient(90deg, rgb(255 255 255 / .03) 1px, transparent 1px) 0 0/44px 100%, radial-gradient(900px 500px at 40% 0%, rgb(255 255 255 / .10), transparent), ' + wall + ';color:#eef1f6;font-family:Figtree, sans-serif',
      caseStyle: 'box-sizing:border-box;padding:__FRAME__px __FRAME__px 0;background:' + W[0] + ';border-radius:4px;box-shadow:0 24px 40px rgb(0 0 0 / .45), inset 0 0 0 2px ' + W[1],
      labelColor: W[3],
      shelves: s.zones.map((z) => ({
        id: z.id, name: z.name,
        entries: this.entries(z.items, z.id),
        rename: (e) => this.rename(z.id, e.target.value),
        tidy: () => this.tidy(z.id),
        note: s.full === z.id ? 'Full: make room first' : this.missingOnShelf(z.items),
        noteStyle: 'flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:__NOTEFS__px;font-weight:600;color:' + (s.full === z.id ? '#ffb3b3' : W[3]) + ';opacity:' + (s.full === z.id ? 1 : 0.85),
        rowStyle: 'display:flex;align-items:flex-end;gap:3px;height:__ROWH__px;padding:0 __ROWPAD__px;background:linear-gradient(' + W[1] + ', ' + W[0] + ' 90%);box-shadow:inset 0 10px 18px rgb(0 0 0 / .35)' + (s.full === z.id ? ', inset 0 0 0 3px #ff6b6b' : ''),
        boardStyle: 'display:flex;align-items:center;gap:10px;height:__BOARDH__px;padding:0 10px;margin:0 -__FRAME__px;background:linear-gradient(' + W[2] + ', ' + W[0] + ');border-top:3px solid ' + W[2] + ';box-shadow:0 6px 10px rgb(0 0 0 / .3);color:' + W[3],
      })),
    });
  }

  placeText(name) { return 'On the shelf “' + name + '”'; }
