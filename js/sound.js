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
  src.loop = true; // เสียงยาวกว่า buffer (เช่นเสียงไต่ขึ้นท้ายท่อน)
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

// ---------- เพลงพื้นหลัง lo-fi (แต่งขึ้นเอง) ----------
// โครง: intro → [groove → lift → break] วนไปเรื่อยๆ ท่อนละ 8 ห้อง
const BEAT = 60 / 72; // 72 BPM
const MUSIC_VOL = 0.45; // ความดังรวมของเพลง (ให้เป็นเสียงพื้นหลัง เบากว่าเสียงเอฟเฟกต์ชัดเจน)
const BAR = 4 * BEAT;
const SWING = 0.09; // เลื่อนโน้ตจังหวะยก (x.5) ให้สวิง
const midi = (m) => 440 * 2 ** ((m - 69) / 12);
const sw = (b) => (Math.abs((b % 1) - 0.5) < 1e-6 ? b + SWING : b);

// คอร์ด: [โน้ต pad/คีย์, เบส]
const CHORDS = [
  [[53, 57, 60, 64], 41], // Fmaj7
  [[52, 55, 59, 62], 40], // Em7
  [[50, 53, 57, 60], 38], // Dm7
  [[48, 52, 55, 59], 36], // Cmaj7
  [[53, 57, 60, 64], 41], // Fmaj7
  [[52, 55, 59, 62], 40], // Em7
  [[50, 53, 57, 60], 38], // Dm7
  [[55, 60, 62, 65], 43], // Gsus4
];
// เมโลดี้แต่ละท่อน: 8 ห้อง ห้องละ [[จังหวะ, โน้ต, ความยาว(จังหวะ)]]
const MEL = {
  intro: [
    [[0, 72, 1.5], [1.5, 76, 1.5], [3, 77, 1]], [[0.5, 74, 1.5], [2, 71, 2]],
    [[0, 69, 1.5], [1.5, 72, 1.5], [3, 74, 1]], [[1, 76, 1.5], [2.5, 79, 1.5]],
    [[0, 81, 1.5], [1.5, 79, 1.5], [3, 76, 1]], [[0.5, 74, 1.5], [2, 76, 2]],
    [[0, 77, 1.5], [1.5, 76, 1.5], [3, 72, 1]], [[1, 74, 3]],
  ],
  groove: [
    [[0, 72, 1], [1, 74, 0.5], [1.5, 76, 1.5], [3, 79, 1]],
    [[0, 77, 0.5], [0.5, 76, 1], [1.5, 74, 1.5], [3.5, 71, 0.5]],
    [[0, 72, 1], [1, 74, 0.5], [1.5, 77, 1], [2.5, 76, 0.5], [3, 74, 1]],
    [[0, 76, 2.5], [3, 72, 0.5], [3.5, 74, 0.5]],
    [[0, 76, 1], [1, 79, 0.5], [1.5, 81, 1.5], [3, 79, 1]],
    [[0, 79, 0.5], [0.5, 76, 1], [1.5, 74, 1], [2.5, 76, 1.5]],
    [[0, 77, 1], [1, 76, 0.5], [1.5, 74, 1], [2.5, 72, 1.5]],
    [[0, 74, 2], [2, 72, 1], [3, 74, 1]],
  ],
  lift: [
    [[0, 81, 1], [1, 84, 1], [2, 79, 1], [3, 76, 1]],
    [[0, 79, 1.5], [1.5, 76, 0.5], [2, 74, 2]],
    [[0, 77, 1], [1, 81, 1], [2, 79, 0.5], [2.5, 77, 1.5]],
    [[0, 76, 1], [1, 79, 1], [2, 84, 2]],
    [[0, 84, 1], [1, 83, 0.5], [1.5, 81, 1], [2.5, 79, 1.5]],
    [[0, 79, 1], [1, 76, 1], [2, 74, 1], [3, 71, 1]],
    [[0, 72, 1], [1, 74, 0.5], [1.5, 77, 1], [2.5, 76, 1], [3.5, 74, 0.5]],
    [[0, 74, 2], [2, 79, 2]],
  ],
};
MEL.break = MEL.intro;
// ความสว่างของเสียง (lowpass Hz), ระดับเสียง, มีกลอง/คีย์ไหม
const SECTION = {
  intro: { cut: 1600, level: 0.75, drums: false, keys: false, mel: 0.055 },
  groove: { cut: 3200, level: 0.85, drums: true, keys: true, mel: 0.06 },
  lift: { cut: 6000, level: 1.0, drums: true, keys: true, mel: 0.065 },
  break: { cut: 700, level: 0.7, drums: false, keys: true, mel: 0.05 },
};
const sectionOf = (block) => (block === 0 ? 'intro' : ['groove', 'lift', 'break'][(block - 1) % 3]);

