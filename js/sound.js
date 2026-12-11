// เสียงทั้งหมดสร้างด้วย Web Audio (ไม่มีไฟล์เสียง): เอฟเฟกต์ + เพลง Jingle Bells (public domain) แบบกล่องดนตรี
let ctx = null;
let master = null;
let musicBus = null;
let muted = localStorage.getItem('hse-ar-muted') === '1';
let musicTimer = null;

const listeners = new Set();
export const isMuted = () => muted;
export const onMuteChange = (fn) => listeners.add(fn);

/** ต้องเรียกจากการกดปุ่มของผู้ใช้ (เบราว์เซอร์อนุญาตเสียงหลังผู้ใช้แตะเท่านั้น) */
export function initAudio() {
  if (ctx) { ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 1;
  const comp = ctx.createDynamicsCompressor();
  master.connect(comp).connect(ctx.destination);
  musicBus = ctx.createGain();
  musicBus.gain.value = 0.16;
  musicBus.connect(master);
}

export function setMuted(m) {
  muted = m;
  localStorage.setItem('hse-ar-muted', m ? '1' : '0');
  if (master) master.gain.setTargetAtTime(m ? 0 : 1, ctx.currentTime, 0.05);
  listeners.forEach((fn) => fn(m));
}

// ---------- เครื่องมือสร้างเสียง ----------
function tone(freq, start, dur, { type = 'sine', gain = 0.3, attack = 0.005, to = master, glide = null } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, start);
  if (glide) o.frequency.exponentialRampToValueAtTime(glide, start + dur);
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  o.connect(g).connect(to);
  o.start(start);
  o.stop(start + dur + 0.05);
}

let noiseBuf = null;
function noise(start, dur, { gain = 0.2, freq = 4000, q = 1, type = 'bandpass', to = master, sweepTo = null } = {}) {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.setValueAtTime(freq, start);
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, start + dur);
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
  src.connect(f).connect(g).connect(to);
  src.start(start, Math.random() * 0.5);
  src.stop(start + dur + 0.05);
}

// เสียงระฆัง: ความถี่หลัก + ฮาร์มอนิกแบบระฆัง
function bell(freq, start, dur = 1.2, gain = 0.25, to = master) {
  tone(freq, start, dur, { gain, to });
  tone(freq * 2, start, dur * 0.6, { gain: gain * 0.35, to });
  tone(freq * 3.01, start, dur * 0.35, { gain: gain * 0.15, to });
}

const ready = () => ctx && ctx.state === 'running';

// ---------- เอฟเฟกต์ ----------
export function sfxPop(i = 0) {
  if (!ready()) return;
  const t = ctx.currentTime;
  const f = 520 + (i % 6) * 70;
  tone(f, t, 0.16, { gain: 0.22, glide: f * 1.9 });
  noise(t, 0.05, { gain: 0.05, freq: 2500 });
}

export function sfxChime() {
  if (!ready()) return;
  const t = ctx.currentTime;
  bell(1318.5, t, 0.9, 0.16); // E6
  bell(1975.5, t + 0.07, 0.9, 0.12); // B6
}

export function sfxWhoosh(reverse = false) {
  if (!ready()) return;
  const t = ctx.currentTime;
  noise(t, 0.55, { gain: 0.18, freq: reverse ? 3000 : 400, sweepTo: reverse ? 300 : 3200, q: 0.8 });
  if (!reverse) [1046.5, 1318.5, 1568, 2093].forEach((f, k) => bell(f, t + 0.12 + k * 0.06, 0.8, 0.08));
}

export function sfxTick() {
  if (!ready()) return;
  tone(1800, ctx.currentTime, 0.05, { gain: 0.06, type: 'triangle' });
}

export function sfxShutter() {
  if (!ready()) return;
  const t = ctx.currentTime;
  noise(t, 0.05, { gain: 0.35, freq: 3000, q: 0.6 });
  noise(t + 0.09, 0.07, { gain: 0.25, freq: 2000, q: 0.6 });
}

export function sfxSparkle() {
  if (!ready()) return;
  const t = ctx.currentTime;
  [2093, 2637, 3136, 4186].forEach((f, k) => bell(f, t + k * 0.05, 0.6, 0.05));
}

// ---------- เพลงพื้นหลัง: Jingle Bells (James Lord Pierpont, 1857 — public domain) ----------
const N = { C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, C3: 130.81, F3: 174.61, G3: 196 };
const chorusA = [['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['E4', 1], ['E4', 2], ['E4', 1], ['G4', 1], ['C4', 1.5], ['D4', 0.5], ['E4', 4],
  ['F4', 1], ['F4', 1], ['F4', 1.5], ['F4', 0.5], ['F4', 1], ['E4', 1], ['E4', 1], ['E4', 0.5], ['E4', 0.5]];
const MELODY = [
  ...chorusA, ['E4', 1], ['D4', 1], ['D4', 1], ['E4', 1], ['D4', 2], ['G4', 2],
  ...chorusA, ['G4', 1], ['G4', 1], ['F4', 1], ['D4', 1], ['C4', 4],
];
const BASS = ['C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'G3', 'C3', 'C3', 'C3', 'C3', 'F3', 'C3', 'G3', 'C3']; // 1 ตัวต่อห้อง (4 จังหวะ)
const BEAT = 0.4; // วินาทีต่อจังหวะ

function scheduleLoop(start) {
  let t = start;
  for (const [n, b] of MELODY) {
    bell(N[n] * 2, t, Math.min(b * BEAT * 2, 1.6), 0.3, musicBus); // กล่องดนตรี (สูงขึ้นหนึ่งคู่แปด)
    t += b * BEAT;
  }
  BASS.forEach((n, i) => tone(N[n], start + i * 4 * BEAT, 4 * BEAT * 0.9, { gain: 0.12, type: 'triangle', to: musicBus, attack: 0.02 }));
  // กระดิ่งเลื่อนเบาๆ ทุกจังหวะ
  for (let i = 0; i < 64; i++) noise(start + i * BEAT, 0.09, { gain: i % 2 ? 0.025 : 0.04, freq: 7000, q: 2, to: musicBus });
  return t;
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  let next = ctx.currentTime + 0.3;
  next = scheduleLoop(next);
  // ตั้งเวลาเล่นรอบถัดไปก่อนจบรอบนี้เล็กน้อย
  musicTimer = setInterval(() => {
    if (next - ctx.currentTime < 3) next = scheduleLoop(next + BEAT);
  }, 1000);
}
