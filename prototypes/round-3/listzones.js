  // ---- Zones that keep their items in order (bookcase shelves, cubes) ----
  zones() { return this.state.zones; }

  canFit(zone, id) {
    if (zone === 'tray') return true;
    const z = this.state.zones.find((x) => x.id === zone);
    if (!z) return false;
    return this.widthOf(z.items.filter((x) => x !== id).concat([id])) <= this.CAP;
  }

  applyDrop(id, d) {
    const zones = this.state.zones.map((z) => Object.assign({}, z, { items: z.items.filter((x) => x !== id) }));
    const tray = this.state.tray.filter((x) => x !== id);
    if (d.shelf === 'tray') tray.splice(Math.min(d.index, tray.length), 0, id);
    else { const z = zones.find((x) => x.id === d.shelf); if (!z) return null; z.items.splice(Math.min(d.index, z.items.length), 0, id); }
    return { zones, tray, sel: null };
  }

  tidy(zid) { this.setState({ zones: this.state.zones.map((z) => (z.id === zid ? Object.assign({}, z, { items: this.sortIds(z.items) }) : z)) }); }

  rename(zid, name) { this.setState({ zones: this.state.zones.map((z) => (z.id === zid ? Object.assign({}, z, { name }) : z)) }); }