let musicBus = null, lofi = null, mixIn = null, padIn = null, melodyIn = null, drumIn = null, reverb = null, wow = null;
let musicTimer = null;

function buildMusicGraph() {
  musicBus = ctx.createGain();
  musicBus.gain.value = 0;
  musicBus.connect(master);
  lofi = ctx.createBiquadFilter(); // ความสว่างรวม ไล่ตามท่อน
  lofi.type = 'lowpass';
  lofi.frequency.value = SECTION.intro.cut;
  lofi.Q.value = 0.7;
  lofi.connect(musicBus);
  mixIn = ctx.createGain();
  mixIn.connect(lofi);

  const len = ctx.sampleRate * 3;
  const ir = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.5;
  }
  reverb = ctx.createConvolver();
  reverb.buffer = ir;
  const wet = ctx.createGain();
  wet.gain.value = 0.5;
  reverb.connect(wet).connect(mixIn);

  padIn = ctx.createBiquadFilter();
  padIn.type = 'lowpass';
  padIn.frequency.value = 1000;
  padIn.connect(mixIn);
  padIn.connect(reverb);

  melodyIn = ctx.createGain();
  melodyIn.connect(mixIn);
  melodyIn.connect(reverb);
  const delay = ctx.createDelay(2);
  delay.delayTime.value = BEAT * 0.75;
  const fb = ctx.createGain();
  fb.gain.value = 0.28;
  const echoTone = ctx.createBiquadFilter();
  echoTone.type = 'lowpass';
  echoTone.frequency.value = 2000;
  const echoOut = ctx.createGain();
  echoOut.gain.value = 0.5;
  melodyIn.connect(delay).connect(echoTone).connect(fb).connect(delay);
  echoTone.connect(echoOut).connect(mixIn);

  drumIn = ctx.createGain();
  drumIn.connect(mixIn);

  // เสียงสั่นเพี้ยนแบบเทปเก่า: LFO ช้าๆ ต่อเข้า detune ของโน้ต
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.35;
  wow = ctx.createGain();
  wow.gain.value = 7; // cent
  lfo.connect(wow);
  lfo.start();
}

// โน้ตดนตรี (มี wow): เสียงหลัก + ฮาร์มอนิก
function note(freq, t, dur, gain, to, { type = 'sine', attack = 0.01, release = 0.5, harm = 0 } = {}) {
  const parts = [[1, gain, type]];
  if (harm) parts.push([2, gain * harm, 'sine']);
  for (const [mul, g0, ty] of parts) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = ty;
    o.frequency.value = freq * mul;
    wow.connect(o.detune);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(g0, t + attack);
    g.gain.setTargetAtTime(g0 * 0.35, t + attack, dur * 0.45); // ค่อยๆ จางแบบคีย์บอร์ด
    g.gain.setTargetAtTime(0, t + dur, release / 3);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + dur + release + 0.1);
  }
}

function padNote(freq, t, dur, gain = 0.014) {
  for (const det of [-7, 7]) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.value = freq;
    o.detune.value = det;
    wow.connect(o.detune);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + 1.2);
    g.gain.setValueAtTime(gain, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 1.4);
    o.connect(g).connect(padIn);
    o.start(t);
    o.stop(t + dur + 1.5);
  }
}

