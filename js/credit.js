// ตัวอักษร 3D "Presented by IT-KDC" ลอยใต้บอร์ด
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

// ฟอนต์ K2D (Google Fonts, SIL OFL — ดู assets/fonts/OFL.txt)
const loadFont = async (url) => new Font(await new TTFLoader().loadAsync(url));
const IT_BLUE = '#1F63D8';

function textMesh(font, text, size, depth, front, side) {
  const geo = new TextGeometry(text, {
    font, size, height: depth, curveSegments: 6,
    bevelEnabled: true, bevelThickness: depth * 0.35, bevelSize: size * 0.045, bevelSegments: 4,
  });
  geo.computeBoundingBox();
  const mats = [
    new THREE.MeshStandardMaterial({ color: front, roughness: 0.3, metalness: 0.15 }),
    new THREE.MeshStandardMaterial({ color: side, roughness: 0.45, metalness: 0.1 }),
  ];
  const mesh = new THREE.Mesh(geo, mats);
  mesh.userData.width = geo.boundingBox.max.x - geo.boundingBox.min.x;
  return mesh;
}

// หิมะเกาะบนตัวอักษร: ก้อนหิมะ 3D (ทรงรี) วางเรียงตามขอบบนของตัวอักษร คลุมเต็มความหนา
// หาขอบบนโดยวาดรูปทรงตัวอักษรจากฟอนต์เดียวกันลง canvas แล้วอ่านพิกเซลบนสุดของแต่ละคอลัมน์
const PX = 3000; // พิกเซลต่อหน่วย
const snowMat = new THREE.MeshStandardMaterial({ color: '#FFFFFF', roughness: 0.85, emissive: '#C9DDF2', emissiveIntensity: 0.25 });
const lumpGeo = new THREE.SphereGeometry(1, 14, 10);

function textSnowLumps(font, text, size, depth) {
  const shapes = font.generateShapes(text, size);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const outlines = shapes.map((sh) => {
    const pts = sh.getPoints(12);
    pts.forEach((p) => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
    return [pts, ...sh.holes.map((h) => h.getPoints(12))];
  });
  const c = document.createElement('canvas');
  const W = Math.ceil((maxX - minX) * PX), H = Math.ceil((maxY - minY) * PX);
  c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.setTransform(PX, 0, 0, -PX, -minX * PX, maxY * PX);
  ctx.beginPath();
  for (const rings of outlines) for (const pts of rings) {
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }
  ctx.fill('evenodd');
  const alpha = ctx.getImageData(0, 0, W, H).data;
  const top = new Int32Array(W).fill(-1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) if (alpha[(y * W + x) * 4 + 3] > 128) { top[x] = y; break; }
  }

  // วางก้อนหิมะตามขอบบนที่ค่อนข้างราบ
  const lumps = [];
  const rx0 = size * 0.11, ry0 = size * 0.095;
  const step = Math.max(2, Math.round(rx0 * 0.75 * PX));
  const bevel = size * 0.045;
  for (let x = 0; x < W; x += step) {
    const a = top[Math.max(0, x - step)], b = top[x], d = top[Math.min(W - 1, x + step)];
    if (b < 0 || a < 0 || d < 0) continue;
    if (Math.abs(a - d) / (2 * step) > 0.9) continue; // ชันเกินไป หิมะไม่เกาะ
    const ux = minX + x / PX, uy = maxY - b / PX + bevel * 0.5 + ry0 * 0.3;
    for (let k = 0; k < 2; k++) {
      lumps.push({
        x: ux + (Math.random() - 0.5) * rx0 * 0.6,
        y: uy + (k ? ry0 * 0.45 : 0),
        z: depth * 0.5 + (k ? (Math.random() - 0.5) * depth * 0.6 : 0),
        rx: rx0 * (k ? 0.55 : 0.85 + Math.random() * 0.35),
        ry: ry0 * (k ? 0.6 : 0.75 + Math.random() * 0.5),
        rz: k ? depth * 0.55 : depth * 0.95,
        thr: k ? 0.35 + Math.random() * 0.5 : Math.random() * 0.35, // ก้อนบนโผล่ทีหลัง
      });
    }
  }
  const mesh = new THREE.InstancedMesh(lumpGeo, snowMat, lumps.length);
  mesh.frustumCulled = false; // ขอบเขตของ instance ไม่ได้คำนวณจาก geometry ทรงกลมหน่วย
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), pos = new THREE.Vector3(), sc = new THREE.Vector3();
  const setGrow = (g) => {
    lumps.forEach((l, i) => {
      const s = Math.min(Math.max((g - l.thr) / 0.4, 0), 1);
      pos.set(l.x, l.y - l.ry * (1 - s) * 0.8, l.z);
      sc.set(l.rx * (0.5 + 0.5 * s), Math.max(l.ry * s, 1e-5), l.rz * (0.6 + 0.4 * s));
      mesh.setMatrixAt(i, m.compose(pos, q, sc));
    });
    mesh.instanceMatrix.needsUpdate = true;
  };
  setGrow(0);
  return { mesh, setGrow };
}

