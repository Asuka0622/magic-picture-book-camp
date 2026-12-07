# 《魔法绘本营地 · Magic Picture Book Camp》美术组全量出图与交付规范

**适用版本**：v2.0（四季完整版 · 20 天 / 60 关）  
**目标平台**：微信小程序 / 微信小游戏（横屏 Canvas 2D，世界画幅 `2048 × 750`）  
**统一美术风格**：中国传统淡彩水墨儿童绘本风（宣纸暖底 `#F6F1E3`、低饱和矿物质淡彩、柔和毛笔线稿、柔和留白、无任何印刷文字与现代塑料高光）。

---

## 一、 全局视觉红线与画幅规范

1. **零文字红线**：所有底图、角色、建筑、道具与图标中**绝对禁止出现任何中英文文字、数字或 UI 框**（所有文字与引导均由前端代码实时渲染）。
2. **右上角微信胶囊安全区**：四张横版长卷的右上角区域（逻辑尺寸 `≥ 150 × 64 px`）必须保持纯天空/淡云留白，禁止放置关键建筑或道具，避免被微信系统胶囊遮挡。
3. **左上角家长印章区**：左上角 `x: 16, y: 16`（`96 × 96 px`）固定放置“闭眼猫头鹰”家长印章，背景应保持低对比度。
4. **中区象形画台 `1.35x` 微距推近区**：四张长卷中区核心位置必须留出一块平整、浅色、无杂物的石案/画台平面（详见下表中心坐标），用于儿童 `1.35x` 放大描红，避免背景花纹干扰金色虚线笔顺。
5. **包体体积红线（交付转 WebP 后）**：
   - 主包（含引擎 + 音频 + 春季底图 + 前 6 只动物 + 通用 UI）：**总计 ≤ 2.5 MB**
   - 夏/秋/冬单个分包：**各 ≤ 3.9 MB**
   - 小游戏总包：**≤ 19.5 MB**

---

## 二、 交付总清单（30 张核心视觉母版图）

请美术组按以下精确路径归档母版文件至仓库 `docs/assets/`，归档后运行 `python scripts/process_backgrounds.py` 与 `python scripts/process_sprites.py` 即可自动完成缩放、去背、对齐与主分包路由。

### 1. 四季横版长卷底图（4 张）

- **母版规格**：宽屏横版 `≥ 2048 × 750`（建议 `3072 × 1125` 交付 JPG/PNG），程序将自动等比裁切并导出 `2048 × 750` WebP（`quality=82`，单张目标 `120–220 KB`）。
- **三段式构图契约（每张必须统一遵守）**：
  - **左区（英语寻音区，`x: 0–720`）**：林间/水畔/枫林/梅林隐蔽景致，动物默认站位 `(350, 545)`，上方叠加薄雾。
  - **中区（象形画台区，`x: 720–1340`）**：开阔平坦的浅色青石/宣纸石案，无复杂纹理。
  - **右区（数学补给区，`x: 1340–2048`）**：木码头、石拱桥、丰收院或暖灯雪亭，留出水平操作空间放置槽位与道具。

| 序号 | 季节篇章 | 母版归档路径（`docs/assets/`） | 导出运行路径（主/分包） | 主色调色板 | 中区画台中心坐标 |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 01 | 春雨竹林篇 | `docs/assets/ref_map_spring.jpg` | `assets/bg/bg_spring_bamboo.webp`（主包） | 竹青 `#7BA08A` / 宣纸 `#F6F1E3` / 远山青 `#89AC96` | `(1030, 455)` |
| 02 | 夏夜荷塘篇 | `docs/assets/bg_summer_lotus.jpg` | `subpackages/sub_summer/bg/bg_summer_lotus.webp` | 荷粉 `#E4989E` / 青瓷蓝 `#6F9EA4` / 萤火暖金 | `(1024, 440)` |
| 03 | 秋山丰收篇 | `docs/assets/bg_autumn_harvest.jpg` | `subpackages/sub_autumn/bg/bg_autumn_harvest.webp` | 稻金 `#E5A93C` / 红枫 `#C84B31` / 宣纸 `#F6F1E3` | `(1020, 470)` |
| 04 | 冬雪梅林篇 | `docs/assets/bg_winter_plum.jpg` | `subpackages/sub_winter/bg/bg_winter_plum.webp` | 雪白 `#F7F5F0` / 红梅 `#C84B31` / 黛灰 `#9AA9B5` | `(1024, 465)` |

---

### 2. 本土动物全阵容（15 只 × 双帧，外加 2 张四季合照母版）

