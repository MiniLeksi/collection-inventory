// The room's sounds, made by the browser on the spot (no sound files), carried over from the approved design.

export type SoundName = 'knock' | 'wind' | 'creak' | 'owl' | 'bell' | 'whisper' | 'drip' | 'scrape' | 'hum' | 'flap';

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

/** [seconds from the start, loudness] */
type Shape = ReadonlyArray<readonly [number, number]>;
interface Filter {
  type: BiquadFilterType;
  q?: number;
  /** [seconds, frequency] */
  f: Shape;
}

interface Kit {
  ctx: AudioContext;
  out: GainNode;
  hiss: AudioBuffer;
}

let kit: Kit | null = null;

/** Browsers allow sound only after a click, so this is called on one. */
export function wakeSound(): void {
  const Context = window.AudioContext;
  if (!Context) return;
  try {
    if (!kit) {
      const ctx = new Context();
      const out = ctx.createGain();
      out.gain.value = 0.5;
      out.connect(ctx.destination);
      const hiss = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      kit = { ctx, out, hiss };
    }
    if (kit.ctx.state === 'suspended') void kit.ctx.resume();
  } catch {
    kit = null;
  }
}

export const soundReady = (): boolean => kit?.ctx.state === 'running';

/** Stops everything at once. */
export function quietSound(): void {
  void kit?.ctx.close().catch(() => {});
  kit = null;
}

function gain(k: Kit, t: number, shape: Shape): GainNode {
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  for (const [s, v] of shape) g.gain.linearRampToValueAtTime(Math.max(0.0001, v), t + s);
  g.connect(k.out);
  return g;
}

function join(k: Kit, source: AudioScheduledSourceNode, { g, t, filter }: { g: GainNode; t: number; filter?: Filter }): void {
  if (!filter) {
    source.connect(g);
    return;
  }
  const f = k.ctx.createBiquadFilter();
  f.type = filter.type;
  f.Q.value = filter.q ?? 1;
  f.frequency.setValueAtTime(filter.f[0]![1], t);
  for (const [s, v] of filter.f) f.frequency.linearRampToValueAtTime(v, t + s);
  source.connect(f);
  f.connect(g);
}

interface Tone {
  len: number;
  type: OscillatorType;
  notes: Shape;
  shape: Shape;
  filter?: Filter;
}

function tone(k: Kit, t: number, { len, type, notes, shape, filter }: Tone): void {
  const o = k.ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(notes[0]![1], t);
  for (const [s, f] of notes) o.frequency.linearRampToValueAtTime(f, t + s);
  join(k, o, { g: gain(k, t, shape), t, filter });
  o.start(t);
  o.stop(t + len);
}

function noise(k: Kit, t: number, { len, shape, filter }: { len: number; shape: Shape; filter?: Filter }): void {
  const b = k.ctx.createBufferSource();
  b.buffer = k.hiss;
  b.loop = true;
  join(k, b, { g: gain(k, t, shape), t, filter });
  b.start(t, rnd(0, 2));
  b.stop(t + len);
}

