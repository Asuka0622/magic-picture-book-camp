"""
全量组件高清拉满脚本：
1. 从 docs/assets/hd/ 已有高清母版（1024x1024 / 1264x848）以 Retina 2x 级（240-320px）重导所有 UI 与数学贴图
2. 4x 超采样（800x800 -> 200-220px）重绘全部 8 个残留 <120px 组件（device_stone、prop_moon/stone/water/wheat、seal_cloud/deer、sleep_bubble），
   彻底消灭所有模糊缩略图，同时严控主包体积 <= 2.5 MB。
"""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

from install_hd_sheets import crop_grid_cell, save_clean_webp

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HD_DIR = os.path.join(ROOT_DIR, "docs", "assets", "hd")


def save_supersampled(img_hi, rel_out, final_size):
    out_img = img_hi.resize(final_size, Image.Resampling.LANCZOS)
    out_path = os.path.join(ROOT_DIR, rel_out)
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    out_img.save(out_path, "WEBP", quality=90, method=6)
    print(f"[SS-HD] {rel_out}: {out_img.size[0]}x{out_img.size[1]} ({os.path.getsize(out_path)/1024:.1f} KB)")


def draw_hd_device_stone():
    """2.5D 国风青石圆槽底座（用于数学补给、几何、天平与八音盒槽位）"""
    S = 800
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    # 柔和落地水墨阴影
    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((86, 130, 714, 730), fill=(74, 63, 53, 72))
    shadow = shadow.filter(ImageFilter.GaussianBlur(24))
    im.alpha_composite(shadow)

    # 青石外缘厚边
    d.ellipse((78, 96, 722, 704), fill=(156, 166, 152, 255), outline=(88, 78, 66, 255), width=14)
    # 顶部暖青石面
    d.ellipse((86, 76, 714, 672), fill=(219, 224, 210, 255), outline=(96, 86, 72, 255), width=12)
    # 浅宣纸色凹槽盘心
    d.ellipse((142, 132, 658, 616), fill=(242, 238, 224, 255), outline=(148, 162, 146, 230), width=10)
    # 细微内圈高光
    d.arc((154, 144, 646, 604), 195, 345, fill=(255, 252, 244, 210), width=8)

    # 边角点缀三两片淡彩青苔点
    rng = random.Random(42)
    for cx, cy, r in [(148, 530, 24), (176, 558, 16), (636, 220, 20), (654, 252, 14)]:
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=(138, 166, 128, 175))
    for _ in range(36):
        ang = rng.uniform(0, math.tau)
        rad = rng.uniform(220, 285)
        px = int(400 + math.cos(ang) * rad)
        py = int(374 + math.sin(ang) * rad * 0.92)
        sr = rng.randint(3, 7)
        d.ellipse((px - sr, py - sr, px + sr, py + sr), fill=(120, 126, 114, 90))

    save_supersampled(im, "assets/math/device_stone.webp", (220, 220))


def draw_hd_prop_stone():
    """青苔山石（汉字造物：石/山/大/小）"""
    S = 800
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    shadow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.ellipse((96, 560, 704, 690), fill=(74, 63, 53, 80))
    shadow = shadow.filter(ImageFilter.GaussianBlur(22))
    im.alpha_composite(shadow)

    # 主青石轮廓
    poly = [(120, 580), (156, 360), (290, 210), (455, 180), (598, 286), (678, 470), (664, 590), (430, 628), (188, 616)]
    d.polygon(poly, fill=(182, 188, 174, 255), outline=(78, 68, 58, 255))
    d.line(poly + [poly[0]], fill=(78, 68, 58, 255), width=14, joint="curve")

    # 暗面水墨皴擦
    shade = [(445, 192), (590, 294), (668, 472), (656, 582), (452, 614), (420, 420)]
    d.polygon(shade, fill=(144, 152, 138, 185))
    # 顶部青苔淡绿晕染
    moss = [(264, 240), (350, 194), (468, 194), (536, 258), (470, 314), (352, 304), (274, 282)]
    d.polygon(moss, fill=(144, 174, 126, 200))
    # 石脚小草
    for bx, by, h in [(144, 592, 64), (170, 600, 46), (632, 586, 56), (656, 594, 42)]:
        d.line([(bx, by), (bx - 16, by - h)], fill=(104, 138, 96, 240), width=8)
        d.line([(bx, by), (bx + 14, by - h * 0.85)], fill=(116, 148, 104, 240), width=7)

    save_supersampled(im, "assets/props/prop_stone.webp", (220, 220))


