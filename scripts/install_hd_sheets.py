"""
将 7 组高清分格母版精准裁切、四边连通宣纸去背，生成高分辨率透明 WebP 贴图：
- 15 只高清睁眼动物 -> docs/assets/characters/raw/*_open.png（交由 process_sprites.py 合成 15/15 真双帧）
- 高清猫头鹰印章、亮/暗纸灯笼、4 枚木框验证徽章、砚台毛笔 -> assets/ui/
- 高清数学补给道具与天平/八音盒机关 -> assets/math/
- 高清汉字造物道具 -> assets/props/
"""
import math
import os
import shutil
import subprocess
import sys
from collections import deque
from PIL import Image

BRAIN_DIR = r"C:\Users\Administrator\.gemini\antigravity\brain\95b97e34-7653-467a-ba93-4471dfa2bde6"
ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HD_ARCHIVE = os.path.join(ROOT_DIR, "docs", "assets", "hd")
RAW_CHAR_DIR = os.path.join(ROOT_DIR, "docs", "assets", "characters", "raw")


def flood_fill_paper_bg(img, tolerance=30.0):
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    corners = [px[0, 0][:3], px[w - 1, 0][:3], px[0, h - 1][:3], px[w - 1, h - 1][:3]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    def dist(r, g, b):
        return math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)

    visited = bytearray(w * h)
    q = deque()
    seed_t = tolerance * 1.15
    high_t = tolerance * 1.30
    low_t = tolerance * 0.65

    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and dist(*px[x, y][:3]) <= seed_t:
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and dist(*px[x, y][:3]) <= seed_t:
                visited[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        r, g, b, a = px[cx, cy]
        d = dist(r, g, b)
        if d <= low_t:
            new_a = 0
        else:
            ratio = max(0.0, min(1.0, (d - low_t) / max(1.0, high_t - low_t)))
            new_a = int(min(a, ratio * 255))
        px[cx, cy] = (r, g, b, new_a)
        if d <= seed_t:
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if not visited[nidx] and dist(*px[nx, ny][:3]) <= high_t:
                        visited[nidx] = 1
                        q.append((nx, ny))
    return rgba


def crop_grid_cell(img, rows, cols, r, c, inset=0.03):
    w, h = img.size
    cw, ch = w / cols, h / rows
    x0 = int(c * cw + cw * inset)
    y0 = int(r * ch + ch * inset)
    x1 = int((c + 1) * cw - cw * inset)
    y1 = int((r + 1) * ch - ch * inset)
    return img.crop((x0, y0, x1, y1))


def save_clean_webp(cell_img, rel_out, max_dim=220, tolerance=30.0):
    cleaned = flood_fill_paper_bg(cell_img, tolerance=tolerance)
    bbox = cleaned.split()[-1].getbbox()
    if bbox:
        cleaned = cleaned.crop(bbox)
    cw, ch = cleaned.size
    scale = min(1.0, max_dim / max(1, max(cw, ch)))
    if scale < 1.0:
        cleaned = cleaned.resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.Resampling.LANCZOS)
    out_path = os.path.join(ROOT_DIR, rel_out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    cleaned.save(out_path, "WEBP", quality=88, method=6)
    print(f"[HD-OK] {rel_out}: {cleaned.size[0]}x{cleaned.size[1]} ({os.path.getsize(out_path)/1024:.1f} KB)")


def main():
    os.makedirs(HD_ARCHIVE, exist_ok=True)
    os.makedirs(RAW_CHAR_DIR, exist_ok=True)

    sources = {
        "animals_01_04": "awake_4_animals_sprite_grid_1796281957208.jpg",
        "animals_05_08": "awake_4_animals_sprite_grid_1796281931352.jpg",
        "animals_09_12": "awake_4_animals_sprite_grid_1796281930594.jpg",
        "animals_13_15_owl": "character_and_owl_badge_grid_clean_1796281951862.jpg",
        "ui_lanterns_gates": "ui_lantern_plaque_icons_kit_1796281964433.jpg",
        "math_kit": "game_props_sheet_3x2_1796281967538.jpg",
        "props_set2": "game_props_sheet_1796281972695.jpg",
    }

    loaded = {}
    for key, fname in sources.items():
        sp = os.path.join(BRAIN_DIR, fname)
        dp = os.path.join(HD_ARCHIVE, f"{key}.jpg")
        shutil.copy2(sp, dp)
        im = Image.open(dp).convert("RGB")
        loaded[key] = im
        print(f"[MASTER] {key}: {im.size}")

    # 1. 切分 15 只高清睁眼动物原图到 docs/assets/characters/raw/*_open.png（清除旧 .jpg 防止冲突）
    animal_cells = [
        ("animals_01_04", 0, 0, "char_01_panda"),
        ("animals_01_04", 0, 1, "char_02_cat"),
        ("animals_01_04", 1, 0, "char_03_duck"),
        ("animals_01_04", 1, 1, "char_04_koi"),
        ("animals_05_08", 0, 0, "char_05_squirrel"),
        ("animals_05_08", 0, 1, "char_06_crane"),
        ("animals_05_08", 1, 0, "char_07_frog"),
        ("animals_05_08", 1, 1, "char_08_bee"),
        ("animals_09_12", 0, 0, "char_09_deer"),
        ("animals_09_12", 0, 1, "char_10_monkey"),
        ("animals_09_12", 1, 0, "char_11_rabbit"),
        ("animals_09_12", 1, 1, "char_12_turtle"),
        ("animals_13_15_owl", 0, 0, "char_13_hedgehog"),
        ("animals_13_15_owl", 0, 1, "char_14_magpie"),
        ("animals_13_15_owl", 1, 0, "char_15_fox"),
    ]
    for sheet_key, r, c, base in animal_cells:
        old_jpg = os.path.join(RAW_CHAR_DIR, f"{base}_open.jpg")
        if os.path.exists(old_jpg):
            os.remove(old_jpg)
        cell = crop_grid_cell(loaded[sheet_key], 2, 2, r, c, inset=0.04)
        cell.save(os.path.join(RAW_CHAR_DIR, f"{base}_open.png"), "PNG")

    # 2. 切分高清猫头鹰印章
    owl_cell = crop_grid_cell(loaded["animals_13_15_owl"], 2, 2, 1, 1, inset=0.04)
    save_clean_webp(owl_cell, "assets/ui/owl_seal.webp", max_dim=160)

    # 3. 切分高清 UI 灯笼与 4 枚木框验证徽章 (2x3)
    ui_cells = [
        (0, 0, "assets/ui/lantern_on.webp", 160),
        (0, 1, "assets/ui/lantern_off.webp", 160),
        (0, 2, "assets/ui/gate_cloud.webp", 160),
        (1, 0, "assets/ui/gate_bamboo.webp", 160),
        (1, 1, "assets/ui/gate_lantern.webp", 160),
        (1, 2, "assets/ui/gate_boat.webp", 160),
    ]
    for r, c, out_rel, max_d in ui_cells:
        save_clean_webp(crop_grid_cell(loaded["ui_lanterns_gates"], 2, 3, r, c, inset=0.03), out_rel, max_dim=max_d)

    # 4. 切分高清数学补给与天平/八音盒 (2x3)
    math_cells = [
        (0, 0, "assets/math/item_fish.webp", 180),
        (0, 1, "assets/math/item_lotus.webp", 180),
        (0, 2, "assets/math/item_honey.webp", 180),
        (1, 0, "assets/math/item_carrot.webp", 180),
        (1, 1, "assets/math/device_scale.webp", 260),
        (1, 2, "assets/math/device_musicbox.webp", 260),
    ]
    for r, c, out_rel, max_d in math_cells:
        save_clean_webp(crop_grid_cell(loaded["math_kit"], 2, 3, r, c, inset=0.03), out_rel, max_dim=max_d)

    # 5. 切分高清造物道具组 2 与砚台毛笔 (2x3)
    prop2_cells = [
        (0, 0, "assets/props/prop_earth.webp", 180),
        (0, 1, "assets/props/prop_bird.webp", 180),
        (0, 2, "assets/props/prop_nest.webp", 180),
        (1, 0, "assets/props/prop_plum.webp", 180),
        (1, 1, "assets/props/prop_lantern.webp", 180),
        (1, 2, "assets/ui/ink_brush.webp", 160),
    ]
    for r, c, out_rel, max_d in prop2_cells:
        save_clean_webp(crop_grid_cell(loaded["props_set2"], 2, 3, r, c, inset=0.03), out_rel, max_dim=max_d)

    # 复用 v1 仓库已有高清透明水墨木舟与青竹覆盖旧缩略图
    legacy_skiff = r"d:\video\magic-picture-book-camp\assets\art\skiff.png"
    legacy_bamboo = r"d:\video\magic-picture-book-camp\assets\art\bamboo.png"
    if os.path.exists(legacy_skiff):
        im = Image.open(legacy_skiff).convert("RGBA")
        im.thumbnail((200, 200), Image.Resampling.LANCZOS)
        im.save(os.path.join(ROOT_DIR, "assets/props/prop_boat.webp"), "WEBP", quality=88, method=6)
        print("[HD-OK] assets/props/prop_boat.webp (from legacy HD skiff.png)")
    if os.path.exists(legacy_bamboo):
        im = Image.open(legacy_bamboo).convert("RGBA")
        im.thumbnail((200, 200), Image.Resampling.LANCZOS)
        im.save(os.path.join(ROOT_DIR, "assets/props/prop_tree.webp"), "WEBP", quality=88, method=6)
        print("[HD-OK] assets/props/prop_tree.webp (from legacy HD bamboo.png)")

    # 6. 调用 process_sprites.py 重建全部 15/15 高清真双帧动物合图
    subprocess.run([sys.executable, os.path.join(ROOT_DIR, "scripts", "process_sprites.py")], cwd=ROOT_DIR, check=True)


if __name__ == "__main__":
    main()
