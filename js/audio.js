/**
 * Tiny Web Audio synth: fan whir, creak, squeak, whoosh, thump, menu blips.
 * No samples — oscillators + noise only.
 */
let ctx = null;
let muted = false;
let whirGain = null;
let whirOsc = null;
let whirLfo = null;
let started = false;

function ac() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function isMuted() {
  return muted;
}

export function setMuted(v) {
  muted = !!v;
  try {
    localStorage.setItem("fan-spinner-mute", muted ? "1" : "0");
  } catch {
    /* ignore */
  }
  if (whirGain) whirGain.gain.value = muted ? 0 : whirLevel;
  return muted;
}

export function loadMutePref() {
  try {
    muted = localStorage.getItem("fan-spinner-mute") === "1";
  } catch {
    muted = false;
  }
  return muted;
}

export async function unlockAudio() {
  const a = ac();
  if (!a) return;
  if (a.state === "suspended") await a.resume();
  if (!started) startWhir();
}

let whirLevel = 0.04;

function noiseBuffer(a, seconds = 0.2) {
  const n = (a.sampleRate * seconds) | 0;
  const buf = a.createBuffer(1, n, a.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}

function startWhir() {
  const a = ac();
  if (!a || whirOsc) return;
  started = true;
  whirOsc = a.createOscillator();
  whirOsc.type = "sawtooth";
  whirOsc.frequency.value = 55;
  whirLfo = a.createOscillator();
  whirLfo.frequency.value = 2.2;
  const lfoGain = a.createGain();
  lfoGain.gain.value = 8;
  whirLfo.connect(lfoGain);
  lfoGain.connect(whirOsc.frequency);
  whirGain = a.createGain();
  whirGain.gain.value = muted ? 0 : whirLevel;
  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  whirOsc.connect(filter);
  filter.connect(whirGain);
  whirGain.connect(a.destination);
  whirOsc.start();
  whirLfo.start();
}

/** Call each frame: speed 0..~8 maps pitch/volume */
export function setFanSpeed(speed) {
  if (!whirOsc || !whirGain || muted) return;
  const a = ac();
  if (!a) return;
  const t = a.currentTime;
  const f = 48 + Math.min(speed, 8) * 28;
  whirOsc.frequency.setTargetAtTime(f, t, 0.08);
  whirLevel = 0.02 + Math.min(speed, 8) * 0.012;
  whirGain.gain.setTargetAtTime(whirLevel, t, 0.1);
  if (whirLfo) whirLfo.frequency.setTargetAtTime(1.6 + speed * 0.35, t, 0.1);
}

export function stopFan() {
  if (!whirGain) return;
  const a = ac();
  if (!a) return;
  whirGain.gain.setTargetAtTime(0, a.currentTime, 0.05);
}

function beep(freq, dur, type = "square", vol = 0.06, slide = 0) {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.value = freq;
  if (slide) o.frequency.linearRampToValueAtTime(freq + slide, a.currentTime + dur);
  g.gain.value = vol;
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + dur);
  o.connect(g);
  g.connect(a.destination);
  o.start();
  o.stop(a.currentTime + dur + 0.02);
}

export function blip() {
  beep(520, 0.05, "square", 0.05);
}

export function blipOk() {
  beep(660, 0.06, "square", 0.05);
  setTimeout(() => beep(880, 0.07, "square", 0.04), 50);
}

export function creak() {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "triangle";
  o.frequency.setValueAtTime(180, a.currentTime);
  o.frequency.exponentialRampToValueAtTime(90, a.currentTime + 0.18);
  g.gain.value = 0.05;
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.2);
  o.connect(g);
  g.connect(a.destination);
  o.start();
  o.stop(a.currentTime + 0.22);
}

export function squeak() {
  beep(920, 0.04, "sine", 0.035, 200);
}

export function whoosh() {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, 0.35);
  const f = a.createBiquadFilter();
  f.type = "bandpass";
  f.frequency.setValueAtTime(400, a.currentTime);
  f.frequency.exponentialRampToValueAtTime(1800, a.currentTime + 0.25);
  f.Q.value = 1.2;
  const g = a.createGain();
  g.gain.value = 0.12;
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.32);
  src.connect(f);
  f.connect(g);
  g.connect(a.destination);
  src.start();
}

export function thump() {
  if (muted) return;
  const a = ac();
  if (!a) return;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = "sine";
  o.frequency.setValueAtTime(110, a.currentTime);
  o.frequency.exponentialRampToValueAtTime(40, a.currentTime + 0.25);
  g.gain.value = 0.22;
  g.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.28);
  o.connect(g);
  g.connect(a.destination);
  o.start();
  o.stop(a.currentTime + 0.3);
  // soft noise body
  const src = a.createBufferSource();
  src.buffer = noiseBuffer(a, 0.15);
  const ng = a.createGain();
  ng.gain.value = 0.08;
  ng.gain.exponentialRampToValueAtTime(0.001, a.currentTime + 0.14);
  const lf = a.createBiquadFilter();
  lf.type = "lowpass";
  lf.frequency.value = 200;
  src.connect(lf);
  lf.connect(ng);
  ng.connect(a.destination);
  src.start();
}
