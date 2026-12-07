"""
纯 Pillow 宣纸去背 + 连通域自动切图脚本（无需 numpy）
- 四边连通宣纸底色去背 + 边缘柔和羽化，完整保留白荷花、古画卷内页、云朵等浅色内部区域
- 自适应连通域检测，兼容高清母版（1024px+）与缩略参考图
- 默认输出到 docs/assets/sliced/<sheet_name>/，避免未筛选素材占用主包 2.5 MB 预算
"""
import math
import os
import sys
from collections import deque
from PIL import Image

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def remove_paper_bg(img_path, tolerance=36.0):
    """四边连通移除古宣纸暖白底色 (#F6F1E3) 并做边缘柔和羽化，返回 RGBA 图像。"""
    img = Image.open(img_path).convert("RGBA")
    w, h = img.size
    px = img.load()

    corners = [px[0, 0][:3], px[w - 1, 0][:3], px[0, h - 1][:3], px[w - 1, h - 1][:3]]
    bg_r = sum(c[0] for c in corners) / 4.0
    bg_g = sum(c[1] for c in corners) / 4.0
    bg_b = sum(c[2] for c in corners) / 4.0

    def color_dist(r, g, b):
        return math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)

    visited = bytearray(w * h)
    q = deque()
    seed_thresh = tolerance * 1.15

    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            r, g, b, a = px[x, y]
            if not visited[idx] and (a < 20 or color_dist(r, g, b) <= seed_thresh):
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            r, g, b, a = px[x, y]
            if not visited[idx] and (a < 20 or color_dist(r, g, b) <= seed_thresh):
                visited[idx] = 1
                q.append((x, y))

    inner_low = tolerance * 0.65
    inner_high = tolerance * 1.25

    while q:
        cx, cy = q.popleft()
        r, g, b, a = px[cx, cy]
        d = color_dist(r, g, b)
        if d <= inner_low:
            new_a = 0
        else:
            ratio = max(0.0, min(1.0, (d - inner_low) / max(1.0, inner_high - inner_low)))
            new_a = int(min(a, ratio * 255))
        px[cx, cy] = (r, g, b, new_a)

        if d <= seed_thresh:
            for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
                if 0 <= nx < w and 0 <= ny < h:
                    nidx = ny * w + nx
                    if not visited[nidx]:
                        nr, ng, nb, na = px[nx, ny]
                        if na < 20 or color_dist(nr, ng, nb) <= inner_high:
                            visited[nidx] = 1
                            q.append((nx, ny))

    return img


def auto_slice_sheet(rgba_img, output_dir, prefix, min_size=None):
    """自动识别合集图中的独立物件连通域，按从上到下、从左到右切分为透明 WebP。"""
    os.makedirs(output_dir, exist_ok=True)
    w, h = rgba_img.size
    px = rgba_img.load()

    step = 4 if max(w, h) >= 512 else 2
    if min_size is None:
        min_size = 44 if max(w, h) >= 512 else 18
    row_band = 150 if max(w, h) >= 512 else 45
    pad = 6 if max(w, h) >= 512 else 3

    visited = set()
    items = []

    for y in range(0, h, step):
        for x in range(0, w, step):
            if px[x, y][3] > 30 and (x, y) not in visited:
                stack = [(x, y)]
                visited.add((x, y))
                min_x = max_x = x
                min_y = max_y = y
                while stack:
                    cx, cy = stack.pop()
                    if cx < min_x: min_x = cx
                    if cx > max_x: max_x = cx
                    if cy < min_y: min_y = cy
                    if cy > max_y: max_y = cy
                    for nx, ny in ((cx + step, cy), (cx - step, cy), (cx, cy + step), (cx, cy - step)):
                        if 0 <= nx < w and 0 <= ny < h and (nx, ny) not in visited and px[nx, ny][3] > 30:
                            visited.add((nx, ny))
                            stack.append((nx, ny))
                if (max_x - min_x) >= min_size and (max_y - min_y) >= min_size:
                    box = (max(0, min_x - pad), max(0, min_y - pad), min(w, max_x + pad), min(h, max_y + pad))
                    items.append((box[1] // row_band, box[0], box))

    items.sort()
    for idx, (_, _, box) in enumerate(items, 1):
        cropped = rgba_img.crop(box)
        bbox = cropped.split()[-1].getbbox()
        if bbox:
            cropped = cropped.crop(bbox)
        out_path = os.path.join(output_dir, f"{prefix}_{idx:02d}.webp")
        cropped.save(out_path, "WEBP", quality=90, method=6)
    print(f"[切图完成] {prefix}: 共导出 {len(items)} 个独立透明 WebP -> {os.path.relpath(output_dir, ROOT_DIR)}")
    return len(items)


def main():
    out_root = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT_DIR, "docs", "assets", "sliced")
    sheets = {
        "ui_elements": "docs/assets/ui_elements_sheet.jpg",
        "ui_kit": "docs/assets/ui_production_kit.jpg",
        "ui_badges": "docs/assets/ui_season_badges_kit.jpg",
        "math_item": "docs/assets/math_supply_items.jpg",
        "math_device": "docs/assets/math_devices_sheet.jpg",
        "prop_s1": "docs/assets/hanzi_morph_props.jpg",
        "prop_s2": "docs/assets/hanzi_morph_props_02.jpg",
        "prop_s3": "docs/assets/hanzi_morph_props_03_winter.jpg",
    }
    total = 0
    for name, rel_src in sheets.items():
        src = os.path.join(ROOT_DIR, rel_src)
        if os.path.exists(src):
            total += auto_slice_sheet(remove_paper_bg(src), os.path.join(out_root, name), name)
        else:
            print(f"[跳过] 未找到 {rel_src}")
    print(f"[DONE] 全部合集切图完成，共生成 {total} 个透明 WebP。")


if __name__ == "__main__":
    main()
