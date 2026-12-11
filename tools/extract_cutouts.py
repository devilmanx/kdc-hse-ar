"""ตัดภาพองค์ประกอบจากภาพบอร์ดเป็น PNG โปร่งใส สำหรับทำ 3D ป๊อปอัพ

องค์ประกอบบนบอร์ดเป็นสติกเกอร์ที่มีขอบขาว: ในกรอบที่กำหนด พิกเซลที่ไม่ใช่สีขาว
และต่อเนื่องถึงขอบกรอบถือเป็นพื้นหลัง ที่เหลือ (ขอบขาว + ด้านใน) คือตัวสติกเกอร์
วงกลม (ไอคอน) ใช้ mask วงกลมตรงๆ

Usage: python tools/extract_cutouts.py  -> assets/cutouts/*.png + js/cutouts.json
"""
import json
import pathlib

import cv2
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / "image" / "HSE KDC Presentation Board Cutout.png"
OUT = ROOT / "assets" / "cutouts"
SCALE = 2  # ขยายภาพให้คมขึ้นบนมือถือ

# name: ("sticker" | "fill" | "tree", (x0, y0, x1, y1)) หรือ ("circle", (cx, cy, r))
ITEMS = {
    "hse_logo": ("sticker", (655, 105, 930, 245)),
    "health_pill": ("sticker", (255, 330, 562, 422)),
    "safety_pill": ("sticker", (664, 330, 962, 416)),
    "env_pill": ("sticker", (1060, 296, 1420, 416)),
    "girl": ("fill", (982, 487, 1112, 680)),
    "gloves": ("sticker", (664, 598, 780, 684)),
    "goggles": ("sticker", (796, 606, 884, 684)),
    "vest": ("sticker", (880, 586, 970, 684)),
    "did_you_know": ("fill", (1296, 42, 1540, 314)),
    "slogan": ("sticker", (588, 762, 1150, 908)),
    "icon_food": ("circle", (304, 699, 51)),
    "icon_exercise": ("circle", (431, 699, 50)),
    "icon_mental": ("circle", (554, 699, 50)),
    "icon_water": ("circle", (1133, 697, 50)),
    "icon_recycle": ("circle", (1259, 700, 50)),
    "icon_energy": ("circle", (1389, 702, 50)),
}


def fill_shape(rgb, outline):
    """ขอบขาวมีรอยขาด: ใช้ GrabCut โดยให้ขอบขาวเป็นส่วนของสติกเกอร์แน่นอน"""
    gc = np.full(outline.shape, cv2.GC_PR_BGD, np.uint8)
    h, w = outline.shape
    gc[4:h - 4, 4:w - 4] = cv2.GC_PR_FGD
    gc[:2], gc[-2:], gc[:, :2], gc[:, -2:] = cv2.GC_BGD, cv2.GC_BGD, cv2.GC_BGD, cv2.GC_BGD
    gc[outline > 0] = cv2.GC_FGD
    bgm, fgm = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
    cv2.grabCut(np.ascontiguousarray(rgb), gc, None, bgm, fgm, 8, cv2.GC_INIT_WITH_MASK)
    mask = np.isin(gc, [cv2.GC_FGD, cv2.GC_PR_FGD]).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    return (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)


def remove_clouds(rgb, mask):
    """ตัดก้อนเมฆสีฟ้าอ่อนที่ติดมากับต้นไม้ (ขอบขาวบางๆ ของต้นไม้ไม่โดนตัด)"""
    hsv = cv2.cvtColor(rgb, cv2.COLOR_BGR2HSV)
    light = ((hsv[..., 2] > 170) & (hsv[..., 1] < 90)).astype(np.uint8)
    blob = cv2.morphologyEx(light, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (15, 15)))
    blob = cv2.dilate(blob, np.ones((7, 7), np.uint8))
    mask = mask & (1 - blob)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    return (labels == 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])).astype(np.uint8)


def sticker_mask(rgb, alpha):
    hsv = cv2.cvtColor(rgb, cv2.COLOR_BGR2HSV)
    white = (hsv[..., 2] > 205) & (hsv[..., 1] < 55) & (alpha > 0)
    nonwhite = (~white).astype(np.uint8)
    n, labels = cv2.connectedComponents(nonwhite, connectivity=4)
    border = set(np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]])))
    bg = np.isin(labels, [l for l in border if l != 0]) & (nonwhite == 1)
    mask = (~bg & (alpha > 0)).astype(np.uint8)
    mask = cv2.morphologyEx(mask, cv2.MORPH_OPEN, np.ones((3, 3), np.uint8))
    # เก็บเฉพาะชิ้นที่ใหญ่พอ (ตัดเศษขาวเล็กๆ ของพื้นหลังทิ้ง)
    n, labels, stats, _ = cv2.connectedComponentsWithStats(mask, connectivity=8)
    keep = np.zeros_like(mask)
    biggest = stats[1:, cv2.CC_STAT_AREA].max() if n > 1 else 0
    for i in range(1, n):
        if stats[i, cv2.CC_STAT_AREA] >= max(150, biggest * 0.02):
            keep[labels == i] = 1
    return keep


def main():
    img = cv2.imread(str(SRC), cv2.IMREAD_UNCHANGED)
    H, W = img.shape[:2]
    OUT.mkdir(parents=True, exist_ok=True)
    meta = {}
    for name, (kind, spec) in ITEMS.items():
        if kind == "circle":
            cx, cy, r = spec
            x0, y0, x1, y1 = cx - r - 2, cy - r - 2, cx + r + 3, cy + r + 3
            crop = img[y0:y1, x0:x1]
            mask = np.zeros(crop.shape[:2], np.uint8)
            cv2.circle(mask, (cx - x0, cy - y0), r, 1, -1)
        else:
            x0, y0, x1, y1 = spec
            crop = img[y0:y1, x0:x1]
            mask = sticker_mask(crop[..., :3], crop[..., 3])
            if kind in ("fill", "tree"):
                mask = fill_shape(crop[..., :3], mask) & (crop[..., 3] > 0)
            if kind == "tree":
                mask = remove_clouds(crop[..., :3], mask)
        # ครอปให้พอดีกับ mask
        ys, xs = np.nonzero(mask)
        bx0, by0, bx1, by1 = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        crop, mask = crop[by0:by1, bx0:bx1], mask[by0:by1, bx0:bx1]
        gx0, gy0 = x0 + bx0, y0 + by0
        w, h = bx1 - bx0, by1 - by0
        big = cv2.resize(crop[..., :3], (w * SCALE, h * SCALE), interpolation=cv2.INTER_LANCZOS4)
        a = cv2.resize(mask * 255, (w * SCALE, h * SCALE), interpolation=cv2.INTER_LINEAR)
        a = cv2.GaussianBlur(a, (3, 3), 0)
        cv2.imwrite(str(OUT / f"{name}.png"), np.dstack([big, a]))
        # ตำแหน่งในหน่วยบอร์ด: กว้าง 1, จุดกลางบอร์ด = (0, 0), y ขึ้นบน
        meta[name] = {
            "x": round((gx0 + w / 2) / W - 0.5, 4),
            "y": round((0.5 - (gy0 + h / 2) / H) * H / W, 4),
            "w": round(w / W, 4),
            "h": round(h / W, 4),
        }
        print(f"{name:14s} {w}x{h}")
    (ROOT / "js" / "cutouts.json").write_text(json.dumps(meta, indent=1))


if __name__ == "__main__":
    main()
