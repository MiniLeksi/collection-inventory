// The haunting: bats, smoke, dust, someone behind the window, and sounds. Every part can be turned off.
// Nothing here redraws the room. The browser moves the few pieces itself, so it stays smooth with many books.
const FX = { bats: true, guest: true, smoke: true, dust: true, sound: true };
const FXN = { bats: 'Bats', smoke: 'Smoke', sound: 'Sounds' }; // the other two have their own name in each room (rooms.js)
const SMOKE = { candle: [23, 0, 1], trio: [48, 2, 1], cauldron: [44, 4, 3] }; // where it rises from, and how much
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (l) => l[Math.floor(Math.random() * l.length)];

// ---- sounds, made by the browser on the spot: no sound files
const Sound = {
  ctx: null,
  // Browsers allow sound only after a click, so this is called on the first one
  wake() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    try {
      if (!this.ctx) {
        this.ctx = new A();
        this.out = this.ctx.createGain();
        this.out.gain.value = 0.5;
        this.out.connect(this.ctx.destination);
        const n = this.ctx.sampleRate * 3;
        this.hiss = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
        const d = this.hiss.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) { this.ctx = null; }
  },
  ready() { return !!this.ctx && this.ctx.state === 'running'; },
  quiet() { if (this.ctx) { this.ctx.close().catch(() => {}); this.ctx = null; } },
  // shape: [[seconds from start, loudness], ...]
  gain(t, shape) {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    shape.forEach(([s, v]) => g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + s));
    g.connect(this.out);
    return g;
  },
  tone(t, len, type, notes, shape, filter) {
    const o = this.ctx.createOscillator(), g = this.gain(t, shape);
    o.type = type;
    o.frequency.setValueAtTime(notes[0][1], t);
    notes.forEach(([s, f]) => o.frequency.linearRampToValueAtTime(f, t + s));
    this.join(o, g, filter, t);
    o.start(t); o.stop(t + len);
  },
  noise(t, len, shape, filter) {
    const b = this.ctx.createBufferSource(), g = this.gain(t, shape);
    b.buffer = this.hiss; b.loop = true;
    this.join(b, g, filter, t);
    b.start(t, rnd(0, 2)); b.stop(t + len);
  },
  join(src, g, filter, t) {
    if (!filter) { src.connect(g); return; }
    const f = this.ctx.createBiquadFilter();
    f.type = filter.type; f.Q.value = filter.q || 1;
    f.frequency.setValueAtTime(filter.f[0][1], t);
    filter.f.forEach(([s, v]) => f.frequency.linearRampToValueAtTime(v, t + s));
    src.connect(f); f.connect(g);
  },
  play(name) {
    if (!this.ready()) return false;
    this[name](this.ctx.currentTime + 0.02);
    return true;
  },
  knock(t) {
    [0, 0.34, 0.68].forEach((s) => {
      this.tone(t + s, 0.2, 'sine', [[0, 150], [0.1, 62]], [[0.004, 0.55], [0.16, 0]]);
      this.noise(t + s, 0.06, [[0.002, 0.3], [0.05, 0]], { type: 'lowpass', f: [[0, 900]] });
    });
  },
  wind(t) {
    this.noise(t, 6.5, [[2.2, 0.11], [3.4, 0.05], [4.6, 0.12], [6.4, 0]], { type: 'bandpass', q: 7, f: [[0, 260], [2.2, 620], [3.4, 380], [4.8, 720], [6.4, 240]] });
  },
  creak(t) {
    const steps = [];
    for (let s = 0; s < 1.5; s += 0.07) steps.push([s, 62 + s * 26 + rnd(-9, 9)]);
    this.tone(t, 1.6, 'sawtooth', steps, [[0.1, 0.1], [0.6, 0.05], [1.1, 0.11], [1.55, 0]], { type: 'bandpass', q: 9, f: [[0, 700], [1.5, 1250]] });
  },
  owl(t) {
    [[0, 0.28], [0.5, 0.2], [0.76, 0.75]].forEach(([s, l]) => this.tone(t + s, l + 0.1, 'sine', [[0, 330], [l * 0.4, 372], [l, 318]], [[0.06, 0.13], [l * 0.7, 0.11], [l, 0]]));
  },
  bell(t) {
    [[1, 0.16], [2.01, 0.09], [2.4, 0.07], [3.02, 0.04], [4.1, 0.03]].forEach(([m, v]) => this.tone(t, 5, 'sine', [[0, 110 * m]], [[0.01, v], [0.6, v * 0.5], [4.9 / Math.sqrt(m), 0]]));
  },
  whisper(t) {
    const s = [];
    for (let k = 0.1; k < 2.4; k += 0.13) s.push([k, rnd(0.005, 0.07)]);
    this.noise(t, 2.7, s.concat([[2.6, 0]]), { type: 'bandpass', q: 3, f: [[0, 2100], [0.8, 3200], [1.5, 1800], [2.5, 2700]] });
  },
  drip(t) {
    [[0, 1180], [0.9, 1420], [2.3, 1090]].forEach(([s, f]) => this.tone(t + s + rnd(0, 0.2), 0.34, 'sine', [[0, f], [0.03, f * 0.62], [0.3, f * 0.7]], [[0.004, 0.12], [0.08, 0.035], [0.32, 0]]));
  },
  scrape(t) { // stone on stone
    this.noise(t, 2.2, [[0.2, 0.12], [0.7, 0.05], [1.1, 0.14], [1.9, 0.07], [2.15, 0]], { type: 'bandpass', q: 2, f: [[0, 260], [0.7, 190], [1.2, 340], [2.1, 170]] });
    this.tone(t + 0.1, 1.9, 'triangle', [[0, 48], [1, 42], [1.8, 55]], [[0.3, 0.16], [1.4, 0.1], [1.85, 0]]);
  },
  hum(t) {
    [[73, 0.09], [110, 0.05], [147, 0.025]].forEach(([f, v], k) => this.tone(t, 6, 'sine', [[0, f], [3, f * 1.012], [6, f]], [[1.8 + k * 0.2, v], [4, v * 0.7], [5.9, 0]]));
  },
  flap(t) {
    for (let k = 0; k < 14; k++) this.noise(t + k * 0.16, 0.09, [[0.02, 0.07 * Math.sin((k + 1) / 15 * Math.PI)], [0.08, 0]], { type: 'lowpass', f: [[0, 700]] });
    [0.5, 0.62, 1.3].forEach((s) => this.tone(t + s, 0.07, 'sine', [[0, 5200], [0.05, 6900]], [[0.01, 0.018], [0.06, 0]]));
  },
  caw(t) {
    [0, 0.36].forEach((s) => this.tone(t + s, 0.28, 'sawtooth', [[0, 470], [0.08, 560], [0.26, 330]], [[0.03, 0.12], [0.18, 0.09], [0.26, 0]], { type: 'bandpass', q: 2.5, f: [[0, 1500], [0.26, 950]] }));
  },
};

