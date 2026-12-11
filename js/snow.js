// ธีมคริสต์มาส: หิมะเกาะขอบบนของภาพ + หิมะตก
import * as THREE from 'three';

// สุ่มแบบลื่นๆ (ผลรวมคลื่น sine) สำหรับทำขอบหิมะเป็นก้อนๆ
function smoothNoise() {
  const p = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
  return (x) => 0.5 + 0.25 * Math.sin(x * 0.9 + p[0]) + 0.15 * Math.sin(x * 2.3 + p[1]) + 0.1 * Math.sin(x * 5.1 + p[2]);
}

/**
 * วาดหิมะที่เกาะตามขอบบนของรูปทรง (หาจาก alpha ของภาพ)
 * คืน canvas ขนาด (กว้างเท่าภาพ, สูง = ภาพ + padTop) ที่ส่วนบนเผื่อไว้ให้หิมะพูนเกินขอบภาพ
 * และ grow = แผนที่การสะสม: ค่าเทาของแต่ละพิกเซล = ความหนาหิมะ (0–1) ที่ต้องสะสมถึงก่อนพิกเซลนั้นจะปรากฏ
 */
export function snowCapCanvas(img, thicknessRatio = 0.04) {
  const W = img.width, H = img.height;
  const src = document.createElement('canvas');
  src.width = W; src.height = H;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  sctx.drawImage(img, 0, 0);
  const alpha = sctx.getImageData(0, 0, W, H).data;

  const th = Math.max(7, Math.min(40, W * thicknessRatio)); // ความหนาหิมะ (px)
  const padTop = Math.ceil(th * 1.4);
  // ขอบบนของแต่ละคอลัมน์
  const top = new Float32Array(W).fill(-1);
  for (let x = 0; x < W; x++) {
    for (let y = 0; y < H; y++) {
      if (alpha[(y * W + x) * 4 + 3] > 140) { top[x] = y; break; }
    }
  }
  // หิมะเกาะเฉพาะผิวที่ค่อนข้างราบ: ตัดช่วงที่ชันมาก (ขอบข้าง) ออก
  const slope = (x) => Math.abs(top[Math.min(W - 1, x + 3)] - top[Math.max(0, x - 3)]) / 6;

  const c = document.createElement('canvas');
  c.width = W; c.height = H + padTop;
  const ctx = c.getContext('2d');
  const noise = smoothNoise();
  const scale = 18 / W;

  // แบ่งเป็นช่วงต่อเนื่องที่มีขอบบนและไม่ชัน
  const segments = [];
  let cur = null;
  for (let x = 0; x < W; x++) {
    const ok = top[x] >= 0 && slope(x) < 1.6;
    if (ok) { if (!cur) segments.push((cur = [])); cur.push(x); } else cur = null;
  }

  const drawBand = (color, dy, shrink, bottom = 0.3, g = ctx) => {
    g.fillStyle = color;
    for (const seg of segments) {
      if (seg.length < 4) continue;
      const n = seg.length;
      g.beginPath();
      seg.forEach((x, i) => {
        const taper = Math.min(1, i / 6, (n - 1 - i) / 6); // ปลายเรียวลง
        const up = th * (0.55 + 0.6 * noise(x * scale)) * taper * shrink;
        const yy = top[x] + padTop - up + dy;
        i ? g.lineTo(x, yy) : g.moveTo(x, yy);
      });
      for (let i = n - 1; i >= 0; i--) {
        const x = seg[i];
        const taper = Math.min(1, i / 6, (n - 1 - i) / 6);
        g.lineTo(x, top[x] + padTop + th * bottom * taper + dy);
      }
      g.closePath();
      g.fill();
    }
  };
  // เงาฟ้าใต้ก้อนหิมะ แยกหิมะออกจากขอบขาวของสติกเกอร์
  drawBand('rgba(90,140,190,0.55)', th * 0.22, 1);
  drawBand('#DCEBF7', th * 0.08, 1);
  drawBand('#FFFFFF', -th * 0.04, 0.82);

  // แผนที่การสะสม: วาดชั้นหนาสุด (ค่า 1) ก่อน แล้วชั้นบางลงเรื่อยๆ ด้วยค่าที่น้อยลง (darken = เก็บค่าน้อยสุด)
  const gc = document.createElement('canvas');
  gc.width = W; gc.height = H + padTop;
  const gx = gc.getContext('2d');
  gx.fillStyle = '#fff';
  gx.fillRect(0, 0, W, H + padTop);
  gx.globalCompositeOperation = 'darken';
  const STEPS = 16;
  for (let i = STEPS; i >= 1; i--) {
    const v = Math.round((i / STEPS) * 250);
    drawBand(`rgb(${v},${v},${v})`, 0, i / STEPS, 0.55, gx);
  }

  // ย้อยเล็กน้อย + ประกายเกล็ดหิมะ (ย้อยจะโผล่เมื่อหิมะหนาแล้ว)
  gx.fillStyle = 'rgb(215,215,215)';
  for (const seg of segments) {
    if (seg.length < 30) continue;
    const drips = Math.floor(seg.length / 60);
    for (let k = 0; k < drips; k++) {
      const x = seg[Math.floor(Math.random() * (seg.length - 20)) + 10];
      const y = top[x] + padTop + th * 0.25;
      const r = th * (0.22 + Math.random() * 0.18);
      ctx.fillStyle = '#FFFFFF';
      for (const g of [ctx, gx]) {
        g.beginPath();
        g.ellipse(x, y + r * 0.6, r, r * 1.4, 0, 0, Math.PI * 2);
        g.fill();
      }
    }
    for (let k = 0; k < seg.length / 12; k++) {
      const x = seg[Math.floor(Math.random() * seg.length)];
      const y = top[x] + padTop - th * Math.random() * 0.8;
      ctx.fillStyle = `rgba(200,230,255,${0.5 + Math.random() * 0.5})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
  }
  return { canvas: c, grow: gc, padTop };
}

function srgbTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// หิมะเกาะขอบบน: mesh.userData.grow.value (0–1) = ความหนาที่สะสมแล้ว
export function snowCapPlane(img, w, h, ratio) {
  const { canvas, grow, padTop } = snowCapCanvas(img, ratio);
  const hc = (h * canvas.height) / img.height;
  const growTex = new THREE.CanvasTexture(grow); // ค่าดิบ ไม่แปลงสี
  const uGrow = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({
    map: srgbTexture(canvas), alphaMap: growTex, transparent: true, depthWrite: false,
  });
  // ใช้ alphaMap เป็น "เกณฑ์": พิกเซลจะปรากฏเมื่อ uGrow สะสมถึงค่าของมัน
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGrow = uGrow;
    shader.fragmentShader = 'uniform float uGrow;\n' + shader.fragmentShader.replace(
      '#include <alphamap_fragment>',
      'float thr = texture2D( alphaMap, vAlphaMapUv ).g; diffuseColor.a *= smoothstep( thr - 0.05, thr, uGrow );'
    );
  };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, hc), mat);
  mesh.position.y = h / 2 + (h * padTop) / img.height - hc / 2;
  mesh.renderOrder = 3;
  mesh.userData.grow = uGrow;
  return mesh;
}

/** หิมะตกด้านหน้าบอร์ด (พิกัดของบอร์ด: กว้าง 1 หน่วย) */
export function makeSnowfall(aspect) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  // ขอบเทาฟ้าจางๆ ให้เกล็ดหิมะยังมองเห็นได้เมื่อตกผ่านส่วนสีขาวของบอร์ด
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.5, 'rgba(250,253,255,0.95)');
  g.addColorStop(0.68, 'rgba(120,150,185,0.45)');
  g.addColorStop(1, 'rgba(120,150,185,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);

  const group = new THREE.Group();
  const layers = [
    { count: 320, size: 0.016, zMin: 0.005, zMax: 0.12 },
    { count: 110, size: 0.03, zMin: 0.1, zMax: 0.3 },
  ];
  const top = aspect / 2 + 0.12, bottom = -aspect / 2 - 0.05, span = top - bottom;
  const sets = layers.map((L) => {
    const pos = new Float32Array(L.count * 3);
    const seeds = Array.from({ length: L.count }, () => ({
      x: (Math.random() - 0.5) * 1.15, y: Math.random(), z: L.zMin + Math.random() * (L.zMax - L.zMin),
      v: 0.05 + Math.random() * 0.06, w: Math.random() * 6,
    }));
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.PointsMaterial({ size: L.size, map: tex, transparent: true, depthWrite: false, opacity: 0 });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    pts.renderOrder = 5;
    group.add(pts);
    return { pos, seeds, geo, mat, size: L.size };
  });

  group.userData.update = (t, opacity) => {
    // ขนาดจุดของ three.js ไม่คูณสเกลของ group: MindAR ใช้หน่วยใหญ่มาก ต้องคูณเอง ไม่งั้นเกล็ดเล็กจนมองไม่เห็น
    const worldScale = group.matrixWorld.getMaxScaleOnAxis();
    for (const s of sets) {
      s.mat.opacity = opacity;
      s.mat.size = s.size * worldScale;
      s.seeds.forEach((f, i) => {
        const k = (f.y + t * f.v / span) % 1; // 0 = บนสุด, 1 = ล่างสุด
        s.pos[i * 3] = f.x + Math.sin(t * 0.8 + f.w) * 0.02;
        s.pos[i * 3 + 1] = top - k * span;
        s.pos[i * 3 + 2] = f.z;
      });
      s.geo.attributes.position.needsUpdate = true;
    }
  };
  return group;
}
