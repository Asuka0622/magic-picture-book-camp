"""
一键导入 31 张参考图母版包（默认扫描桌面 `魔法绘本营地_参考图` 或指定目录）到 docs/assets/，
并自动执行四季背景切图、15 只动物去背合图与 validate.js 门禁校验。

用法：
  python scripts/import_reference_pack.py
  python scripts/import_reference_pack.py "C:/Users/Administrator/Desktop/魔法绘本营地_参考图"
"""
import os
import shutil
import subprocess
import sys

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOCS_ASSETS = os.path.join(ROOT_DIR, "docs", "assets")

EXPECTED_31_FILES = [
    # 四季长卷底图（4）
    "ref_map_spring.jpg",
    "bg_summer_lotus.jpg",
    "bg_autumn_harvest.jpg",
    "bg_winter_plum.jpg",
    # 动物合照（2）
    "ref_characters_01_06.jpg",
    "ref_characters_07_15.jpg",
    # 建筑与庆典结局（3）
    "ref_buildings.jpg",
    "ref_night_celebration.jpg",
    "ref_four_seasons_finale.jpg",
    # UI 与玩法道具合集（7）
    "ui_elements_sheet.jpg",
    "ui_production_kit.jpg",
    "hanzi_morph_props.jpg",
    "hanzi_morph_props_02.jpg",
    "hanzi_morph_props_03_winter.jpg",
    "math_supply_items.jpg",
    "math_devices_sheet.jpg",
    # 15 只本土动物独立设定图（15）
    "characters/char_01_panda.jpg",
    "characters/char_02_cat.jpg",
    "characters/char_03_duck.jpg",
    "characters/char_04_koi.jpg",
    "characters/char_05_squirrel.jpg",
    "characters/char_06_crane.jpg",
    "characters/char_07_frog.jpg",
    "characters/char_08_bee.jpg",
    "characters/char_09_deer.jpg",
    "characters/char_10_monkey.jpg",
    "characters/char_11_rabbit.jpg",
    "characters/char_12_turtle.jpg",
    "characters/char_13_hedgehog.jpg",
    "characters/char_14_magpie.jpg",
    "characters/char_15_fox.jpg",
]


def main():
    default_src = os.path.join(os.path.expanduser("~"), "Desktop", "魔法绘本营地_参考图")
    src_dir = sys.argv[1] if len(sys.argv) > 1 else default_src

    os.makedirs(os.path.join(DOCS_ASSETS, "characters", "raw"), exist_ok=True)

    if os.path.isdir(src_dir) and os.path.abspath(src_dir) != os.path.abspath(DOCS_ASSETS):
        copied = 0
        for rel in EXPECTED_31_FILES:
            src_path = os.path.join(src_dir, rel)
            if os.path.exists(src_path):
                dst_path = os.path.join(DOCS_ASSETS, rel)
                os.makedirs(os.path.dirname(dst_path), exist_ok=True)
                shutil.copy2(src_path, dst_path)
                copied += 1
        print(f"[IMPORT] Copied {copied} files from {src_dir} -> {DOCS_ASSETS}")
    else:
        print(f"[INFO] Scanning existing docs/assets/ directly ({DOCS_ASSETS})")

    present = [rel for rel in EXPECTED_31_FILES if os.path.exists(os.path.join(DOCS_ASSETS, rel))]
    missing = [rel for rel in EXPECTED_31_FILES if rel not in present]
    print(f"[STATUS] Reference Pack: {len(present)}/{len(EXPECTED_31_FILES)} files present.")
    if missing:
        print("[MISSING] Not yet archived:")
        for m in missing:
            print(f"  - {m}")

    subprocess.run([sys.executable, os.path.join(ROOT_DIR, "scripts", "process_backgrounds.py")], cwd=ROOT_DIR, check=True)
    subprocess.run([sys.executable, os.path.join(ROOT_DIR, "scripts", "process_sprites.py")], cwd=ROOT_DIR, check=True)
    subprocess.run(["node", os.path.join(ROOT_DIR, "scripts", "validate.js")], cwd=ROOT_DIR, check=True)


if __name__ == "__main__":
    main()