const Haunt = {
  on(c, k) { return !!c.state.fx[k]; },
  say(c, name) { return this.on(c, 'sound') && Sound.play(name); },
  start(c) {
    if (typeof document === 'undefined') return;
    this.stop(c);
    c.hush = () => { if (this.on(c, 'sound') && !PHONE) Sound.wake(); };
    window.addEventListener('pointerdown', c.hush, true);
    this.next(c, rnd(3500, 6000));
  },
  stop(c) {
    clearTimeout(c.hz); clearTimeout(c.hk);
    if (c.hush) { window.removeEventListener('pointerdown', c.hush, true); c.hush = null; }
    Sound.quiet();
  },
  next(c, wait) {
    clearTimeout(c.hz);
    c.hz = setTimeout(() => { this.turn(c); this.next(c, rnd(13000, 32000)); }, wait);
  },
  // One thing at a time, and never while you are holding something
  turn(c) {
    if (PHONE || document.hidden || c.d || c.state.drag) return;
    const l = [];
    if (this.on(c, 'bats')) l.push('bats', 'bats');
    if (this.on(c, 'guest') && this.inView(c)) l.push('guest', 'guest');
    if (this.on(c, 'sound') && Sound.ready()) l.push('noise');
    if (l.length) this.show(c, pick(l));
  },
  show(c, what) {
    if (what === 'bats') return this.bats(c);
    if (what === 'guest') return this.guest(c);
    return this.say(c, pick(roomOf(c).noises));
  },
  inView(c) { const v = c.view(), x = roomOf(c).look[0] + c.state.fu.bay; return x > v.x0 + 40 && x < v.x1 - 40; },
  clear(c, k) {
    if (typeof document === 'undefined') return;
    const q = { bats: '[data-bat]', guest: '[data-guest]' }[k];
    if (q) document.querySelectorAll(q).forEach((e) => { e.getAnimations({ subtree: true }).forEach((a) => a.cancel()); e.style.visibility = 'hidden'; });
    if (k === 'guest') { clearTimeout(c.hk); this.who = null; }
    if (k === 'sound') Sound.quiet();
  },
  bats(c) {
    const l = [...document.querySelectorAll('[data-bat]')], v = c.view();
    if (!l.length || l[0].style.visibility === 'visible') return false;
    const n = 1 + Math.floor(Math.random() * l.length), right = Math.random() < 0.5, y0 = rnd(0.1, 0.4) * v.sh;
    l.slice(0, n).forEach((e, i) => {
      const size = rnd(0.55, 1.15), time = rnd(4200, 6400), hop = rnd(26, 60), lift = rnd(-0.25, 0.15) * v.sh, K = 16, path = [];
      for (let k = 0; k <= K; k++) {
        const q = k / K, x = (right ? q : 1 - q) * (v.sw + 260) - 130;
        const y = y0 + i * 46 + lift * q + Math.sin(q * 9 + i * 2) * hop;
        path.push({ transform: 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) rotate(' + (Math.cos(q * 9 + i * 2) * 10).toFixed(1) + 'deg) scale(' + size.toFixed(2) + ')' });
      }
      const wait = i * rnd(160, 420);
      e.style.visibility = 'visible';
      const go = e.animate(path, { duration: time, delay: wait, fill: 'both' });
      const wings = [...e.querySelectorAll('[data-wing]')].map((w) => {
        w.style.transformOrigin = '40px 20px';
        return w.animate([{ transform: 'scaleY(1)' }, { transform: 'scaleY(-.35)' }, { transform: 'scaleY(1)' }], { duration: rnd(210, 270), iterations: Infinity });
      });
      go.onfinish = () => { e.style.visibility = 'hidden'; go.cancel(); wings.forEach((w) => w.cancel()); };
    });
    this.say(c, 'flap');
    return true;
  },
  guest(c, name) {
    if (this.who) return false;
    const l = [...document.querySelectorAll('[data-guest]')], e = name ? l.find((g) => g.dataset.guest === name) : pick(l);
    if (!e) return false;
    const eyes = e.dataset.guest === 'eyes', T = eyes ? 5200 : 7600, down = 'translate(0px,' + (e.dataset.rise || 230) + 'px)', up = 'translate(0px,0px)';
    e.style.visibility = 'visible';
    const go = e.animate(eyes
      ? [{ opacity: 0 }, { opacity: 1, offset: 0.25 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }]
      : [{ transform: down }, { transform: up, offset: 0.22, easing: 'ease-in-out' }, { transform: 'translate(5px,2px)', offset: 0.55 }, { transform: up, offset: 0.82, easing: 'ease-in' }, { transform: down }],
    { duration: T, easing: 'ease-out', fill: 'both' });
    this.who = { e, go };
    const look = e.querySelector('[data-pupils]');
    if (look) look.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-3px,0)', offset: 0.5 }, { transform: 'translate(3px,1px)', offset: 0.68 }, { transform: 'translate(0,0)', offset: 0.8 }], { duration: T, easing: 'steps(3)' });
    if (c.state.room === 'crypt') this.say(c, 'scrape');
    if (!eyes) c.hk = setTimeout(() => this.knock(c, e), T * 0.28);
    go.onfinish = () => this.gone(e, go);
    return true;
  },
  knock(c, e) {
    const tap = (q, m) => { if (q) q.animate([{ transform: 'translate(0,0)' }, { transform: m, offset: 0.2 }, { transform: 'translate(0,0)', offset: 0.6 }, { transform: 'translate(0,0)' }], { duration: 340, iterations: 3 }); };
    tap(e.querySelector('[data-knuckle]'), 'translate(5px,-9px)');
    tap(document.querySelector('[data-bars]'), 'translate(1.5px,1px)');
    this.say(c, 'knock');
  },
  gone(e, go) { e.style.visibility = 'hidden'; go.cancel(); if (this.who && this.who.e === e) this.who = null; },
  // Click the window: whoever is there ducks and lets the bats out. If nobody is there, somebody comes.
  poke(c) {
    if (typeof document === 'undefined' || !this.on(c, 'guest')) return;
    const w = this.who;
    if (!w) { this.guest(c); return; }
    clearTimeout(c.hk);
    this.who = null;
    const flee = w.e.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(0,' + (w.e.dataset.rise || 260) + 'px)' }], { duration: 260, easing: 'ease-in', fill: 'both' });
    flee.onfinish = () => { flee.cancel(); w.go.onfinish = null; this.gone(w.e, w.go); };
    if (this.on(c, 'bats')) this.bats(c);
  },
};