const SOUNDS: Record<SoundName, (k: Kit, t: number) => void> = {
  knock: (k, t) => {
    for (const s of [0, 0.34, 0.68]) {
      tone(k, t + s, { len: 0.2, type: 'sine', notes: [[0, 150], [0.1, 62]], shape: [[0.004, 0.55], [0.16, 0]] });
      noise(k, t + s, { len: 0.06, shape: [[0.002, 0.3], [0.05, 0]], filter: { type: 'lowpass', f: [[0, 900]] } });
    }
  },
  wind: (k, t) => noise(k, t, { len: 6.5, shape: [[2.2, 0.11], [3.4, 0.05], [4.6, 0.12], [6.4, 0]], filter: { type: 'bandpass', q: 7, f: [[0, 260], [2.2, 620], [3.4, 380], [4.8, 720], [6.4, 240]] } }),
  creak: (k, t) => {
    const notes: Array<[number, number]> = [];
    for (let s = 0; s < 1.5; s += 0.07) notes.push([s, 62 + s * 26 + rnd(-9, 9)]);
    tone(k, t, { len: 1.6, type: 'sawtooth', notes, shape: [[0.1, 0.1], [0.6, 0.05], [1.1, 0.11], [1.55, 0]], filter: { type: 'bandpass', q: 9, f: [[0, 700], [1.5, 1250]] } });
  },
  owl: (k, t) => {
    for (const [s, l] of [[0, 0.28], [0.5, 0.2], [0.76, 0.75]] as const) tone(k, t + s, { len: l + 0.1, type: 'sine', notes: [[0, 330], [l * 0.4, 372], [l, 318]], shape: [[0.06, 0.13], [l * 0.7, 0.11], [l, 0]] });
  },
  bell: (k, t) => {
    for (const [m, v] of [[1, 0.16], [2.01, 0.09], [2.4, 0.07], [3.02, 0.04], [4.1, 0.03]] as const) tone(k, t, { len: 5, type: 'sine', notes: [[0, 110 * m]], shape: [[0.01, v], [0.6, v * 0.5], [4.9 / Math.sqrt(m), 0]] });
  },
  whisper: (k, t) => {
    const shape: Array<[number, number]> = [];
    for (let s = 0.1; s < 2.4; s += 0.13) shape.push([s, rnd(0.005, 0.07)]);
    noise(k, t, { len: 2.7, shape: [...shape, [2.6, 0]], filter: { type: 'bandpass', q: 3, f: [[0, 2100], [0.8, 3200], [1.5, 1800], [2.5, 2700]] } });
  },
  drip: (k, t) => {
    for (const [s, f] of [[0, 1180], [0.9, 1420], [2.3, 1090]] as const) tone(k, t + s + rnd(0, 0.2), { len: 0.34, type: 'sine', notes: [[0, f], [0.03, f * 0.62], [0.3, f * 0.7]], shape: [[0.004, 0.12], [0.08, 0.035], [0.32, 0]] });
  },
  // Stone on stone.
  scrape: (k, t) => {
    noise(k, t, { len: 2.2, shape: [[0.2, 0.12], [0.7, 0.05], [1.1, 0.14], [1.9, 0.07], [2.15, 0]], filter: { type: 'bandpass', q: 2, f: [[0, 260], [0.7, 190], [1.2, 340], [2.1, 170]] } });
    tone(k, t + 0.1, { len: 1.9, type: 'triangle', notes: [[0, 48], [1, 42], [1.8, 55]], shape: [[0.3, 0.16], [1.4, 0.1], [1.85, 0]] });
  },
  hum: (k, t) => {
    [[73, 0.09], [110, 0.05], [147, 0.025]].forEach(([f, v], i) => tone(k, t, { len: 6, type: 'sine', notes: [[0, f!], [3, f! * 1.012], [6, f!]], shape: [[1.8 + i * 0.2, v!], [4, v! * 0.7], [5.9, 0]] }));
  },
  flap: (k, t) => {
    for (let i = 0; i < 14; i++) noise(k, t + i * 0.16, { len: 0.09, shape: [[0.02, 0.07 * Math.sin(((i + 1) / 15) * Math.PI)], [0.08, 0]], filter: { type: 'lowpass', f: [[0, 700]] } });
    for (const s of [0.5, 0.62, 1.3]) tone(k, t + s, { len: 0.07, type: 'sine', notes: [[0, 5200], [0.05, 6900]], shape: [[0.01, 0.018], [0.06, 0]] });
  },
};

/** Plays it, if sound has been allowed. Says whether it played. */
export function playSound(name: SoundName): boolean {
  if (!kit || !soundReady()) return false;
  SOUNDS[name](kit, kit.ctx.currentTime + 0.02);
  return true;
}
