// Effects (F12, decision 55): confetti and now-and-then silly sounds. Hover glow and grow are plain CSS
// (app.css), switched off by the data-effects attribute that applyLooks sets.
//
// Sound rules: only after the owner's first click or key press (browsers require it anyway), about 1 action in 8,
// never twice within 8 seconds, and never when Effects is off. Every sound is made by the app with the Web Audio
// API, so there are no sound files to download, and each lasts under 1.5 s.

export type FxAction = 'add' | 'bought' | 'delete';

interface FxOptions {
  random?: () => number;
  now?: () => number;
  /** Plays one sound; replaced in tests. */
  play?: (sound: SoundName) => void;
}

export const SOUND_CHANCE = 1 / 8;
export const SOUND_GAP_MS = 8000;

export function createFx({ random = Math.random, now = Date.now, play = playSound }: FxOptions = {}) {
  let enabled = true;
  let armed = false;
  let lastAt = -Infinity;
  return {
    setEnabled(on: boolean) {
      enabled = on;
    },
    /** Call from the first click or key press: from then on sounds may play. */
    arm() {
      if (armed) return;
      armed = true;
      if (play === playSound) prepareAudio();
    },
    /** Maybe plays a sound after an action. Returns whether it did. */
    react(_action: FxAction): boolean {
      if (!enabled || !armed) return false;
      const t = now();
      if (t - lastAt < SOUND_GAP_MS) return false;
      if (random() >= SOUND_CHANCE) return false;
      lastAt = t;
      play(SOUNDS[Math.floor(random() * SOUNDS.length) % SOUNDS.length]!);
      return true;
    },
  };
}

export type Fx = ReturnType<typeof createFx>;

// ---- Sounds ----

const SOUNDS = ['boing', 'pop', 'slide', 'quack'] as const;
export type SoundName = (typeof SOUNDS)[number];

let audio: AudioContext | null = null;

function prepareAudio() {
  try {
    // On the iPhone, "ambient" makes the app follow the silent switch, which matters in a shop (decision 55).
    const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
    if (session) session.type = 'ambient';
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) audio ??= new Ctx();
    void audio?.resume();
  } catch {
    audio = null; // no sound on this device; nothing else changes
  }
}

/** One short, silly sound, made from a single wobbling tone. */
function playSound(name: SoundName) {
  const ctx = audio;
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.connect(gain).connect(ctx.destination);
  const f = osc.frequency;
  const level = (peak: number, end: number) => {
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(peak, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + end);
  };
  if (name === 'boing') {
    osc.type = 'sine';
    f.setValueAtTime(140, t);
    f.exponentialRampToValueAtTime(620, t + 0.12);
    f.exponentialRampToValueAtTime(180, t + 0.55);
    level(0.18, 0.6);
  } else if (name === 'pop') {
    osc.type = 'sine';
    f.setValueAtTime(900, t);
    f.exponentialRampToValueAtTime(220, t + 0.09);
    level(0.2, 0.12);
  } else if (name === 'slide') {
    osc.type = 'triangle';
    f.setValueAtTime(380, t);
    f.exponentialRampToValueAtTime(1300, t + 0.7);
    level(0.12, 0.8);
  } else {
    osc.type = 'sawtooth';
    f.setValueAtTime(320, t);
    f.linearRampToValueAtTime(240, t + 0.08);
    f.linearRampToValueAtTime(300, t + 0.16);
    f.linearRampToValueAtTime(200, t + 0.3);
    level(0.07, 0.32);
  }
  osc.start(t);
  osc.stop(t + 1);
}

// ---- Confetti ----

const CONFETTI_COLORS = ['var(--c-primary)', 'var(--c-wishlist)', 'var(--cover-1-bg)', 'var(--cover-2-bg)', 'var(--cover-3-bg)', 'var(--cover-5-bg)'];

/** True when motion is welcome: Effects on and the system not asking for less motion. */
export function motionAllowed(root: HTMLElement = document.documentElement): boolean {
  if (root.dataset.effects === 'off') return false;
  return !window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
}

/** A small burst of confetti from a point on the screen (Mark as bought). Cleans itself up after a second. */
export function confetti(x: number, y: number, doc: Document = document): void {
  if (!motionAllowed(doc.documentElement)) return;
  const layer = doc.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 28; i++) {
    const bit = doc.createElement('span');
    const angle = (Math.PI * 2 * i) / 28 + Math.random() * 0.4;
    const distance = 60 + Math.random() * 90;
    bit.style.left = `${x}px`;
    bit.style.top = `${y}px`;
    bit.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length]!;
    bit.style.setProperty('--dx', `${Math.cos(angle) * distance}px`);
    bit.style.setProperty('--dy', `${Math.sin(angle) * distance - 40}px`);
    bit.style.setProperty('--spin', `${Math.round(Math.random() * 720 - 360)}deg`);
    layer.append(bit);
  }
  doc.body.append(layer);
  setTimeout(() => layer.remove(), 1100);
}