// Dust: the same few specks every time, so nothing is recalculated
const DUST = Array.from({ length: 16 }, (_, i) => ({
  style: 'position:absolute;border-radius:50%;background:#d9c08d;left:' + ((i * 61) % 97 + 1) + '%;top:' + ((i * 37) % 70 + 28) + '%;width:' + (2 + i % 3) + 'px;height:' + (2 + i % 3) + 'px;opacity:0;animation:mote ' + (11 + (i * 7) % 9) + 's ' + -((i * 5) % 17) + 's linear infinite',
}));
// Smoke from candles and cauldrons you can see. Six sources at most.
const puffs = (c, ids, a, b) => {
  const s = c.state, o = [];
  if (!s.fx.smoke || s.far) return o;
  let n = 0;
  for (const id of ids) {
    const i = item(id), m = SMOKE[i.k];
    if (!m || (i.k !== 'cauldron' && s.dark[id])) continue;
    const r = c.rect(s.P, id);
    if (r.x > b || r.x + r.w < a || n++ > 5) continue;
    const z = i.z || 1, w = m[2] > 1 ? 26 : 13;
    for (let k = 0; k < 2 * m[2]; k++) {
      o.push({ style: 'position:absolute;pointer-events:none;z-index:5;border-radius:50%;left:' + (r.x + m[0] * z - w / 2 + (m[2] > 1 ? (k * 17) % 40 - 20 : 0)) + 'px;top:' + (r.y + m[1] * z - w / 2) + 'px;width:' + w + 'px;height:' + w + 'px;opacity:0;background:radial-gradient(circle,' +
        (m[2] > 1 ? 'rgb(142 176 120 / .55)' : 'rgb(176 168 172 / .5)') + ',transparent 68%);animation:puff ' + (m[2] > 1 ? 4.6 : 5.8) + 's ' + -(k * (m[2] > 1 ? 0.77 : 2.9)).toFixed(2) + 's ease-out infinite' });
    }
  }
  return o;
};
const setFx = (c, fx) => {
  for (const k in fx) if (c.state.fx[k] && !fx[k]) Haunt.clear(c, k);
  c.setState({ fx });
  if (fx.sound && !c.state.fx.sound) Sound.wake();
};
const hauntView = (c, ids, a, b) => {
  const s = c.state, all = Object.keys(FX), any = all.some((k) => s.fx[k]);
  return {
    dustOn: s.fx.dust && s.room === 'lib', dust: DUST, puffs: puffs(c, ids, a, b), calmed: any ? 'false' : 'true', any, calm: !any,
    calmT: any ? 'Calm the room: turn off everything that moves or makes a sound' : 'Wake the room: bats, smoke, sounds and visitors',
    calmGo: () => setFx(c, Object.fromEntries(all.map((k) => [k, !any]))),
    fxs: all.map((k) => ({ n: FXN[k] || roomOf(c).fx[k], on: s.fx[k], go: () => setFx(c, { ...s.fx, [k]: !s.fx[k] }) })),
    batNow: () => { if (typeof document !== 'undefined') Haunt.bats(c); },
    guestNow: () => { c.setState({ far: false, cx: roomOf(c).look[0] + s.fu.bay, cy: roomOf(c).look[1], live: false }); clearTimeout(c.hk2); c.hk2 = setTimeout(() => Haunt.guest(c), 900); },
    soundNow: () => { Sound.wake(); setTimeout(() => Haunt.show(c, 'noise'), 60); },
    poke: () => { if (c.skip || c.moved) { c.skip = false; return; } if (!s.far) Haunt.poke(c); },
  };
};
