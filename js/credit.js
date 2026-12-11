// ตัวอักษร 3D "Presented by IT-KDC" ลอยใต้บอร์ด
import * as THREE from 'three';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { snowCapPlane } from './snow.js';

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

// หิมะเกาะบนตัวอักษร: วาดรูปทรงตัวอักษรจากฟอนต์เดียวกันลง canvas แล้วสร้างหิมะตามขอบบน
const PX = 6000; // พิกเซลต่อหน่วย
function textSnowCap(font, text, size, depth, ratio) {
  const shapes = font.generateShapes(text, size);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  const outlines = shapes.map((sh) => {
    const pts = sh.getPoints(12);
    pts.forEach((p) => { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); });
    return [pts, ...sh.holes.map((h) => h.getPoints(12))];
  });
  const m = size * 0.05; // เผื่อขอบมน (bevel) ของตัวอักษร 3D
  minX -= m; minY -= m; maxX += m; maxY += m;
  const c = document.createElement('canvas');
  c.width = Math.ceil((maxX - minX) * PX);
  c.height = Math.ceil((maxY - minY) * PX);
  const ctx = c.getContext('2d');
  ctx.setTransform(PX, 0, 0, -PX, -minX * PX, maxY * PX);
  ctx.lineWidth = m * 2;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const rings of outlines) for (const pts of rings) {
    pts.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
    ctx.closePath();
  }
  ctx.fill('evenodd');
  ctx.stroke();
  const cap = snowCapPlane(c, maxX - minX, maxY - minY, ratio);
  const holder = new THREE.Group();
  holder.position.set((minX + maxX) / 2, (minY + maxY) / 2, 0);
  // ซ้อนหิมะ 3 ชั้นตามความหนาตัวอักษร (หน้า กลาง หลัง) ให้ดูเหมือนหิมะคลุมด้านบนของตัวอักษร 3D
  // clone ใช้ material ร่วมกัน จึงสะสมพร้อมกันทุกชั้น
  for (const z of [depth * 1.35 + 0.001, depth * 0.5, -depth * 0.35 - 0.001]) {
    const layer = cap.clone();
    layer.position.z = z;
    holder.add(layer);
  }
  return { holder, grow: cap.userData.grow };
}

export async function makeCredit(aspect) {
  const [fontSmall, fontBig] = await Promise.all([
    loadFont('assets/fonts/K2D-SemiBold.ttf'),
    loadFont('assets/fonts/K2D-ExtraBold.ttf'),
  ]);
  const small = textMesh(fontSmall, 'Presented by', 0.026, 0.007, '#FFFFFF', '#B9C8BF');
  const big = textMesh(fontBig, 'IT-KDC', 0.075, 0.02, IT_BLUE, '#0D3A8F');
  const caps = [
    textSnowCap(fontSmall, 'Presented by', 0.026, 0.007, 0.014),
    textSnowCap(fontBig, 'IT-KDC', 0.075, 0.02, 0.022),
  ];
  small.add(caps[0].holder);
  big.add(caps[1].holder);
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

  group.userData.update = (since, t, snowDepth = 0) => {
    caps.forEach((c) => (c.grow.value = snowDepth));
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