- **单帧视觉规范**：
  - 3.5–6 岁低龄亲和圆润比例（头身比约 `1:1.2`），正面微侧（面向画卷右侧或正面），脚底平实站立。
  - **必须使用纯白实色背景（`#FFFFFF`）或直接交付透明背景 PNG**，禁止带地面阴影、草丛或渐变底（以保证自动抠图不损伤大熊猫、小白兔、白鹤的白色毛发）。
  - **双帧严格同位要求**：每只动物交付两张完全同姿势、同比例、同脚底位置的图：
    - `*_open.png`：睁眼微笑常态帧（用于待机呼吸、开心跳跃）
    - `*_close.png`：闭眼安睡帧（仅眼部闭合呈微笑弧线，用于午休/晚安睡眠呼吸与鼻尖水泡动画）
  - **脚底中心锚点（Bottom-Center Pivot）**：脚本会自动裁剪透明边并将动物脚底居中对齐至单帧 `256 × 256` 底部，横向拼合输出 `512 × 256` 透明 WebP（左帧睁眼、右帧闭眼，单张目标 `25–45 KB`）。

| 编号 | 动物名称 | 英文名 | 母版归档命名（放入 `docs/assets/characters/raw/`） | 自动导出运行路径（主/分包） |
| :--- | :--- | :--- | :--- | :--- |
| 01 | 大熊猫 | Panda | `char_01_panda_open.png` / `char_01_panda_close.png` | `assets/characters/char_01_panda_sheet.webp`（主包） |
| 02 | 小花猫 | Cat | `char_02_cat_open.png` / `char_02_cat_close.png` | `assets/characters/char_02_cat_sheet.webp`（主包） |
| 03 | 小黄鸭 | Duck | `char_03_duck_open.png` / `char_03_duck_close.png` | `assets/characters/char_03_duck_sheet.webp`（主包） |
| 04 | 锦鲤 | Koi | `char_04_koi_open.png` / `char_04_koi_close.png` | `assets/characters/char_04_koi_sheet.webp`（主包） |
| 05 | 小松鼠 | Squirrel | `char_05_squirrel_open.png` / `char_05_squirrel_close.png` | `assets/characters/char_05_squirrel_sheet.webp`（主包） |
| 06 | 白鹤 | Crane | `char_06_crane_open.png` / `char_06_crane_close.png` | `assets/characters/char_06_crane_sheet.webp`（主包） |
| 07 | 小青蛙 | Frog | `char_07_frog_open.png` / `char_07_frog_close.png` | `subpackages/sub_summer/characters/char_07_frog_sheet.webp` |
| 08 | 小蜜蜂 | Bee | `char_08_bee_open.png` / `char_08_bee_close.png` | `subpackages/sub_summer/characters/char_08_bee_sheet.webp` |
| 09 | 梅花鹿 | Deer | `char_09_deer_open.png` / `char_09_deer_close.png` | `subpackages/sub_summer/characters/char_09_deer_sheet.webp` |
| 10 | 金丝猴 | Monkey | `char_10_monkey_open.png` / `char_10_monkey_close.png` | `subpackages/sub_autumn/characters/char_10_monkey_sheet.webp` |
| 11 | 小白兔 | Rabbit | `char_11_rabbit_open.png` / `char_11_rabbit_close.png` | `subpackages/sub_autumn/characters/char_11_rabbit_sheet.webp` |
| 12 | 小乌龟 | Turtle | `char_12_turtle_open.png` / `char_12_turtle_close.png` | `subpackages/sub_autumn/characters/char_12_turtle_sheet.webp` |
| 13 | 小刺猬 | Hedgehog | `char_13_hedgehog_open.png` / `char_13_hedgehog_close.png` | `subpackages/sub_winter/characters/char_13_hedgehog_sheet.webp` |
| 14 | 喜鹊 | Magpie | `char_14_magpie_open.png` / `char_14_magpie_close.png` | `subpackages/sub_winter/characters/char_14_magpie_sheet.webp` |
| 15 | 小狐狸 | Fox | `char_15_fox_open.png` / `char_15_fox_close.png` | `subpackages/sub_winter/characters/char_15_fox_sheet.webp` |
| 16–17 | 动物合照（2 张） | Group Refs | `docs/assets/ref_characters_01_06.jpg`、`docs/assets/ref_characters_07_15.jpg` | 仅作比例与色感统一参考，不打包进运行时 |

---

### 3. 建筑、夜间庆典与冬季结局插画（3 张）

| 序号 | 母版归档路径 | 用途与尺寸建议 |
| :--- | :--- | :--- |
| 18 | `docs/assets/ref_buildings.jpg` | 营地核心建筑设定（竹林书屋、荷塘亭、秋收谷仓、暖灯梅亭），供四季长卷风格对齐 |
| 19 | `docs/assets/ref_night_celebration.jpg` | 30 分钟晚安打烊 / 节庆手账背景氛围参考（`1500 × 844`） |
| 20 | `docs/assets/ref_four_seasons_finale.jpg` | 第 20 天通关《四季大团圆》纪念手账顶部主视觉（导出 `750 × 420` WebP 至 `subpackages/sub_winter/ui/finale_banner.webp`） |

