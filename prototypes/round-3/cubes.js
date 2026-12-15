  constructor(props) {
    super(props);
    this.SC = __SC__; this.CAP = __CAP__;
    this.initCatalog();
    const fill = { 1: ['jjk1', 'jjk2', 'jjk3', 'jjk4', 'jjk5', 'jjk6', 'jjk8'], 2: ['gojo'], 3: ['pochita', 'csm1', 'csm2', 'csm3'], 4: ['fr1', 'fr2'], 6: ['cd1', 'cd2'], 7: ['bk1', 'bk2'] };
    const zones = [];
    for (let i = 1; i <= __COUNT__; i++) zones.push({ id: 'c' + i, name: 'Row ' + Math.ceil(i / __COLS__) + ', cube ' + (((i - 1) % __COLS__) + 1), items: fill[i] || [] });
    this.state = { q: '', sel: null, drag: null, drop: null, full: null, zones, tray: ['fr3', 'makima', 'cd3', 'bk3'] };
  }

  renderVals() {
    const s = this.state;
    const wall = this.props.wall ?? '#d6ddd7';
    return Object.assign(this.common(), {
      wallStyle: 'width:__W__px;height:__H__px;box-sizing:border-box;position:relative;overflow:hidden;display:flex;__DIR__background:radial-gradient(800px 500px at 35% 10%, rgb(255 255 255 / .55), transparent), ' + wall + ';color:#1d2321;font-family:Figtree, sans-serif',
      cubes: s.zones.map((z) => ({
        id: z.id, name: z.name, entries: this.entries(z.items, z.id), empty: z.items.length === 0 && !(s.drop && s.drop.shelf === z.id),
        style: 'position:relative;display:flex;align-items:flex-end;justify-content:center;gap:2px;height:__CUBE__px;padding:0 6px 2px;box-sizing:border-box;background:linear-gradient(#e9e6df, #f7f5f0 70%);box-shadow:inset 0 12px 16px rgb(0 0 0 / .10), inset 0 -2px 0 #d9d4c9' + (s.full === z.id ? ', inset 0 0 0 3px #d64545' : '') + (s.drop && s.drop.shelf === z.id ? ', inset 0 0 0 3px #e0a526' : ''),
      })),
    });
  }

  placeText(name) { return 'In ' + name.toLowerCase(); }
