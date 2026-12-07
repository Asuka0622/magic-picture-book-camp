"""
将 docs/assets/ 下的 4 张四季横版长卷母版（1376x768）等比满幅适配为 2048x750 高画质 WebP，
并施加细腻水墨线稿锐化（UnsharpMask + quality=92），保持整幅画卷从左到右零拼缝、零拉伸条纹，
与 Retina 前景动物及 UI 组件保持统一锐度。
"""
import os
from PIL import Image, ImageFilter, ImageOps

TARGET_SIZE = (2048, 750)
WEBP_QUALITY = 92

BACKGROUND_MAP = [
    ("docs/assets/ref_map_spring.jpg", "assets/bg/bg_spring_bamboo.webp"),
    ("docs/assets/bg_summer_lotus.jpg", "subpackages/sub_summer/bg/bg_summer_lotus.webp"),
    ("docs/assets/bg_autumn_harvest.jpg", "subpackages/sub_autumn/bg/bg_autumn_harvest.webp"),
    ("docs/assets/bg_winter_plum.jpg", "subpackages/sub_winter/bg/bg_winter_plum.webp"),
]


def convert_background(src_path, dst_path):
    if not os.path.exists(src_path):
        print(f"[SKIP] Missing master background: {src_path}")
        return False

    img = Image.open(src_path).convert("RGB")
    fitted = ImageOps.fit(img, TARGET_SIZE, method=Image.Resampling.LANCZOS, centering=(0.5, 0.56))
    # 细腻水墨笔触增强，消除 WebP 压糊并统一前景/背景清晰度
    crisp = fitted.filter(ImageFilter.UnsharpMask(radius=1.5, percent=155, threshold=2))
    os.makedirs(os.path.dirname(dst_path), exist_ok=True)
    crisp.save(dst_path, "WEBP", quality=WEBP_QUALITY, method=6)
    kb = os.path.getsize(dst_path) / 1024
    print(f"[OK] {os.path.basename(src_path)} -> {dst_path} ({TARGET_SIZE[0]}x{TARGET_SIZE[1]}, {kb:.1f} KB)")
    return True


def main():
    root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    count = 0
    for src_rel, dst_rel in BACKGROUND_MAP:
        if convert_background(os.path.join(root_dir, src_rel), os.path.join(root_dir, dst_rel)):
            count += 1
    print(f"[DONE] Exported {count}/{len(BACKGROUND_MAP)} full-bleed crisp 2048x750 scrolls.")


if __name__ == "__main__":
    main()
