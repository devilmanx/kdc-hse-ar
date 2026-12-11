import * as THREE from 'three';
import { CATEGORIES, POPUPS, BOARD_ASPECT } from './content.js';
import { buildScene } from './popups.js';
import { PoseStabilizer } from './stabilizer.js';
import { openDYK, dykIsOpen, preloadDYK } from './dyk.js';
import { initAudio, startMusic, setMuted, isMuted, sfxChime, sfxShutter } from './sound.js';
import { composePhoto, showPhoto, closePhoto, sharePhoto, preloadLogo } from './capture.js';

const PREVIEW = new URLSearchParams(location.search).has('preview');
const $ = (id) => document.getElementById(id);
const now = () => performance.now() / 1000;

// ---------- แผ่นรายละเอียด ----------
function openSheet(key) {
  const cat = CATEGORIES[key];
  const sheet = $('sheet');
  sheet.style.setProperty('--c', cat.color);
  $('sheet-head').src = `assets/cutouts/${cat.header}.png`;
  $('sheet-head').alt = cat.title;
  $('sheet-sub').textContent = cat.titleTh;
  $('sheet-list').innerHTML = cat.details
    .map(([h, d], i) => `<li style="--i:${i}"><b>${i + 1}</b><div><strong>${h}</strong><span>${d}</span></div></li>`)
    .join('');
  $('sheet-gallery').innerHTML = cat.gallery
    .map(([img, label]) => `<figure><img src="assets/cutouts/${img}.png" alt="">${label ? `<figcaption>${label}</figcaption>` : ''}</figure>`)
    .join('');
  sheet.classList.remove('open');
  void sheet.offsetWidth; // เริ่มแอนิเมชันใหม่
  sheet.classList.add('open');
  $('toast').classList.remove('show');
}
const closeSheet = () => $('sheet').classList.remove('open');
$('sheet-close').onclick = closeSheet;

let toastTimer;
function showToast() {
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 4500);
}

// ---------- แตะภาพที่ลอยอยู่ ----------
function enableTap(renderer, camera, scene3d) {
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let down = null;
  window.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
  window.addEventListener('pointerup', (e) => {
    if (dykIsOpen() || e.target.closest('#sheet, #start, #toast, #dyk, #hud, #photo')) return;
    if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 10) return; // ลาก ไม่ใช่แตะ
    const r = renderer.domElement.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(scene3d.targets, true).find((h) => h.object.userData.popup && h.object.visible);
    if (hit) {
      const def = hit.object.userData.popup;
      scene3d.tap(def, now());
      sfxChime();
      if (def.cat === 'dyk') {
        closeSheet();
        $('toast').classList.remove('show');
        setTimeout(() => openDYK(e.clientX, e.clientY), 250); // ให้เห็นสติกเกอร์หมุนก่อนแล้วค่อยเปิด
      } else openSheet(def.cat);
    } else closeSheet();
  });
}

function onFound(scene3d) {
  preloadDYK();
  startMusic();
  $('scan').classList.add('hide');
  scene3d.show(now());
  showToast();
  navigator.vibrate?.(30);
}
function onLost(scene3d) {
  $('scan').classList.remove('hide');
  scene3d.hide();
}

// ---------- AR ด้วยกล้อง (MindAR) ----------
async function startAR() {
  const { MindARThree } = await import('mindar-image-three');
  const mindar = new MindARThree({
    container: $('ar'),
    imageTargetSrc: 'assets/targets.mind',
    uiLoading: 'no',
    uiScanning: 'no',
    uiError: 'yes',
    // One-Euro filter: filterMinCF ต่ำ = นิ่งตอนถือค้าง, filterBeta = ตามทันตอนขยับ
    // (เคยตั้ง filterBeta 0.01 แล้วหน่วงจนภาพเหลื่อมจากบอร์ด)
    filterMinCF: 0.0001,
    filterBeta: 50,
  });
  const { renderer, scene, camera } = mindar;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const anchor = mindar.addAnchor(0);
  // เนื้อหาอยู่ใน group แยก ที่ตามตำแหน่ง anchor ผ่านตัวกรองลดการสั่น
  const content = new THREE.Group();
  content.visible = false;
  scene.add(content);
  const stabilizer = new PoseStabilizer(anchor.group, content);
  const scene3d = await buildScene(content, POPUPS, BOARD_ASPECT);
  anchor.onTargetFound = () => {
    stabilizer.reset();
    onFound(scene3d);
  };
  anchor.onTargetLost = () => onLost(scene3d);
  await mindar.start();
  enableTap(renderer, camera, scene3d);
  renderer.setAnimationLoop(() => {
    stabilizer.update();
    scene3d.update(now());
    renderer.render(scene, camera);
    takePending(renderer);
  });
}