export async function makeCredit(aspect) {
  const [fontSmall, fontBig] = await Promise.all([
    loadFont('assets/fonts/K2D-SemiBold.ttf'),
    loadFont('assets/fonts/K2D-ExtraBold.ttf'),
  ]);
  const small = textMesh(fontSmall, 'Presented by', 0.026, 0.007, '#FFFFFF', '#B9C8BF');
  const big = textMesh(fontBig, 'IT-KDC', 0.075, 0.02, IT_BLUE, '#0D3A8F');
  const caps = [
    textSnowLumps(fontSmall, 'Presented by', 0.026, 0.007),
    textSnowLumps(fontBig, 'IT-KDC', 0.075, 0.02),
  ];
  small.add(caps[0].mesh);
  big.add(caps[1].mesh);
  const gap = 0.02;
  const total = small.userData.width + gap + big.userData.width;
  small.position.x = -total / 2;
  big.position.x = -total / 2 + small.userData.width + gap;

  const text = new THREE.Group();
  text.add(small, big);
  text.position.y = -0.037; // จัดกลางแนวตั้งของตัวใหญ่

  // แสงเฉพาะตัวอักษร: ไฟหลัก + ไฟวาบที่กวาดผ่านเป็นระยะ
  const hemi = new THREE.HemisphereLight(0xffffff, 0x2b5a3a, 1.5);
  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.position.set(-0.3, 0.6, 1);
  // distance 0 / decay 0: ไม่อิงหน่วยของโลก (MindAR ใช้หน่วยใหญ่มาก ไฟที่มีระยะจะส่องไม่ถึง)
  const glint = new THREE.PointLight(0xfff1c2, 0, 0, 0);

  const lift = new THREE.Group();
  lift.add(text, glint);
  const group = new THREE.Group();
  group.add(hemi, key, lift);
  group.position.set(0, -aspect / 2 - 0.085, 0);
  group.rotation.x = -0.25; // เอนหาผู้ชมเล็กน้อย

  let lastDepth = 0;
  group.userData.update = (since, t, snowDepth = 0) => {
    if (snowDepth !== lastDepth) caps.forEach((c) => c.setGrow(snowDepth));
    lastDepth = snowDepth;
    const k = since < 0 ? 0 : Math.min(Math.max((since - 1.6) / 0.8, 0), 1);
    const e = 1 + 2.70158 * Math.pow(k - 1, 3) + 1.70158 * Math.pow(k - 1, 2); // easeOutBack
    lift.visible = k > 0;
    lift.scale.setScalar(Math.max(e, 0.001));
    lift.position.z = 0.04 * e + Math.sin(t * 1.4) * 0.005;
    lift.rotation.y = Math.sin(t * 0.7) * 0.08;
    // ไฟวาบกวาดจากซ้ายไปขวาทุก 4 วินาที
    const p = (t % 4) / 1.4;
    glint.intensity = p < 1 ? Math.sin(p * Math.PI) * 1.4 : 0;
    glint.position.set(-total / 2 + p * total, 0.02, 0.06);
  };
  return group;
}
