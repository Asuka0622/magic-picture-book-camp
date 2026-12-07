"""
从 3x5 高清闭眼安睡合集图（docs/assets/characters/all_15_animals_sleep_sheet.jpg）
按 01 大熊猫 ～ 15 小狐狸顺序切分 15 张闭眼原图至 docs/assets/characters/raw/*_close.png，
并把已有睁眼单图配对进 docs/assets/characters/raw/*_open.jpg，供 process_sprites.py 生成真双帧合图。
"""
import os
import shutil
from PIL import Image

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SLEEP_SHEET = os.path.join(ROOT_DIR, "docs", "assets", "characters", "all_15_animals_sleep_sheet.jpg")
SINGLE_DIR = os.path.join(ROOT_DIR, "docs", "assets", "characters")
RAW_DIR = os.path.join(SINGLE_DIR, "raw")
GROUP_07_15 = os.path.join(ROOT_DIR, "docs", "assets", "ref_characters_07_15.jpg")

ORDERED_ANIMALS = [
    "char_01_panda", "char_02_cat", "char_03_duck", "char_04_koi", "char_05_squirrel",
    "char_06_crane", "char_07_frog", "char_08_bee", "char_09_deer", "char_10_monkey",
    "char_11_rabbit", "char_12_turtle", "char_13_hedgehog", "char_14_magpie", "char_15_fox",
]


def main():
    if not os.path.exists(SLEEP_SHEET):
        raise FileNotFoundError(f"Missing {SLEEP_SHEET}")
    os.makedirs(RAW_DIR, exist_ok=True)

    sheet = Image.open(SLEEP_SHEET).convert("RGB")
    w, h = sheet.size
    print(f"[INFO] Sleep sheet size: {w}x{h}")

    cols, rows = 5, 3
    cell_w = w / cols
    cell_h = h / rows

    for idx, base in enumerate(ORDERED_ANIMALS):
        r = idx // cols
        c = idx % cols
        # 略微内缩 1.5% 避开相邻格的边缘杂点
        x0 = max(0, int(c * cell_w + cell_w * 0.015))
        y0 = max(0, int(r * cell_h + cell_h * 0.015))
        x1 = min(w, int((c + 1) * cell_w - cell_w * 0.015))
        y1 = min(h, int((r + 1) * cell_h - cell_h * 0.015))

        crop = sheet.crop((x0, y0, x1, y1))
        close_dst = os.path.join(RAW_DIR, f"{base}_close.png")
        crop.save(close_dst, "PNG")

        # 同步配对睁眼图
        open_src = os.path.join(SINGLE_DIR, f"{base}.jpg")
        open_dst = os.path.join(RAW_DIR, f"{base}_open.jpg")
        if os.path.exists(open_src):
            shutil.copy2(open_src, open_dst)
        elif base == "char_11_rabbit" and os.path.exists(GROUP_07_15):
            # 从 07-15 合照中精准裁出居中的小白兔作为临时睁眼帧
            grp = Image.open(GROUP_07_15).convert("RGB")
            gw, gh = grp.size
            rabbit_crop = grp.crop((int(gw * 0.44), int(gh * 0.30), int(gw * 0.62), int(gh * 0.68)))
            rabbit_crop.save(open_dst, "JPEG", quality=95)
            print("[OK] Extracted temporary open-eye frame for char_11_rabbit from ref_characters_07_15.jpg")

    print("[DONE] Sliced all 15 sleep frames and paired open/close sets in docs/assets/characters/raw/")


if __name__ == "__main__":
    main()