// กลอง lo-fi เบาๆ
function kick(t, g = 0.32) { tone(115, t, 0.32, { gain: g, glide: 42, attack: 0.004, to: drumIn }); }
function snare(t, g = 0.09) {
  noise(t, 0.2, { gain: g, freq: 1700, q: 0.6, to: drumIn });
  tone(185, t, 0.1, { gain: g * 0.5, type: 'triangle', to: drumIn });
}
function hat(t, g = 0.025) { noise(t, 0.04, { gain: g, freq: 8000, type: 'highpass', q: 0.5, to: drumIn }); }
function crackle(t) {
  for (let k = 0; k < 7; k++) noise(t + Math.random() * BAR, 0.03, { gain: 0.006 + Math.random() * 0.02, freq: 3500, type: 'highpass', to: mixIn });
}

function scheduleBar(i, t) {
  const block = Math.floor(i / 8), bar = i % 8;
  const name = sectionOf(block);
  const S = SECTION[name];
  const next = sectionOf(block + 1);
  const [notes, bass] = CHORDS[bar];

  if (bar === 0) {
    // เปลี่ยนท่อน: ไล่ความสว่างและระดับเสียงแบบนุ่มนวล
    lofi.frequency.setTargetAtTime(S.cut, t, name === 'break' ? 0.6 : 1.2);
    musicBus.gain.setTargetAtTime(S.level * MUSIC_VOL, t, 1.5);
  }
  crackle(t);

  // pad
  notes.forEach((n) => padNote(midi(n), t, BAR, name === 'lift' ? 0.011 : 0.014));

  // เปียโนไฟฟ้าตีคอร์ด (จังหวะ 0 และ 2.5 แบบสวิง)
  if (S.keys) {
    const kg = name === 'break' ? 0.018 : 0.026;
    for (const [b, d] of [[0, 1.4], [sw(2.5), 1.2]]) {
      notes.forEach((n) => note(midi(n + 12), t + b * BEAT, d * BEAT, kg, padIn, { harm: 0.25, release: 0.6 }));
    }
  }

  // เบส
  if (S.drums) {
    note(midi(bass), t, 1.4 * BEAT, 0.11, padIn, { attack: 0.02, release: 0.3 });
    note(midi(bass), t + sw(2.5) * BEAT, 1.2 * BEAT, 0.09, padIn, { attack: 0.02, release: 0.3 });
    note(midi(bass + 7), t + 3.5 * BEAT + SWING * BEAT, 0.4 * BEAT, 0.06, padIn, { attack: 0.02, release: 0.2 });
  } else {
    note(midi(bass), t, BAR, 0.08, padIn, { attack: 0.3, release: 1 });
  }

  // กลอง
  if (S.drums) {
    kick(t);
    kick(t + sw(2.5) * BEAT, 0.26);
    snare(t + BEAT);
    snare(t + 3 * BEAT);
    for (let b = 0; b < 4; b += 0.5) hat(t + sw(b) * BEAT, b % 1 ? 0.018 : 0.03);
    if (bar === 7 && next !== 'break') [3.25, 3.5, 3.75].forEach((b, k) => snare(t + b * BEAT, 0.04 + k * 0.02)); // กลองส่ง
  }
  // ท้ายท่อน break: เสียงไต่ขึ้นก่อนกลองกลับมา
  if (name === 'break' && bar === 7) noise(t, BAR, { gain: 0.035, freq: 300, sweepTo: 5000, q: 1.2, to: mixIn });

  // เมโลดี้ (ท่อน break เล่นสูงขึ้นหนึ่งคู่แปด เบาๆ)
  const up = name === 'break' ? 12 : 0;
  for (const [b, n, d] of MEL[name][bar]) {
    note(midi(n + up), t + sw(b) * BEAT, d * BEAT, S.mel, melodyIn, { type: 'triangle', harm: 0.15, release: 0.8, attack: 0.008 });
  }
}

export function startMusic() {
  if (!ctx || musicTimer) return;
  buildMusicGraph();
  musicBus.gain.setValueAtTime(0, ctx.currentTime);
  musicBus.gain.linearRampToValueAtTime(SECTION.intro.level * MUSIC_VOL, ctx.currentTime + 5); // ค่อยๆ ดังขึ้น
  let next = ctx.currentTime + 0.2;
  let i = 0;
  const tick = () => {
    while (next < ctx.currentTime + 1.5) {
      scheduleBar(i, next);
      next += BAR;
      i++;
    }
  };
  tick();
  musicTimer = setInterval(tick, 400);
}