def draw_hd_prop_moon():
    """柔和微笑弯月与水墨淡云（汉字造物：月/明/夜）"""
    S = 800
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))

    # 柔光晕
    glow = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    gd.ellipse((110, 110, 690, 690), fill=(252, 226, 142, 90))
    glow = glow.filter(ImageFilter.GaussianBlur(48))
    im.alpha_composite(glow)

    # 月牙本体（通过两圆差集精准裁出）
    moon_layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    md = ImageDraw.Draw(moon_layer)
    md.ellipse((150, 120, 650, 620), fill=(250, 222, 132, 255), outline=(120, 92, 56, 255), width=14)
    cut = Image.new("L", (S, S), 255)
    cd = ImageDraw.Draw(cut)
    cd.ellipse((308, 100, 742, 540), fill=0)
    moon_alpha = moon_layer.split()[-1]
    combined_alpha = Image.composite(moon_alpha, Image.new("L", (S, S), 0), cut)
    moon_layer.putalpha(combined_alpha)
    im.alpha_composite(moon_layer)

    d = ImageDraw.Draw(im)
    # 弯月内弧描边
    d.arc((308, 100, 742, 540), 112, 245, fill=(120, 92, 56, 255), width=12)
    # 柔和闭眼微笑与小腮红
    d.arc((245, 345, 315, 395), 10, 170, fill=(96, 72, 48, 255), width=9)
    d.ellipse((220, 392, 266, 424), fill=(238, 166, 154, 140))
    d.arc((272, 412, 326, 448), 15, 165, fill=(96, 72, 48, 255), width=8)

    # 淡墨祥云点缀
    for cx, cy, rx, ry in [(510, 490, 86, 36), (576, 474, 58, 28), (464, 502, 52, 24)]:
        d.ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=(228, 234, 232, 215), outline=(130, 144, 146, 180), width=6)
    # 闪亮小星
    for sx, sy, sr in [(540, 245, 22), (618, 325, 14), (470, 190, 12)]:
        d.polygon([(sx, sy - sr), (sx + sr * 0.32, sy - sr * 0.32), (sx + sr, sy), (sx + sr * 0.32, sy + sr * 0.32),
                   (sx, sy + sr), (sx - sr * 0.32, sy + sr * 0.32), (sx - sr, sy), (sx - sr * 0.32, sy - sr * 0.32)],
                  fill=(248, 216, 118, 245), outline=(156, 122, 62, 220))

    save_supersampled(im, "assets/props/prop_moon.webp", (220, 220))


def draw_hd_prop_water():
    """蜿蜒青瓷水墨溪流（汉字造物：水/河/泉/冰/雨）"""
    S = 800
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    pts = []
    for i in range(60):
        t = i / 59.0
        y = 110 + t * 580
        x = 400 + math.sin(t * math.pi * 2.3) * (110 + t * 65)
        half_w = 24 + t * 72
        pts.append((x, y, half_w))

    left_edge = [(x - w, y) for x, y, w in pts]
    right_edge = [(x + w, y) for x, y, w in reversed(pts)]
    river_poly = left_edge + right_edge
    d.polygon(river_poly, fill=(142, 190, 192, 238))
    d.line(left_edge, fill=(84, 122, 126, 255), width=10, joint="curve")
    d.line(list(reversed(right_edge)), fill=(84, 122, 126, 255), width=10, joint="curve")

    # 溪流白色水纹线
    for offset_ratio in (-0.32, 0.0, 0.30):
        ripple = [(x + w * offset_ratio, y) for x, y, w in pts[6::2]]
        d.line(ripple, fill=(242, 248, 246, 200), width=7, joint="curve")

    save_supersampled(im, "assets/props/prop_water.webp", (220, 220))


