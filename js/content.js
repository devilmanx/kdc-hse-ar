// ข้อมูลที่แสดงใน AR — แก้ข้อความได้ที่ไฟล์นี้ไฟล์เดียว

export const CATEGORIES = {
  overview: {
    title: 'HSE',
    titleTh: 'สุขภาพ · ความปลอดภัย · สิ่งแวดล้อม',
    color: '#1E8E3E',
    header: 'hse_logo',
    details: [
      ['Health — สุขภาพ', 'ดูแลสุขภาพกายและใจของตัวเองและเพื่อนร่วมงาน'],
      ['Safety — ความปลอดภัย', 'ทำงานอย่างปลอดภัย ป้องกันอุบัติเหตุก่อนเกิด'],
      ['Environment — สิ่งแวดล้อม', 'ใช้ทรัพยากรอย่างคุ้มค่า ลดของเสีย ดูแลธรรมชาติ'],
      ['สุขภาพดี ปลอดภัย ใส่ใจสิ่งแวดล้อม', 'เพื่อคุณภาพชีวิตที่ดีกว่าอย่างยั่งยืน — Together for a Sustainable Future'],
    ],
    gallery: [['health_pill', ''], ['safety_pill', ''], ['env_pill', '']],
  },
  health: {
    title: 'Health',
    titleTh: 'สุขภาพ',
    color: '#E5322D',
    header: 'health_pill',
    details: [
      ['ออกกำลังกายสม่ำเสมอ', 'อย่างน้อย 150 นาทีต่อสัปดาห์ ลุกยืดเหยียดทุก 1 ชั่วโมงระหว่างทำงาน'],
      ['กินอาหารที่มีประโยชน์', 'เน้นผักผลไม้ ลดหวาน มัน เค็ม และดื่มน้ำให้เพียงพอ'],
      ['ดูแลสุขภาพกายและใจ', 'นอนหลับให้พอ จัดการความเครียด และพูดคุยขอความช่วยเหลือเมื่อไม่สบายใจ'],
      ['หลีกเลี่ยงปัจจัยเสี่ยง', 'งดสูบบุหรี่ ลดแอลกอฮอล์ และตรวจสุขภาพประจำปี'],
    ],
    gallery: [['icon_food', 'Healthy Food'], ['icon_exercise', 'Regular Exercise'], ['icon_mental', 'Good Mental Health']],
  },
  safety: {
    title: 'Safety',
    titleTh: 'ความปลอดภัย',
    color: '#F07C1B',
    header: 'safety_pill',
    details: [
      ['ปฏิบัติตามกฎระเบียบ', 'ทำงานตามขั้นตอนความปลอดภัยและป้ายเตือนในพื้นที่อย่างเคร่งครัด'],
      ['ตรวจสอบอุปกรณ์ก่อนใช้งาน', 'ตรวจสภาพเครื่องมือและเครื่องจักรทุกครั้ง หากชำรุดให้แจ้งและหยุดใช้'],
      ['สวมอุปกรณ์ป้องกัน (PPE) ให้ถูกต้อง', 'หมวกนิรภัย แว่นตานิรภัย ถุงมือ และเสื้อสะท้อนแสง ตามที่พื้นที่กำหนด'],
      ['รายงานความเสี่ยงทันที', 'พบสภาพหรือการกระทำที่ไม่ปลอดภัย แจ้งหัวหน้างานหรือเจ้าหน้าที่ความปลอดภัยทันที'],
    ],
    gallery: [['gloves', 'ถุงมือ'], ['goggles', 'แว่นตานิรภัย'], ['vest', 'เสื้อสะท้อนแสง']],
  },
  environment: {
    title: 'Environment',
    titleTh: 'สิ่งแวดล้อม',
    color: '#2E9E3B',
    header: 'env_pill',
    details: [
      ['ลดการใช้พลังงานและทรัพยากร', 'ปิดไฟและเครื่องใช้ไฟฟ้าเมื่อไม่ใช้ ใช้น้ำและกระดาษอย่างคุ้มค่า'],
      ['ลดการปล่อยของเสียและมลพิษ', 'จัดการสารเคมีและของเสียตามมาตรฐาน ไม่ทิ้งลงท่อระบายน้ำ'],
      ['ลด คัดแยก และรีไซเคิลขยะ', 'Reduce Reuse Recycle — แยกขยะให้ถูกถังตามประเภท'],
      ['ร่วมกันดูแลธรรมชาติ', 'ร่วมกิจกรรมปลูกต้นไม้และรักษาพื้นที่สีเขียวในองค์กรและชุมชน'],
    ],
    gallery: [['icon_water', 'Save Water'], ['icon_recycle', 'Reduce Reuse Recycle'], ['icon_energy', 'Save Energy']],
  },
};

// แตะ Did You Know บนบอร์ด -> แกลเลอรีรู้หรือไม่ (ภาพใน assets/dyk สร้างจาก image/5–10.png)
export const DID_YOU_KNOW = [
  { img: '5', cat: 'Health', title: '20-20-20 พักสายตา', color: '#2D8FD5' },
  { img: '6', cat: 'Safety', title: 'PPE ไม่ใช่ด่านแรก!', color: '#F07C1B' },
  { img: '7', cat: 'Health', title: 'นั่งนานเกิน 1 ชั่วโมง?', color: '#E8508E' },
  { img: '8', cat: 'Safety', title: 'ยกของให้ถูกท่า ลดเสี่ยงบาดเจ็บ', color: '#8A4FD0' },
  { img: '9', cat: 'Environment', title: 'ปิดไฟ 1 ดวง ก็ช่วยโลกได้', color: '#1FA3A8' },
  { img: '10', cat: 'Environment', title: 'แยกขยะให้ถูกประเภท', color: '#5BB02E' },
];

// ภาพที่ลอยออกจากบอร์ด (ตัดมาจากบอร์ดด้วย tools/extract_cutouts.py)
// z = ความสูงที่ลอยจากบอร์ด (หน่วย = ความกว้างบอร์ด), order = ลำดับการเด้งขึ้น, snow: false = ไม่มีหิมะเกาะ
export const POPUPS = [
  { name: 'hse_logo', cat: 'overview', z: 0.1, order: 0 },
  { name: 'health_pill', cat: 'health', z: 0.07, order: 1 },
  { name: 'safety_pill', cat: 'safety', z: 0.07, order: 1.5 },
  { name: 'env_pill', cat: 'environment', z: 0.07, order: 2 },
  { name: 'icon_food', cat: 'health', z: 0.05, order: 3 },
  { name: 'icon_exercise', cat: 'health', z: 0.05, order: 3.3 },
  { name: 'icon_mental', cat: 'health', z: 0.05, order: 3.6 },
  { name: 'gloves', cat: 'safety', z: 0.075, order: 4 },
  { name: 'goggles', cat: 'safety', z: 0.085, order: 4.3 },
  { name: 'vest', cat: 'safety', z: 0.075, order: 4.6 },
  { name: 'girl', cat: 'safety', z: 0.13, order: 5, anim: 'sway' },
  { name: 'icon_water', cat: 'environment', z: 0.05, order: 6 },
  { name: 'icon_recycle', cat: 'environment', z: 0.05, order: 6.3 },
  { name: 'icon_energy', cat: 'environment', z: 0.05, order: 6.6 },
  { name: 'did_you_know', cat: 'dyk', z: 0.1, order: 7, anim: 'sway' },
  { name: 'slogan', cat: 'overview', z: 0.045, order: 8, snow: false },
];

export const BOARD_ASPECT = 941 / 1672; // ความสูง / ความกว้าง ของภาพบอร์ด
