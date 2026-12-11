// เสียงทั้งหมดสร้างด้วย Web Audio (ไม่มีไฟล์เสียง): เอฟเฟกต์ + เพลงพื้นหลังแบบผ่อนคลาย
let ctx = null;
let master = null;
let muted = localStorage.getItem('hse-ar-muted') === '1';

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
  // หยุดเสียงเมื่อสลับไปแอปอื่น
  document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()));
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

// ---------- เพลงพื้นหลังแบบผ่อนคลาย (แต่งขึ้นเอง): pad นุ่ม + เบส + โน้ตระฆังห่างๆ พร้อมเสียงก้อง ----------
const BEAT = 60 / 66; // 66 BPM
const CHORD_BEATS = 4;
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
// [โน้ตของคอร์ด, เบส, เมโลดี้ [จังหวะ, โน้ต]]
const SONG = [
  [[53, 57, 60, 64], 41, [[0, 72], [1.5, 76], [3, 77]]], // Fmaj7
  [[52, 55, 59, 62], 40, [[0.5, 74], [2, 71]]], // Em7
  [[50, 53, 57, 60], 38, [[0, 69], [1.5, 72], [3, 74]]], // Dm7
  [[48, 52, 55, 59], 36, [[1, 76], [2.5, 79]]], // Cmaj7
  [[53, 57, 60, 64], 41, [[0, 81], [1.5, 79], [3, 76]]], // Fmaj7
  [[52, 55, 59, 62], 40, [[0.5, 74], [2, 76]]], // Em7
  [[50, 53, 57, 60], 38, [[0, 77], [1.5, 76], [3, 72]]], // Dm7
  [[55, 60, 62, 65], 43, [[1, 74]]], // Gsus4
];

let musicBus = null, padIn = null, melodyIn = null, musicTimer = null;

function buildMusicGraph() {
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);
  // เสียงก้อง: impulse เป็น noise ที่ค่อยๆ จางใน 3 วินาที
  const len = ctx.sampleRate * 3;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5;
  }
  const reverb = ctx.createConvolver();
  reverb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(musicBus);
  // pad กรองเสียงแหลมออกให้นุ่ม
  padIn = ctx.createBiquadFilter();
  padIn.type = 'lowpass';
  padIn.frequency.value = 950;
  padIn.connect(musicBus);
  padIn.connect(reverb);
  // เมโลดี้ + เสียงสะท้อน (echo) ทุก 1.5 จังหวะ
  melodyIn = ctx.createGain();
  melodyIn.connect(musicBus);
  melodyIn.connect(reverb);
  const delay = ctx.createDelay(2);
  delay.delayTime.value = BEAT * 1.5;
  const fb = ctx.createGain();
  fb.gain.value = 0.3;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 2200;
  melodyIn.connect(delay).connect(echoTone).connect(fb).connect(delay);
  echoTone.connect(reverb);
  echoTone.connect(musicBus);
}

function padNote(freq, start, dur) {
  for (const det of [-7, 7]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.detune.value = det;
    g.gain.setValueAtTime(0, start);
    g.gain.linearRampToValueAtTime(0.016, start + 1.4);
    g.gain.setValueAtTime(0.016, start + dur);
    g.gain.linearRampToValueAtTime(0, start + dur + 1.6);
    o.connect(g).connect(padIn);
    o.start(start);
    o.stop(start + dur + 1.7);
  }
}

function scheduleChord([notes, bass, melody], t) {
  const dur = CHORD_BEATS * BEAT;
  notes.forEach((n) => padNote(midi(n), t, dur));
  tone(midi(bass), t, dur + 0.8, { gain: 0.07, attack: 0.25, to: padIn });
  for (const [b, n] of melody) {
    tone(midi(n), t + b * BEAT, 2.8, { gain: 0.06, attack: 0.008, to: melodyIn });
    tone(midi(n) * 2, t + b * BEAT, 1.1, { gain: 0.012, attack: 0.008, to: melodyIn });
  }
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  buildMusicGraph();
  musicBus.gain.setValueAtTime(0, ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 5); // ค่อยๆ ดังขึ้น
  let next = ctx.currentTime + 0.2;
  let i = 0;
  const tick = () => {
    while (next < ctx.currentTime + 1.5) {
      scheduleChord(SONG[i % SONG.length], next);
      next += CHORD_BEATS * BEAT;
      i++;
    }
  };
  tick();
  musicTimer = setInterval(tick, 400);
}