def draw_hd_prop_wheat():
    """扎捆金色稻麦束（汉字造物：禾/麦/谷/丰/收/秋/米）"""
    S = 800
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)

    angles = [-0.55, -0.36, -0.18, 0.0, 0.18, 0.36, 0.55]
    cx, cy = 400, 490

    # 麦秆束
    for a in angles:
        top_x = cx + math.sin(a) * 290
        top_y = cy - math.cos(a) * 290
        bot_x = cx - math.sin(a) * 185
        bot_y = cy + math.cos(a) * 185
        d.line([(bot_x, bot_y), (top_x, top_y)], fill=(192, 148, 66, 255), width=16)
        d.line([(bot_x, bot_y), (top_x, top_y)], fill=(122, 92, 44, 255), width=4)

        # 麦穗饱满金粒
        for k in range(5):
            t = 0.52 + k * 0.11
            gx = cx + math.sin(a) * (290 * t)
            gy = cy - math.cos(a) * (290 * t)
            for side in (-1, 1):
                px = gx + math.cos(a) * side * 24
                py = gy + math.sin(a) * side * 24
                d.ellipse((px - 22, py - 15, px + 22, py + 15), fill=(235, 184, 72, 255), outline=(136, 98, 42, 255), width=6)

    # 中腰草绳扎结
    d.rounded_rectangle((318, 456, 482, 524), radius=22, fill=(196, 120, 68, 255), outline=(104, 62, 34, 255), width=10)
    d.line([(334, 490), (466, 490)], fill=(120, 72, 40, 230), width=8)

    save_supersampled(im, "assets/props/prop_wheat.webp", (220, 220))


def draw_hd_seal_cloud():
    """朱砂传统祥云方印（高清 180x180）"""
    S = 720
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    red = (196, 68, 46, 245)

    d.rounded_rectangle((70, 70, 650, 650), radius=42, fill=(248, 242, 228, 220), outline=red, width=32)
    d.rounded_rectangle((116, 116, 604, 604), radius=24, outline=red, width=10)

    # 祥云卷纹
    d.arc((180, 210, 420, 410), 170, 355, fill=red, width=28)
    d.arc((310, 240, 540, 430), 185, 360, fill=red, width=28)
    d.line([(178, 370), (542, 370)], fill=red, width=28)
    d.arc((185, 370, 355, 510), 0, 210, fill=red, width=26)
    d.arc((360, 370, 535, 510), 330, 180, fill=red, width=26)

    save_supersampled(im, "assets/ui/seal_cloud.webp", (180, 180))


def draw_hd_seal_deer():
    """朱砂瑞鹿祥圆印（高清 180x180）"""
    S = 720
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    red = (196, 68, 46, 245)

    d.ellipse((64, 64, 656, 656), fill=(248, 242, 228, 220), outline=red, width=32)
    d.ellipse((112, 112, 608, 608), outline=red, width=10)

    # 剪纸风灵动小鹿剪影
    d.ellipse((230, 330, 455, 445), fill=red)  # 鹿身
    d.polygon([(385, 360), (435, 240), (482, 250), (440, 375)], fill=red)  # 鹿颈
    d.ellipse((428, 212, 524, 278), fill=red)  # 鹿头
    # 鹿角
    d.line([(452, 218), (430, 148), (398, 134)], fill=red, width=16)
    d.line([(472, 216), (488, 146), (522, 136)], fill=red, width=16)
    # 鹿腿与小尾
    for lx1, lx2 in [(266, 248), (308, 304), (396, 408), (432, 462)]:
        d.line([(lx1, 422), (lx2, 548)], fill=red, width=22)
    d.ellipse((202, 342, 248, 384), fill=red)

    save_supersampled(im, "assets/ui/seal_deer.webp", (180, 180))


