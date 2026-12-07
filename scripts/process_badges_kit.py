"""
从 docs/assets/ui_season_badges_kit.jpg 自动切分 7 枚透明 WebP UI 组件至 assets/ui/：
- badge_spring.webp / badge_summer.webp / badge_autumn.webp / badge_winter.webp（4 枚四季通关勋章）
- cert_scroll.webp（2.5D 古画卷毕业手账底卡）
- seal_cloud.webp / seal_deer.webp（祥云方印、瑞鹿圆印）
"""
import os
from collections import deque
from PIL import Image

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_PATH = os.path.join(ROOT_DIR, "docs", "assets", "ui_season_badges_kit.jpg")
OUT_DIR = os.path.join(ROOT_DIR, "assets", "ui")


def flood_fill_cream_bg(img, tolerance=26):
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    corners = [px[0, 0], px[w - 1, 0], px[0, h - 1], px[w - 1, h - 1]]
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    def is_bg(r, g, b, a):
        if a < 20:
            return True
        return abs(r - bg_r) <= tolerance and abs(g - bg_g) <= tolerance and abs(b - bg_b) <= tolerance

    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(*px[x, y]):
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and is_bg(*px[x, y]):
                visited[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (255, 255, 255, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx] and is_bg(*px[nx, ny]):
                    visited[nidx] = 1
                    q.append((nx, ny))
    return rgba


def crop_and_export(full_img, box_ratio, out_name, max_dim):
    w, h = full_img.size
    x0 = int(w * box_ratio[0])
    y0 = int(h * box_ratio[1])
    x1 = int(w * box_ratio[2])
    y1 = int(h * box_ratio[3])
    sub = full_img.crop((x0, y0, x1, y1))
    cleaned = flood_fill_cream_bg(sub, tolerance=28)
    bbox = cleaned.split()[-1].getbbox()
    if bbox:
        cleaned = cleaned.crop(bbox)
    cw, ch = cleaned.size
    scale = min(1.0, max_dim / max(1, max(cw, ch)))
    if scale < 1.0:
        cleaned = cleaned.resize((max(1, int(cw * scale)), max(1, int(ch * scale))), Image.Resampling.LANCZOS)
    out_path = os.path.join(OUT_DIR, out_name)
    cleaned.save(out_path, "WEBP", quality=88, method=6)
    kb = os.path.getsize(out_path) / 1024
    print(f"[OK] {out_name}: {cleaned.size[0]}x{cleaned.size[1]} ({kb:.1f} KB)")


def main():
    if not os.path.exists(SRC_PATH):
        raise FileNotFoundError(f"Missing {SRC_PATH}")
    os.makedirs(OUT_DIR, exist_ok=True)
    img = Image.open(SRC_PATH).convert("RGB")
    print(f"[INFO] Source ui_season_badges_kit.jpg: {img.size}")

    slices = [
        ("badge_spring.webp", (0.04, 0.05, 0.27, 0.43), 180),
        ("badge_summer.webp", (0.27, 0.05, 0.50, 0.43), 180),
        ("badge_autumn.webp", (0.50, 0.05, 0.73, 0.43), 180),
        ("badge_winter.webp", (0.73, 0.05, 0.96, 0.43), 180),
        ("cert_scroll.webp",  (0.01, 0.44, 0.78, 0.97), 680),
        ("seal_cloud.webp",   (0.81, 0.53, 0.95, 0.70), 120),
        ("seal_deer.webp",    (0.81, 0.70, 0.95, 0.87), 120),
    ]
    for out_name, ratio, max_dim in slices:
        crop_and_export(img, ratio, out_name, max_dim)


if __name__ == "__main__":
    main()
