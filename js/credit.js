// ตัวอักษร 3D "Presented by IT-KDC" ลอยใต้บอร์ด
import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';

const FONT_URL = 'https://unpkg.com/three@0.160.0/examples/fonts/helvetiker_bold.typeface.json';
const KDC_GREEN = '#2E9E3B';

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

export async function makeCredit(aspect) {
  const font = await new FontLoader().loadAsync(FONT_URL);
  const small = textMesh(font, 'Presented by', 0.02, 0.006, '#FFFFFF', '#B9C8BF');
  const big = textMesh(font, 'IT-KDC', 0.046, 0.014, KDC_GREEN, '#17602A');
  const gap = 0.016;
  const total = small.userData.width + gap + big.userData.width;
  small.position.x = -total / 2;
  big.position.x = -total / 2 + small.userData.width + gap;

  const text = new THREE.Group();
  text.add(small, big);
  text.position.y = -0.023; // จัดกลางแนวตั้งของตัวใหญ่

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
  group.position.set(0, -aspect / 2 - 0.065, 0);
  group.rotation.x = -0.25; // เอนหาผู้ชมเล็กน้อย

  group.userData.update = (since, t) => {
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