// ---------- พรีวิวบนคอม (index.html?preview) ไม่ใช้กล้อง ----------
async function startPreview() {
  const { OrbitControls } = await import('three/addons/controls/OrbitControls.js');
  // canvas โปร่งใสเหมือนโหมดกล้อง (MindAR วาดทับวิดีโอ) พื้นหลังเป็นสีของ #ar
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(devicePixelRatio);
  $('ar').style.background = '#1d2421';
  renderer.setSize(innerWidth, innerHeight);
  $('ar').appendChild(renderer.domElement);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.01, 10);
  camera.position.set(0.45, -0.1, 1.0);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0, 0.04);
  controls.enableDamping = true;
  const boardTex = new THREE.TextureLoader().load('assets/target.jpg');
  boardTex.colorSpace = THREE.SRGBColorSpace;
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(1, BOARD_ASPECT), new THREE.MeshBasicMaterial({ map: boardTex })));
  const scene3d = await buildScene(scene, POPUPS, BOARD_ASPECT);
  addEventListener('resize', () => {
    renderer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
  });
  enableTap(renderer, camera, scene3d);
  renderer.setAnimationLoop(() => {
    controls.update();
    scene3d.update(now());
    renderer.render(scene, camera);
    takePending(renderer);
  });
  setTimeout(() => onFound(scene3d), 400);
}

// ---------- ถ่ายรูป + ปุ่มเสียง ----------
// ภาพใน WebGL canvas อ่านได้เฉพาะหลัง render ในเฟรมเดียวกัน จึงตั้งคำขอไว้แล้วถ่ายในลูปวาด
let pendingShot = null;
function takePending(renderer) {
  if (!pendingShot) return;
  const done = pendingShot;
  pendingShot = null;
  composePhoto($('ar'), renderer.domElement).then(done);
}
$('shutter').onclick = () => {
  if (pendingShot) return;
  closeSheet();
  $('toast').classList.remove('show');
  sfxShutter();
  navigator.vibrate?.(20);
  const flash = $('flash');
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  pendingShot = (blob) => blob && setTimeout(() => showPhoto(blob), 350);
};
$('photo-share').onclick = sharePhoto;
$('photo-close').onclick = closePhoto;
const syncMute = () => {
  $('mute').textContent = isMuted() ? '🔇' : '🔊';
  $('mute').setAttribute('aria-label', isMuted() ? 'เปิดเสียง' : 'ปิดเสียง');
};
$('mute').onclick = () => { setMuted(!isMuted()); syncMute(); };
syncMute();

$('start-btn').onclick = async () => {
  initAudio(); // ต้องเริ่มเสียงจากการแตะของผู้ใช้
  preloadLogo();
  const btn = $('start-btn');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'กำลังเปิดกล้อง...';
  try {
    await (PREVIEW ? startPreview() : startAR());
    $('start').classList.add('leave');
    $('hud').classList.remove('hide');
    setTimeout(() => $('start').classList.add('hide'), 600);
  } catch (err) {
    console.error(err);
    btn.disabled = false;
    btn.querySelector('span').textContent = 'ลองอีกครั้ง';
    $('start-error').textContent = 'เปิดกล้องไม่ได้ — กรุณาอนุญาตการใช้กล้อง และเปิดผ่านลิงก์ https';
  }
};
