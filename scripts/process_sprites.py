import os
import glob
from collections import deque
from PIL import Image, ImageChops

try:
    from rembg import remove
    REMBG_AVAILABLE = True
except ImportError:
    REMBG_AVAILABLE = False

MAIN_PKG_CHARACTERS = {
    "char_01_panda",
    "char_02_cat",
    "char_03_duck",
    "char_04_koi",
    "char_05_squirrel",
    "char_06_crane",
}

SUBPKG_ROUTE = {
    "char_07_frog": "subpackages/sub_summer/characters",
    "char_08_bee": "subpackages/sub_summer/characters",
    "char_09_deer": "subpackages/sub_summer/characters",
    "char_10_monkey": "subpackages/sub_autumn/characters",
    "char_11_rabbit": "subpackages/sub_autumn/characters",
    "char_12_turtle": "subpackages/sub_autumn/characters",
    "char_13_hedgehog": "subpackages/sub_winter/characters",
    "char_14_magpie": "subpackages/sub_winter/characters",
    "char_15_fox": "subpackages/sub_winter/characters",
}


def trim_transparent_borders(img):
    alpha = img.split()[-1]
    bbox = alpha.getbbox()
    return (img.crop(bbox), bbox) if bbox else (img, (0, 0, img.size[0], img.size[1]))


def flood_fill_remove_bg(img, tolerance=28):
    """仅从图像四边向外连通去背，完整保留大熊猫、小白兔、白鹤等白色毛发区域。"""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    pixels = rgba.load()

    # 若原图本身已经具备透明通道边缘，直接返回
    corners = [pixels[0, 0], pixels[w - 1, 0], pixels[0, h - 1], pixels[w - 1, h - 1]]
    if all(c[3] < 20 for c in corners):
        return rgba

    # 取四角均值作为背景色采样
    bg_r = sum(c[0] for c in corners) // 4
    bg_g = sum(c[1] for c in corners) // 4
    bg_b = sum(c[2] for c in corners) // 4

    def is_bg_color(r, g, b, a):
        if a < 20:
            return True
        return abs(r - bg_r) <= tolerance and abs(g - bg_g) <= tolerance and abs(b - bg_b) <= tolerance

    visited = bytearray(w * h)
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            idx = y * w + x
            if not visited[idx] and is_bg_color(*pixels[x, y]):
                visited[idx] = 1
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            idx = y * w + x
            if not visited[idx] and is_bg_color(*pixels[x, y]):
                visited[idx] = 1
                q.append((x, y))

    while q:
        cx, cy = q.popleft()
        pixels[cx, cy] = (255, 255, 255, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                nidx = ny * w + nx
                if not visited[nidx] and is_bg_color(*pixels[nx, ny]):
                    visited[nidx] = 1
                    q.append((nx, ny))

    return rgba


def remove_background(img_path):
    img = Image.open(img_path).convert("RGBA")
    if REMBG_AVAILABLE:
        return remove(img)
    return flood_fill_remove_bg(img, tolerance=30)


def create_sprite_sheet(eye_open_path, eye_close_path, output_path, target_size=(256, 256)):
    open_rgba = remove_background(eye_open_path)
    if eye_close_path and os.path.exists(eye_close_path):
        close_rgba = remove_background(eye_close_path)
    else:
        # 仅有单张睁眼设定图时，右帧先用柔和夜息微暗帧占位，待补齐 *_close 后自动替换
        close_rgba = open_rgba.copy()
        px_data = close_rgba.load()
        cw, ch = close_rgba.size
        for y in range(ch):
            for x in range(cw):
                r, g, b, a = px_data[x, y]
                if a > 0:
                    px_data[x, y] = (int(r * 0.92), int(g * 0.92), int(b * 0.96), a)

    open_trimmed, _ = trim_transparent_borders(open_rgba)
    close_trimmed, _ = trim_transparent_borders(close_rgba)

    final_canvas = Image.new("RGBA", (target_size[0] * 2, target_size[1]), (0, 0, 0, 0))
    for idx, trimmed_img in enumerate([open_trimmed, close_trimmed]):
        orig_w, orig_h = trimmed_img.size
        scale = min((target_size[0] - 24) / max(1, orig_w), (target_size[1] - 16) / max(1, orig_h))
        new_w, new_h = max(1, int(orig_w * scale)), max(1, int(orig_h * scale))
        resized = trimmed_img.resize((new_w, new_h), Image.Resampling.LANCZOS)
        px = idx * target_size[0] + (target_size[0] - new_w) // 2
        py = target_size[1] - new_h - 4
        final_canvas.paste(resized, (px, py), resized)

    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    final_canvas.save(output_path, "WEBP", quality=86, method=6)
    print(f"[OK] Sprite sheet exported: {output_path} ({os.path.getsize(output_path) // 1024} KB)")


def resolve_output_dir(base_name, default_out_dir="./assets/characters"):
    if base_name in MAIN_PKG_CHARACTERS:
        return default_out_dir
    return SUBPKG_ROUTE.get(base_name, default_out_dir)


if __name__ == "__main__":
    raw_dir = "./docs/assets/characters/raw"
    single_dir = "./docs/assets/characters"
    default_out_dir = "./assets/characters"
    os.makedirs(default_out_dir, exist_ok=True)

    processed_bases = set()
    # 1. 优先处理 *_open + *_close 双帧原图
    for open_path in sorted(glob.glob(os.path.join(raw_dir, "*_open.*"))):
        base = os.path.basename(open_path).rsplit("_open.", 1)[0]
        close_candidates = glob.glob(os.path.join(raw_dir, f"{base}_close.*"))
        close_path = close_candidates[0] if close_candidates else None
        out_dir = resolve_output_dir(base, default_out_dir)
        create_sprite_sheet(open_path, close_path, os.path.join(out_dir, f"{base}_sheet.webp"))
        processed_bases.add(base)

    # 2. 兼容 31 张参考图包中的单人立绘（docs/assets/characters/char_01_panda.jpg 等）
    for img_path in sorted(glob.glob(os.path.join(single_dir, "char_*.*"))):
        if os.path.isdir(img_path):
            continue
        base = os.path.splitext(os.path.basename(img_path))[0]
        if base.endswith("_open") or base.endswith("_close") or base in processed_bases:
            continue
        out_dir = resolve_output_dir(base, default_out_dir)
        create_sprite_sheet(img_path, None, os.path.join(out_dir, f"{base}_sheet.webp"))
        processed_bases.add(base)

    print(f"[DONE] Processed {len(processed_bases)} dual-frame character sprite sheets.")
