// Synthesized sound for Langit Nusantara, WebAudio only — no audio files.
// Every sound is built from oscillators at play time, so the game ships
// nothing but code. Audio starts only after a user gesture; shot mode and
// headless runs simply never unlock it.
let ctx = null;
let thruster = null;
let unlocked = false;

function ensureContext() {
  if (ctx) return ctx;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    ctx = new AudioContext();
  } catch {
    ctx = null;
  }
  return ctx;
}

/** Call from a user gesture (key or click) to allow sound. */
export function unlockAudio() {
  const c = ensureContext();
  if (!c) return;
  if (c.state === 'suspended') c.resume().catch(() => {});
  unlocked = true;
}

export function audioUnlocked() {
  return unlocked && ctx !== null && ctx.state === 'running';
}

function blip(freq, dur, type, gain, when) {
  const c = ensureContext();
  if (!c || !unlocked) return;
  const t = c.currentTime + (when || 0);
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

/** The short sonar ping when a scan starts. */
export function playScanPing() {
  blip(1180, 0.35, 'sine', 0.16);
  blip(590, 0.5, 'sine', 0.08, 0.06);
}

/** The two-note chime when a discovery lands. */
export function playDiscoveryChime() {
  blip(660, 0.4, 'triangle', 0.18);
  blip(990, 0.6, 'triangle', 0.18, 0.14);
  blip(1320, 0.7, 'sine', 0.1, 0.28);
}

/** A soft thud when a scan is interrupted. */
export function playScanLost() {
  blip(220, 0.3, 'square', 0.07);
}

/** A low fanfare for the mission summary screen. */
export function playMissionFanfare() {
  blip(523, 0.35, 'triangle', 0.16);
  blip(659, 0.35, 'triangle', 0.16, 0.16);
  blip(784, 0.6, 'triangle', 0.18, 0.32);
}

/**
 * The thruster hum: a low sawtooth through a low-pass filter whose gain
 * follows whether the ship is thrusting. Created once, then driven by
 * setThruster(on).
 */
export function setThruster(on) {
  const c = ensureContext();
  if (!c || !unlocked) return;
  if (!thruster) {
    const osc = c.createOscillator();
    const filter = c.createBiquadFilter();
    const g = c.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = 68;
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    g.gain.value = 0;
    osc.connect(filter).connect(g).connect(c.destination);
    osc.start();
    thruster = { osc, g };
  }
  const target = on ? 0.05 : 0;
  thruster.g.gain.setTargetAtTime(target, c.currentTime, 0.08);
  thruster.osc.frequency.setTargetAtTime(on ? 92 : 68, c.currentTime, 0.1);
}
