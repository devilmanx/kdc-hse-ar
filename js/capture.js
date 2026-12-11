// ถ่ายรูป AR: รวมภาพกล้อง (video) + ภาพ 3D (canvas ของ three.js) + ลายน้ำ เป็นไฟล์ JPG
const $ = (id) => document.getElementById(id);
let logo = null;

function drawCover(ctx, el, box, dpr) {
  const r = el.getBoundingClientRect();
  ctx.drawImage(el, (r.left - box.left) * dpr, (r.top - box.top) * dpr, r.width * dpr, r.height * dpr);
}

function watermark(ctx, W, H, dpr) {
  const pad = 14 * dpr;
  const g = ctx.createLinearGradient(0, H - 90 * dpr, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, H - 90 * dpr, W, 90 * dpr);
  let x = pad;
  if (logo?.complete && logo.naturalWidth) {
    const h = 40 * dpr, w = (logo.naturalWidth / logo.naturalHeight) * h;
    ctx.drawImage(logo, x, H - pad - h, w, h);
    x += w + 10 * dpr;
  }
  ctx.fillStyle = '#fff';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `600 ${15 * dpr}px Kanit, sans-serif`;
  ctx.fillText('KDC · Augmented Reality', x, H - pad - 30 * dpr);
  ctx.fillStyle = '#FFE7A3';
  ctx.font = `500 ${12 * dpr}px Kanit, sans-serif`;
  ctx.fillText('❄ Merry Christmas & Happy New Year ❄', x, H - pad - 15 * dpr);
  ctx.font = `600 ${12 * dpr}px K2D, Kanit, sans-serif`;
  ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText('by ', x, H - pad);
  const bx = x + ctx.measureText('by ').width;
  ctx.font = `800 ${14 * dpr}px K2D, Kanit, sans-serif`;
  ctx.fillStyle = '#5B9BFF';
  ctx.fillText('IT-KDC', bx, H - pad);
}

/**
 * ต้องเรียกทันทีหลัง renderer.render() ในเฟรมเดียวกัน (ภาพใน WebGL canvas จะถูกล้างหลังแสดงผล)
 * คืน Promise<Blob>
 */
export function composePhoto(container, glCanvas) {
  const box = container.getBoundingClientRect();
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const W = Math.round(box.width * dpr), H = Math.round(box.height * dpr);
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d');
  ctx.fillStyle = getComputedStyle(container).backgroundColor || '#000';
  ctx.fillRect(0, 0, W, H);
  const video = container.querySelector('video');
  if (video && video.readyState >= 2) drawCover(ctx, video, box, dpr);
  drawCover(ctx, glCanvas, box, dpr);
  watermark(ctx, W, H, dpr);
  return new Promise((res) => c.toBlob(res, 'image/jpeg', 0.92));
}

// ---------- หน้าดูรูปที่ถ่าย ----------
let current = null;
export function showPhoto(blob) {
  current = blob;
  const url = URL.createObjectURL(blob);
  const img = $('photo-img');
  if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
  img.src = url;
  img.dataset.url = url;
  $('photo').classList.remove('hide');
  requestAnimationFrame(() => $('photo').classList.add('open'));
}

export function closePhoto() {
  $('photo').classList.remove('open');
  setTimeout(() => $('photo').classList.add('hide'), 400);
}

export async function sharePhoto() {
  if (!current) return;
  const name = `KDC-HSE-AR-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.jpg`;
  const file = new File([current], name, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'KDC HSE AR' });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // ผู้ใช้ยกเลิกเอง
    }
  }
  const a = document.createElement('a');
  a.href = $('photo-img').src;
  a.download = name;
  a.click();
}

export function preloadLogo() {
  logo = new Image();
  logo.src = 'assets/cutouts/hse_logo.png';
  // ฟอนต์ K2D ต้องโหลดไว้ก่อน (วาดลง canvas ตอนถ่ายทันที รอโหลดไม่ได้)
  document.fonts?.load('800 14px K2D');
  document.fonts?.load('600 12px K2D');
}
