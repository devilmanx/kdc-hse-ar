// ภาพจากบอร์ดที่ลอยออกมาเป็นแผ่นอะคริลิกหนา + เงา + แสงกวาด + ประกาย
import * as THREE from 'three';
import { snowCapCanvas, makeSnowfall } from './snow.js';
import { makeCredit } from './credit.js';

const THICKNESS = 0.006;
const LAYERS = 10;

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

function canvasTexture(canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// เงาฟุ้งจากรูปทรงของภาพ (ใช้ shadowBlur เพราะ ctx.filter ไม่รองรับใน Safari รุ่นเก่า)
function shadowTexture(img, pad) {
  const c = document.createElement('canvas');
  c.width = img.width + pad * 2;
  c.height = img.height + pad * 2;
  const ctx = c.getContext('2d');
  ctx.shadowColor = 'rgba(0,0,0,1)';
  ctx.shadowBlur = pad * 0.6;
  ctx.shadowOffsetX = c.width; // วาดภาพนอกกรอบ ให้เหลือเฉพาะเงา
  ctx.drawImage(img, pad - c.width, pad);
  return canvasTexture(c);
}

// รูปทรงของภาพเป็นสีขาว ใช้เป็นขอบข้างของแผ่นอะคริลิก
function silhouetteTexture(img) {
  const c = document.createElement('canvas');
  c.width = img.width;
  c.height = img.height;
  const ctx = c.getContext('2d');
  ctx.drawImage(img, 0, 0);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return canvasTexture(c);
}

// หิมะเกาะขอบบน: mesh.userData.grow.value (0–1) = ความหนาที่สะสมแล้ว
function snowCapPlane(img, w, h, ratio) {
  const { canvas, grow, padTop } = snowCapCanvas(img, ratio);
  const hc = (h * canvas.height) / img.height;
  const growTex = new THREE.CanvasTexture(grow); // ค่าดิบ ไม่แปลงสี
  const uGrow = { value: 0 };
  const mat = new THREE.MeshBasicMaterial({
    map: canvasTexture(canvas), alphaMap: growTex, transparent: true, depthWrite: false,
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

// ความหนาหิมะตามเวลาที่ส่องบอร์ดสะสม: โรยบางๆ เร็วๆ ก่อน แล้วค่อยๆ หนาจนเต็มใน ~30 วินาที
const snowDepth = (secs) => (secs <= 0 ? 0 : clamp01(secs / 2.5) * 0.18 + clamp01(secs / 30) * 0.82);

async function makePopup(def, layout) {
  const img = await loadImage(`assets/cutouts/${def.name}.png`);
  const { x, y, w, h } = layout[def.name];

  const pivot = new THREE.Group();
  pivot.position.set(x, y, 0);

  // เงาบนบอร์ด
  const pad = Math.round(Math.max(img.width, img.height) * 0.12);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(w * (1 + (2 * pad) / img.width), h * (1 + (2 * pad) / img.height)),
    new THREE.MeshBasicMaterial({ map: shadowTexture(img, pad), transparent: true, opacity: 0, depthWrite: false })
  );
  shadow.position.z = 0.0015;
  shadow.renderOrder = 1;

  // ช่องว่างบนบอร์ดตรงที่ภาพหลุดออกมา (บังภาพพิมพ์เดิม ไม่ให้เห็นซ้อนสองชั้น)
  const geo = new THREE.PlaneGeometry(w, h);
  const sil = silhouetteTexture(img);
  const socket = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ map: sil, color: '#0A1F14', transparent: true, opacity: 0, depthWrite: false })
  );
  socket.position.z = 0.001;
  socket.renderOrder = 1;
  pivot.add(socket, shadow);

  // ตัวแผ่น: หน้าเป็นภาพจริง ด้านหลังซ้อนชั้นสีขาวไล่เฉดให้ดูมีความหนา
  const lift = new THREE.Group();
  const body = new THREE.Group();
  for (let i = LAYERS; i >= 1; i--) {
    const shade = 0.78 + 0.2 * (1 - i / LAYERS);
    const layer = new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ map: sil, color: new THREE.Color(shade, shade, shade * 0.98), alphaTest: 0.5 })
    );
    layer.position.z = -(i / LAYERS) * THICKNESS;
    body.add(layer);
  }
  const face = new THREE.Mesh(
    geo,
    new THREE.MeshBasicMaterial({ map: canvasTexture(img), transparent: true, alphaTest: 0.05 })
  );
  face.renderOrder = 2;
  body.add(face);

  // หิมะเกาะขอบบน
  let cap = null;
  if (def.snow !== false) {
    cap = snowCapPlane(img, w, h, 0.075);
    cap.position.z += 0.0006;
    body.add(cap);
  }
  body.traverse((o) => (o.userData.popup = def));
  lift.add(body);
  pivot.add(lift);

  return { def, pivot, lift, body, shadow, socket, face, cap, tapAt: -10 };
}

// แสงกวาดผ่านบอร์ด + กรอบเรืองแสง ตอนเจอบอร์ด
function makeSweep(aspect) {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uT: { value: -1 }, uA: { value: 0 }, uAspect: { value: aspect } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      varying vec2 vUv; uniform float uT; uniform float uA; uniform float uAspect;
      void main(){
        float d = vUv.x + (vUv.y - 0.5) * 0.35 - uT;
        float band = exp(-d * d * 180.0);
        float ex = min(vUv.x, 1.0 - vUv.x);
        float ey = min(vUv.y, 1.0 - vUv.y) * uAspect;
        float edge = exp(-min(ex, ey) * 160.0);
        vec3 col = mix(vec3(0.55, 1.0, 0.7), vec3(1.0), band);
        // alpha ต้องเท่ากับความสว่าง: ในโหมดกล้อง canvas โปร่งใสทับวิดีโอ ถ้า alpha = 1 จะบังภาพกล้องเป็นสีดำ
        gl_FragColor = vec4(col, clamp((band * 0.65 + edge * 0.9) * uA, 0.0, 1.0));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, aspect), mat);
  mesh.position.z = 0.001;
  mesh.renderOrder = 3;
  return mesh;
}