def draw_hd_sleep_bubble():
    """清透水墨睡眠气泡（高清 160x160）"""
    S = 640
    im = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.ellipse((64, 64, 576, 576), fill=(224, 240, 242, 115), outline=(126, 164, 174, 230), width=16)
    d.arc((116, 116, 524, 524), 205, 265, fill=(255, 255, 255, 235), width=22)
    d.ellipse((196, 168, 236, 208), fill=(255, 255, 255, 230))
    d.arc((126, 126, 514, 514), 30, 95, fill=(168, 204, 210, 160), width=14)
    save_supersampled(im, "assets/ui/sleep_bubble.webp", (160, 160))


def reexport_retina_from_hd_masters():
    """将已有高清母版提升至 Retina 2x 级（220-320px）导出"""
    ui_im = Image.open(os.path.join(HD_DIR, "ui_lanterns_gates.jpg")).convert("RGB")
    math_im = Image.open(os.path.join(HD_DIR, "math_kit.jpg")).convert("RGB")
    props2_im = Image.open(os.path.join(HD_DIR, "props_set2.jpg")).convert("RGB")
    owl_im = Image.open(os.path.join(HD_DIR, "animals_13_15_owl.jpg")).convert("RGB")

    save_clean_webp(crop_grid_cell(owl_im, 2, 2, 1, 1, inset=0.04), "assets/ui/owl_seal.webp", max_dim=240)
    for r, c, rel in [
        (0, 0, "assets/ui/lantern_on.webp"),
        (0, 1, "assets/ui/lantern_off.webp"),
        (0, 2, "assets/ui/gate_cloud.webp"),
        (1, 0, "assets/ui/gate_bamboo.webp"),
        (1, 1, "assets/ui/gate_lantern.webp"),
        (1, 2, "assets/ui/gate_boat.webp"),
    ]:
        save_clean_webp(crop_grid_cell(ui_im, 2, 3, r, c, inset=0.03), rel, max_dim=220)

    for r, c, rel, max_d in [
        (0, 0, "assets/math/item_fish.webp", 240),
        (0, 1, "assets/math/item_lotus.webp", 240),
        (0, 2, "assets/math/item_honey.webp", 240),
        (1, 0, "assets/math/item_carrot.webp", 240),
        (1, 1, "assets/math/device_scale.webp", 320),
        (1, 2, "assets/math/device_musicbox.webp", 320),
    ]:
        save_clean_webp(crop_grid_cell(math_im, 2, 3, r, c, inset=0.03), rel, max_dim=max_d)

    for r, c, rel, max_d in [
        (0, 0, "assets/props/prop_earth.webp", 220),
        (0, 1, "assets/props/prop_bird.webp", 220),
        (0, 2, "assets/props/prop_nest.webp", 220),
        (1, 0, "assets/props/prop_plum.webp", 220),
        (1, 1, "assets/props/prop_lantern.webp", 220),
        (1, 2, "assets/ui/ink_brush.webp", 220),
    ]:
        save_clean_webp(crop_grid_cell(props2_im, 2, 3, r, c, inset=0.03), rel, max_dim=max_d)


def main():
    reexport_retina_from_hd_masters()
    draw_hd_device_stone()
    draw_hd_prop_stone()
    draw_hd_prop_moon()
    draw_hd_prop_water()
    draw_hd_prop_wheat()
    draw_hd_seal_cloud()
    draw_hd_seal_deer()
    draw_hd_sleep_bubble()
    print("[DONE] All components upgraded to HD / Retina 2x!")


if __name__ == "__main__":
    main()