---

### 4. 无文字 UI 与玩法道具合集（7 张图集，透明底 PNG 切分导出 WebP）

每张合集请按**整齐网格留白排列（物品间距 ≥ 40px，无阴影重叠，纯白或透明背景）**，便于按连通域或网格批量裁切导出：

| 序号 | 母版归档路径 | 包含元素清单 | 单件推荐尺寸 | 运行归属 |
| :--- | :--- | :--- | :--- | :--- |
| 21 | `docs/assets/ui_elements_sheet.jpg` | 纸灯笼进度点（亮/灭 4 季色）、闭眼猫头鹰家长印章、手账朱砂边框角花 | `128 × 128` | `assets/ui/`（主包） |
| 22 | `docs/assets/ui_production_kit.jpg` | 家长验证 4 枚水墨图标（青竹 `bamboo`、纸灯笼 `lantern`、小木舟 `boat`、白云 `cloud`）、护眼远眺飞鸟剪影 | `128 × 128` | `assets/ui/`（主包） |
| 23 | `docs/assets/hanzi_morph_props.jpg` | 春季 15 字造物入画实物（日、舟、月、水、山、木、雨、竹、火、禾、田、土、石、鸟、风） | `128 × 128` | `assets/props/`（主包） |
| 24 | `docs/assets/hanzi_morph_props_02.jpg` | 夏秋 30 字造物入画实物（鱼、虫、云、口、目…、林、森、果、秋、丰、谷、米、麦、红、黄、夜） | `128 × 128` | `sub_summer` / `sub_autumn` |
| 25 | `docs/assets/hanzi_morph_props_03_winter.jpg` | 冬季 15 字造物入画实物（雪、冬、梅、冰、泉、上、下、大、小、暖灯、星、家、友、心、春） | `128 × 128` | `subpackages/sub_winter/props/` |
| 26 | `docs/assets/math_supply_items.jpg` | 数学补给可拖拽道具（竹果、莲子、红秋果、金秋果、松果、长/中/短木料、圆/方/三角青石板） | `128 × 128` | 按季分流 |
| 27 | `docs/assets/math_devices_sheet.jpg` | 数学互动装置（竹船货槽、双盘木天平底座与横梁、八音盒彩果挂架、断桥石槽） | `512 × 256` | 按季分流 |
| 28 | `docs/assets/ui_season_badges_kit.jpg` | 四季通关勋章（春竹/夏荷/秋杏/冬梅）、2.5D 古画卷毕业手账底卡、祥云/瑞鹿朱红小印章（已高清切分接入 `assets/ui/`） | `171–680px` | `assets/ui/`（主包） |

---

## 三、 音频与配音交付参考规范（程序已内置全量临时配音与音效，专业配音可直接同名覆盖）

- **统一编码**：MP3、采样率 `24000 Hz`、单声道（Mono）、码率 `32–48 kbps`，响度归一化 `-16 LUFS`，首尾静默裁切 `< 50ms`。
- **完整句原则**：所有 60 组英语短语与中文词组均为**完整句独立文件**，禁止词语碎片拼接。
- **核心系统语音（`assets/audio/sfx/`）**：
  - `scale_1.mp3` ～ `scale_10.mp3`：五声音阶逐级上行拨弦音（点数唱数反馈）
  - `wood_snap.mp3` / `gentle_bounce.mp3`：木块轻扣吸附音 / 轻柔回弹音
  - `firefly_assist.mp3`：*“没关系，小萤火虫来帮你一起完成啦！”*
  - `eye_rest_20s.mp3`：*“我们玩了好一会儿啦，跟着小鸟看看远处的绿树，休息二十秒吧！”*
  - `handoff_to_parent.mp3`：*“小动物们要休息啦，快把手机送回给爸爸妈妈吧！”*

---

## 四、 美术交付验收一键流水线

美术组将成图放入 `docs/assets/` 后，开发或美术同学只需在项目根目录执行以下 3 条命令即可自动转码、合图、按季分包并校验体积与合规红线：

```bash
# 1. 转换四季横版长卷至 2048x750 WebP 并放入主包与三大季节分包
python scripts/process_backgrounds.py

# 2. 自动去背（保护白色动物毛发）、脚底中心对齐并拼合 512x256 双帧透明 WebP
python scripts/process_sprites.py

# 3. 体积预算（主包<=2.5MB / 分包<=3.9MB）与合规门禁校验
node scripts/validate.js
```
