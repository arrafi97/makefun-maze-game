// All sound is synthesised with WebAudio — no audio files, no network.
// A soft bamboo knock for steps, a glass chime for shards, a low gong for
// the gate, crickets and a night breeze underneath. Created lazily on the
// first user gesture so browsers never block it.
let ctx = null;
let master = null;
let muted = false;
let cricketTimer = 0;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startBreeze();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export const isMuted = () => muted;

function tone(freq, { type = 'sine', dur = 0.2, gain = 0.15, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  env.gain.setValueAtTime(0, t0);
  env.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(env).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.08, gain = 0.06, freq = 900, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const env = ctx.createGain();
  env.gain.value = gain;
  src.connect(filter).connect(env).connect(master);
  src.start(t0);
}

// Looping filtered noise, swelling slowly: wind in the bamboo.
function startBreeze() {
  const len = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    last = last * 0.98 + (Math.random() * 2 - 1) * 0.02;
    data[i] = last * 3;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 420;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(filter).connect(gain).connect(master);
  src.start();
  lfo.start();
}

// Called once per frame; schedules an occasional cricket chirp.
export function ambientTick(dt) {
  if (!ctx || muted) return;
  cricketTimer -= dt;
  if (cricketTimer > 0) return;
  cricketTimer = 1.6 + Math.random() * 3.4;
  const base = 4200 + Math.random() * 600;
  for (let i = 0; i < 3; i++) {
    tone(base, { type: 'sine', dur: 0.05, gain: 0.012, delay: i * 0.09 });
  }
}

export const sfx = {
  step() { noiseBurst({ dur: 0.05, gain: 0.035, freq: 700 + Math.random() * 300 }); },
  bump() { tone(140, { type: 'triangle', dur: 0.09, gain: 0.08, slide: -40 }); },
  shard(n) {
    const notes = [880, 1108.7, 1318.5];
    tone(notes[Math.min(n, 2)], { dur: 0.5, gain: 0.16 });
    tone(notes[Math.min(n, 2)] * 2, { dur: 0.35, gain: 0.05 });
  },
  firefly() { tone(1568, { dur: 0.18, gain: 0.07 }); tone(2093, { dur: 0.22, gain: 0.05, delay: 0.06 }); },
  oil() { tone(523.3, { type: 'triangle', dur: 0.2, gain: 0.1 }); tone(784, { type: 'triangle', dur: 0.25, gain: 0.1, delay: 0.08 }); },
  flare() { noiseBurst({ dur: 0.35, gain: 0.12, freq: 2400 }); tone(1174.7, { dur: 0.4, gain: 0.08, slide: 600 }); },
  noOil() { tone(220, { type: 'square', dur: 0.08, gain: 0.04 }); },
  wraithHit() { tone(392, { type: 'sawtooth', dur: 0.45, gain: 0.09, slide: -220 }); noiseBurst({ dur: 0.3, gain: 0.08, freq: 500 }); },
  gateOpen() {
    tone(196, { dur: 1.4, gain: 0.2 });
    tone(294, { dur: 1.2, gain: 0.12, delay: 0.05 });
    tone(587.3, { dur: 0.9, gain: 0.08, delay: 0.12 });
  },
  locked() { tone(174.6, { type: 'triangle', dur: 0.25, gain: 0.1 }); tone(164.8, { type: 'triangle', dur: 0.3, gain: 0.1, delay: 0.12 }); },
  win() {
    [523.3, 659.3, 784, 1046.5].forEach((f, i) => tone(f, { dur: 0.55, gain: 0.13, delay: i * 0.13 }));
    tone(1318.5, { dur: 0.9, gain: 0.1, delay: 0.55 });
  },
  click() { tone(740, { type: 'triangle', dur: 0.06, gain: 0.06 }); },
};
