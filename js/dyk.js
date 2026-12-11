import { sfxTick, sfxWhoosh } from './sound.js';
// แกลเลอรี "Did You Know? รู้หรือไม่" — วงล้อ 3D แบบ coverflow
import { DID_YOU_KNOW as ITEMS } from './content.js';

const root = document.getElementById('dyk');
const stage = root.querySelector('.dyk-stage');
const thumbs = root.querySelector('.dyk-thumbs');
const caption = root.querySelector('.dyk-caption');
const N = ITEMS.length;
let current = 0;
let dragX = 0; // การลากนิ้วระหว่างปัดเปลี่ยนภาพ (สัดส่วนของความกว้างการ์ด)
let isOpen = false;

// ---------- สร้าง DOM ----------
const cards = ITEMS.map((it, i) => {
  const card = document.createElement('div');
  card.className = 'dyk-card';
  card.style.setProperty('--c', it.color);
  card.innerHTML = `<div class="dyk-float"><div class="dyk-disc">
      <img src="assets/dyk/${it.img}.webp" alt="${it.title}" draggable="false" decoding="async">
      <i class="dyk-shine"></i></div></div>`;
  card.addEventListener('click', () => { if (Math.abs(offset(i)) === 1 && !moved) go(i); });
  stage.appendChild(card);
  return card;
});
const dots = ITEMS.map((it, i) => {
  const b = document.createElement('button');
  b.style.setProperty('--c', it.color);
  b.setAttribute('aria-label', it.title);
  b.innerHTML = `<img src="assets/dyk/${it.img}_thumb.webp" alt="">`;
  b.onclick = () => go(i);
  thumbs.appendChild(b);
  return b;
});

// ระยะห่างแบบวนรอบที่สั้นที่สุดจากภาพปัจจุบัน (-3..3)
function offset(i) {
  let d = (i - current + N) % N;
  if (d > N / 2) d -= N;
  return d;
}

function layout() {
  cards.forEach((card, i) => {
    const d = offset(i) + dragX;
    const a = Math.abs(d);
    card.style.transform =
      `translateX(${d * 62}%) translateZ(${-a * 260}px) rotateY(${-Math.sign(d) * Math.min(a, 1.4) * 40}deg) scale(${1 - Math.min(a, 2) * 0.08})`;
    card.style.opacity = a > 2.2 ? 0 : a > 1.2 ? 0.35 : 1 - a * 0.25;
    card.style.zIndex = String(10 - Math.round(a * 2));
    card.style.filter = `brightness(${1 - Math.min(a, 1.5) * 0.3}) saturate(${1 - Math.min(a, 1) * 0.25})`;
    card.classList.toggle('active', offset(i) === 0);
  });
  const it = ITEMS[current];
  root.style.setProperty('--glow', it.color);
  dots.forEach((b, i) => b.classList.toggle('on', i === current));
  caption.querySelector('.cat').textContent = it.cat;
  caption.querySelector('.title').textContent = it.title;
  caption.querySelector('.count').textContent = `${current + 1} / ${N}`;
}

function go(i) {
  if ((i + N) % N !== current) sfxTick();
  current = (i + N) % N;
  layout();
  // เล่นแสงวาบบนภาพใหม่ + ข้อความเลื่อนเข้า
  const shine = cards[current].querySelector('.dyk-shine');
  shine.classList.remove('run'); void shine.offsetWidth; shine.classList.add('run');
  caption.classList.remove('swap'); void caption.offsetWidth; caption.classList.add('swap');
}

// ---------- ปัดเปลี่ยนภาพ ----------
let startX = null, moved = false;
stage.addEventListener('pointerdown', (e) => {
  startX = e.clientX; moved = false;
  root.classList.add('dragging');
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener('pointermove', (e) => {
  if (startX == null) return;
  const w = cards[0].offsetWidth || 300;
  dragX = (e.clientX - startX) / (w * 0.62);
  if (Math.abs(e.clientX - startX) > 8) moved = true;
  layout();
});
const endDrag = () => {
  if (startX == null) return;
  root.classList.remove('dragging');
  const step = Math.abs(dragX) > 0.25 ? -Math.sign(dragX) * Math.max(1, Math.round(Math.abs(dragX))) : 0;
  startX = null; dragX = 0;
  step ? go(current + step) : layout();
};
stage.addEventListener('pointerup', endDrag);
stage.addEventListener('pointercancel', endDrag);

root.querySelector('.dyk-prev').onclick = () => go(current - 1);
root.querySelector('.dyk-next').onclick = () => go(current + 1);
root.querySelector('.dyk-close').onclick = () => closeDYK();
addEventListener('keydown', (e) => {
  if (!isOpen) return;
  if (e.key === 'ArrowLeft') go(current - 1);
  if (e.key === 'ArrowRight') go(current + 1);
  if (e.key === 'Escape') closeDYK();
});

// ---------- เปิด/ปิด: ภาพพุ่งออกจากสติกเกอร์บนบอร์ด แล้วบินกลับ ----------
let origin = { x: innerWidth / 2, y: innerHeight / 3 };
function flyFromOrigin(on) {
  const r = stage.getBoundingClientRect();
  const dx = origin.x - (r.left + r.width / 2);
  const dy = origin.y - (r.top + r.height / 2);
  cards.forEach((card, i) => {
    card.style.transitionDelay = on ? '0s' : `${Math.abs(offset(i)) * 0.07}s`;
    if (on) {
      card.style.transform = `translate(${dx}px, ${dy}px) scale(.12) rotate(-200deg)`;
      card.style.opacity = 0;
    }
  });
}

export function openDYK(x, y) {
  if (isOpen) return;
  isOpen = true;
  sfxWhoosh();
  if (x != null) origin = { x, y };
  root.classList.remove('hide', 'closing');
  root.classList.add('intro');
  flyFromOrigin(true);
  void root.offsetWidth;
  requestAnimationFrame(() => {
    root.classList.remove('intro');
    root.classList.add('open');
    cards.forEach((card, i) => (card.style.transitionDelay = `${0.08 + Math.abs(offset(i)) * 0.08}s`));
    layout();
    setTimeout(() => cards.forEach((c) => (c.style.transitionDelay = '0s')), 1200);
    setTimeout(() => go(current), 700);
  });
}

export function closeDYK() {
  if (!isOpen) return;
  isOpen = false;
  sfxWhoosh(true);
  root.classList.remove('open');
  root.classList.add('closing');
  const r = stage.getBoundingClientRect();
  const dx = origin.x - (r.left + r.width / 2);
  const dy = origin.y - (r.top + r.height / 2);
  cards.forEach((card, i) => {
    card.style.transitionDelay = `${Math.abs(offset(i)) * 0.05}s`;
    card.style.transform = `translate(${dx}px, ${dy}px) scale(.1) rotate(160deg)`;
    card.style.opacity = 0;
  });
  setTimeout(() => {
    root.classList.add('hide');
    root.classList.remove('closing');
    cards.forEach((c) => (c.style.transitionDelay = '0s'));
  }, 750);
}

export const dykIsOpen = () => isOpen;

// โหลดภาพล่วงหน้า ให้เปิดแล้วเห็นทันที
export function preloadDYK() {
  ITEMS.forEach((it) => { const im = new Image(); im.src = `assets/dyk/${it.img}.webp`; });
}

layout();