// ประกายแสงลอยขึ้นจากบอร์ด
function makeSparkles(aspect, count = 90) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,240,180,0.8)');
  g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const pos = new Float32Array(count * 3);
  const seeds = [];
  for (let i = 0; i < count; i++) {
    seeds.push({ x: Math.random() - 0.5, y: (Math.random() - 0.5) * aspect, s: Math.random(), v: 0.03 + Math.random() * 0.05 });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    size: 0.012, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false,
    blending: THREE.AdditiveBlending, opacity: 0, color: 0xfff3c4,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.userData.update = (t) => {
    mat.size = 0.012 * points.matrixWorld.getMaxScaleOnAxis(); // ดูเหตุผลใน snow.js
    for (let i = 0; i < count; i++) {
      const s = seeds[i];
      const k = (t * s.v * 3 + s.s) % 1; // 0..1 วนซ้ำ
      pos[i * 3] = s.x + Math.sin(t + i) * 0.01;
      pos[i * 3 + 1] = s.y + k * 0.03;
      pos[i * 3 + 2] = k * 0.18;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return points;
}

const easeOutBack = (t) => 1 + 2.70158 * Math.pow(t - 1, 3) + 1.70158 * Math.pow(t - 1, 2);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const clamp01 = (v) => Math.min(Math.max(v, 0), 1);

export async function buildScene(root, popupDefs, aspect) {
  const layout = await (await fetch('js/cutouts.json')).json();
  const popups = await Promise.all(popupDefs.map((d) => makePopup(d, layout)));
  popups.forEach((p) => root.add(p.pivot));
  const sweep = makeSweep(aspect);
  const sparkles = makeSparkles(aspect);
  const snowfall = makeSnowfall(aspect);
  const boardCap = snowCapPlane(await loadImage('assets/board_mask.png'), 1, aspect, 0.016);
  boardCap.position.z = 0.0012;
  const credit = await makeCredit(aspect);
  root.add(sweep, sparkles, snowfall, boardCap, credit);

  let shownAt = null;
  let snowTime = 0; // วินาทีที่หิมะตกสะสม (ไม่รีเซ็ตเมื่อหลุดการส่อง)
  let lastT = null;
  return {
    targets: popups.map((p) => p.body),
    show(t) { shownAt = t; },
    hide() { shownAt = null; },
    tap(def, t) {
      const p = popups.find((q) => q.def === def);
      if (p) p.tapAt = t;
    },
    update(t) {
      const since = shownAt == null ? -1 : t - shownAt;
      if (since > 1.2 && lastT != null) snowTime += Math.min(t - lastT, 0.1);
      lastT = t;
      // แสงกวาด 0–1.1 วินาที แล้วเหลือกรอบเรืองแสงจางๆ
      sweep.material.uniforms.uT.value = -0.3 + clamp01(since / 1.1) * 1.6;
      sweep.material.uniforms.uA.value = since < 0 ? 0 : since < 1.1 ? 1 : 0.25 + 0.15 * Math.sin(t * 2);
      sparkles.material.opacity = since < 0 ? 0 : clamp01((since - 0.8) / 1) * 0.9;
      sparkles.userData.update(t);
      credit.userData.update(since, t);
      snowfall.userData.update(t, since < 0 ? 0 : clamp01((since - 0.3) / 1.5) * 0.95);
      boardCap.visible = since >= 0;
      boardCap.userData.grow.value = snowDepth(snowTime);

      for (const p of popups) {
        const k = since < 0 ? 0 : clamp01((since - 0.45 - p.def.order * 0.13) / 0.7);
        const rise = easeOutBack(k);
        const bob = Math.sin(t * 1.6 + p.def.order) * 0.006 * k;
        const z = p.def.z * rise + bob;
        p.lift.position.z = z;
        p.lift.visible = k > 0;
        p.shadow.material.opacity = 0.42 * clamp01(k * 1.5);
        p.socket.material.opacity = 0.82 * clamp01(k * 2);
        if (p.cap) p.cap.userData.grow.value = snowDepth(snowTime - p.def.order * 0.2);
        p.shadow.position.set(z * 0.18, -z * 0.28, 0.0015);
        p.shadow.scale.setScalar(1 + z * 1.6);
        // แตะ: หมุนรอบตัว 1 รอบ + เด้ง
        const tk = clamp01((t - p.tapAt) / 0.9);
        const spin = tk > 0 && tk < 1 ? easeInOut(tk) * Math.PI * 2 : 0;
        const pop = 1 + Math.sin(tk * Math.PI) * 0.15;
        p.body.scale.setScalar((0.6 + 0.4 * rise) * pop);
        p.body.rotation.y = spin + (p.def.anim === 'sway' ? Math.sin(t * 1.3) * 0.18 : Math.sin(t * 0.9 + p.def.order) * 0.06);
        p.body.rotation.x = Math.sin(t * 0.8 + p.def.order * 2) * 0.04;
      }
    },
  };
}
