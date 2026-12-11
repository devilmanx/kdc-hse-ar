// ตัวกรองตำแหน่งบอร์ดอีกชั้นหลัง MindAR: แกว่งเล็กน้อย -> หน่วงมาก (นิ่ง), ขยับเร็ว -> ตามทันที
import * as THREE from 'three';

const MIN_FOLLOW = 0.05; // สัดส่วนที่ตามต่อเฟรมเมื่อแทบไม่ขยับ (ยิ่งน้อยยิ่งนิ่ง)
const MOVE_POS = 0.1; // การเลื่อนต่อเฟรม (หน่วย = ความกว้างบอร์ด) ที่ถือว่าขยับจริง -> ตามเต็มที่
const MOVE_ANGLE = 0.2; // การหมุนต่อเฟรม (เรเดียน) ที่ถือว่าขยับจริง

/** ค่าสัดส่วนการตาม (0–1) จากขนาดการเปลี่ยนแปลงในเฟรมนี้ */
export function followAmount(posDelta, angleDelta) {
  const k = Math.min(1, Math.max(posDelta / MOVE_POS, angleDelta / MOVE_ANGLE));
  return MIN_FOLLOW + (1 - MIN_FOLLOW) * k * k;
}

export class PoseStabilizer {
  constructor(source, target) {
    this.source = source; // anchor.group ของ MindAR
    this.target = target; // group ที่ใส่เนื้อหา 3D
    this.target.matrixAutoUpdate = true;
    this.snap = true;
    this.p = new THREE.Vector3();
    this.q = new THREE.Quaternion();
    this.s = new THREE.Vector3();
  }

  reset() {
    this.snap = true; // เจอบอร์ดใหม่: กระโดดไปตำแหน่งจริงเลย ไม่ค่อยๆ ไหลมา
  }

  update() {
    const { source, target } = this;
    target.visible = source.visible;
    if (!source.visible) return;
    source.updateWorldMatrix(true, false);
    source.matrixWorld.decompose(this.p, this.q, this.s);
    if (this.snap) {
      target.position.copy(this.p);
      target.quaternion.copy(this.q);
      target.scale.copy(this.s);
      this.snap = false;
      return;
    }
    const boardWidth = this.s.x || 1;
    const a = followAmount(target.position.distanceTo(this.p) / boardWidth, target.quaternion.angleTo(this.q));
    target.position.lerp(this.p, a);
    target.quaternion.slerp(this.q, a);
    target.scale.lerp(this.s, a);
  }
}
