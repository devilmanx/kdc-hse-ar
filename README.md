# KDC HSE — Web AR

ส่องกล้องมือถือไปที่บอร์ด HSE แล้วภาพบนบอร์ด (โลโก้ HSE, ป้าย Health/Safety/Environment, น้องเจ้าหน้าที่,
อุปกรณ์ PPE, ไอคอน, Did You Know, สโลแกน) จะหลุดลอยออกมาเป็นแผ่นอะคริลิก 3 มิติ พร้อมแสงกวาดและประกาย
แตะที่ภาพเพื่อดูรายละเอียดของหมวดนั้น
ใช้ผ่านเบราว์เซอร์มือถือ ไม่ต้องติดตั้งแอป (MindAR + three.js)

## โครงสร้าง

| ไฟล์ | หน้าที่ |
|---|---|
| `index.html` | หน้า AR (หน้าเริ่ม, คำแนะนำการส่อง, แผ่นรายละเอียด) |
| `js/content.js` | ข้อความรายละเอียด และรายการภาพที่ลอย (ความสูง/ลำดับ) — **แก้เนื้อหาที่นี่** |
| `js/popups.js` | สร้างแผ่นอะคริลิก 3D, เงา, แสงกวาด, ประกาย และแอนิเมชัน |
| `js/snow.js` | ธีมคริสต์มาส: หิมะตก + หิมะเกาะขอบบนของภาพ (`assets/board_mask.png` = รูปทรงบอร์ด) |
| `js/main.js` | การแตะ, แผ่นรายละเอียด, การเริ่ม MindAR / โหมดพรีวิว |
| `assets/cutouts/*.png`, `js/cutouts.json` | ภาพที่ตัดจากบอร์ด + ตำแหน่งบนบอร์ด (สร้างด้วย `tools/extract_cutouts.py`) |
| `assets/target.jpg` | ภาพบอร์ดที่ใช้เป็นเป้าหมายการส่อง |
| `assets/targets.mind` | ไฟล์ข้อมูลภาพที่ compile แล้ว (MindAR ใช้ไฟล์นี้) |
| `compile.html`, `tools/dev_server.py` | ใช้ compile `targets.mind` ใหม่เมื่อเปลี่ยนภาพบอร์ด |

## ทดสอบบนคอม (ไม่ใช้กล้อง)

```powershell
python tools/dev_server.py
```

เปิด http://localhost:8000/index.html?preview — จะเห็นบอร์ดพร้อมการ์ดและโมเดล หมุนมุมมองด้วยเมาส์ได้

## ใช้งานจริงบนมือถือ

เบราว์เซอร์มือถือเปิดกล้องได้เฉพาะเว็บ **HTTPS** จึงต้องนำขึ้นโฮสต์ เช่น GitHub Pages:

1. สร้าง repository ใหม่บน GitHub แล้วอัปโหลดไฟล์ทั้งโฟลเดอร์นี้
2. Settings → Pages → Source: `Deploy from a branch` → branch `main` / `(root)`
3. จะได้ลิงก์ `https://<ชื่อผู้ใช้>.github.io/<ชื่อ repo>/`
4. สร้าง QR code จากลิงก์นี้ไปติดบนบอร์ด (แทน QR เดิม หรือติดเพิ่ม)

(ใช้ Netlify / Vercel / เว็บองค์กรที่เป็น HTTPS ได้เหมือนกัน — เป็นไฟล์ static ทั้งหมด)

**วิธีส่อง:** กด "เริ่มประสบการณ์ AR" → อนุญาตกล้อง → ถอยให้เห็นบอร์ดเกือบทั้งแผ่น ในที่แสงพอ

## เปลี่ยนภาพบอร์ด

1. วางภาพใหม่เป็น `assets/target.jpg` (ควรตรงกับบอร์ดที่พิมพ์จริง)
2. `python tools/dev_server.py` แล้วเปิด http://localhost:8000/compile.html กด Compile
3. ได้ `assets/targets.mind` ใหม่ ถ้าสัดส่วนภาพเปลี่ยน ให้แก้ `BOARD_ASPECT` ใน `js/content.js`
4. แก้กรอบตำแหน่งภาพใน `ITEMS` ของ `tools/extract_cutouts.py` แล้วรัน `python tools/extract_cutouts.py` เพื่อตัดภาพใหม่
