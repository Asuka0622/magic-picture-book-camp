const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(ROOT_DIR, 'src/configs/curriculum_60.json');
const STROKE_PATH = path.join(ROOT_DIR, 'src/configs/stroke_paths.json');
const GAME_JSON_PATH = path.join(ROOT_DIR, 'game.json');

const LIMITS = {
  MAIN_PKG_MAX: 2.5 * 1024 * 1024,
  SUB_PKG_MAX: 3.9 * 1024 * 1024,
  TOTAL_PKG_MAX: 19.5 * 1024 * 1024
};

const BANNED_KEYWORDS = ['课程', '教学', '大纲', '学前教育', '幼小衔接', '考试', '刷题', '练习题', '培训', '课时', '教材'];
let hasError = false;

function logError(msg) { console.error(`\x1b[31m[ERROR]\x1b[0m ${msg}`); hasError = true; }
function logOk(msg) { console.log(`\x1b[32m[PASS]\x1b[0m ${msg}`); }

function getDirSize(dirPath, ignoreDirs = []) {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (!ignoreDirs.includes(entry.name)) total += getDirSize(fullPath, ignoreDirs);
    } else {
      total += fs.statSync(fullPath).size;
    }
  }
  return total;
}

function collectTextFiles(dirPath, ignoreDirs = []) {
  if (!fs.existsSync(dirPath)) return [];
  const results = [];
  for (const entry of fs.readdirSync(dirPath, { withFileTypes: true })) {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) {
      if (!ignoreDirs.includes(entry.name)) {
        results.push(...collectTextFiles(fullPath, ignoreDirs));
      }
    } else if (/\.(js|json|md)$/i.test(entry.name)) {
      results.push(fullPath);
    }
  }
  return results;
}

function validate() {
  if (!fs.existsSync(GAME_JSON_PATH)) return logError('缺少根目录 game.json');
  const gameConfig = JSON.parse(fs.readFileSync(GAME_JSON_PATH, 'utf-8'));

  if (gameConfig.deviceOrientation !== 'landscape') {
    logError(`game.json 必须为横屏 (landscape)，当前: ${gameConfig.deviceOrientation}`);
  }

  const expectedSubs = ['sub_summer', 'sub_autumn', 'sub_winter'];
  const actualSubs = (gameConfig.subpackages || []).map(s => s.name);
  for (const name of expectedSubs) {
    if (!actualSubs.includes(name)) logError(`game.json 缺少分包声明: ${name}`);
  }

  const totalSize = getDirSize(ROOT_DIR, ['.git', 'node_modules', 'scripts', 'docs', 'cloudfunctions']);
  let subTotal = 0;

  for (const sub of (gameConfig.subpackages || [])) {
    const subDir = path.join(ROOT_DIR, sub.root);
    if (!fs.existsSync(subDir)) logError(`分包目录不存在: ${sub.root}`);
    const sz = getDirSize(subDir);
    subTotal += sz;
    if (sz > LIMITS.SUB_PKG_MAX) logError(`分包 [${sub.name}] 超标: ${(sz / 1048576).toFixed(2)} MB`);
    else logOk(`分包 [${sub.name}] 正常: ${(sz / 1048576).toFixed(2)} MB`);
  }

  const mainSize = totalSize - subTotal;
  if (mainSize > LIMITS.MAIN_PKG_MAX) logError(`主包超标: ${(mainSize / 1048576).toFixed(2)} MB`);
  else logOk(`主包正常: ${(mainSize / 1048576).toFixed(2)} MB`);

  if (totalSize > LIMITS.TOTAL_PKG_MAX) logError(`总包体积超标: ${(totalSize / 1048576).toFixed(2)} MB`);
  else logOk(`总包体积正常: ${(totalSize / 1048576).toFixed(2)} MB`);

  // 全仓库非脚本代码与配置敏感词扫描
  const textFiles = collectTextFiles(ROOT_DIR, ['.git', 'node_modules', 'scripts', 'docs', 'cloudfunctions']);
  for (const file of textFiles) {
    const raw = fs.readFileSync(file, 'utf-8');
    for (const kw of BANNED_KEYWORDS) {
      if (raw.includes(kw)) {
        logError(`文件 [${path.relative(ROOT_DIR, file)}] 发现审核敏感词: "${kw}"`);
      }
    }
  }
  logOk(`代码与配置文件敏感词扫描完成（共检查 ${textFiles.length} 个文件）`);

  // 校验 60 关配置与 60 字笔顺库一致性
  if (!fs.existsSync(CONFIG_PATH)) {
    logError('缺少 src/configs/curriculum_60.json');
  } else {
    const curriculum = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
    const chapters = curriculum.chapters || [];
    if (chapters.length !== 60) {
      logError(`curriculum_60.json 关卡数应为 60，当前为 ${chapters.length}`);
    } else {
      logOk('curriculum_60.json 完整包含 20 天 / 60 关');
    }

    if (!fs.existsSync(STROKE_PATH)) {
      logError('缺少 src/configs/stroke_paths.json');
    } else {
      const strokeLib = JSON.parse(fs.readFileSync(STROKE_PATH, 'utf-8'));
      const chars = strokeLib.characters || {};
      let missingStrokeCount = 0;
      for (const ch of chapters) {
        const hz = ch.hanzi && ch.hanzi.char;
        if (!hz || !chars[hz] || !Array.isArray(chars[hz].standard) || chars[hz].standard.length === 0) {
          logError(`关卡 [${ch.chapter_id}] 汉字 "${hz}" 缺失笔顺数据`);
          missingStrokeCount++;
        }
      }
      if (missingStrokeCount === 0) {
        logOk(`60 关汉字与 stroke_paths.json 笔顺库 100% 匹配（独立字数 ${Object.keys(chars).length}）`);
      }
    }

    // 校验四季背景与全剧音频死链
    const requiredAssets = [
      'assets/bg/bg_spring_bamboo.webp',
      'subpackages/sub_summer/bg/bg_summer_lotus.webp',
      'subpackages/sub_autumn/bg/bg_autumn_harvest.webp',
      'subpackages/sub_winter/bg/bg_winter_plum.webp',
      'assets/audio/bgm_spring.mp3',
      'subpackages/sub_summer/audio/bgm_summer.mp3',
      'subpackages/sub_autumn/audio/bgm_autumn.mp3',
      'subpackages/sub_winter/audio/bgm_winter.mp3',
      'assets/audio/sfx/wood_snap.mp3',
      'assets/audio/sfx/gentle_bounce.mp3',
      'assets/audio/sfx/firefly_assist.mp3',
      'assets/audio/sfx/eye_rest_20s.mp3',
      'assets/audio/sfx/handoff_to_parent.mp3',
      'assets/ui/badge_spring.webp',
      'assets/ui/badge_summer.webp',
      'assets/ui/badge_autumn.webp',
      'assets/ui/badge_winter.webp',
      'assets/ui/cert_scroll.webp',
      'assets/ui/seal_cloud.webp',
      'assets/ui/seal_deer.webp'
    ];
    for (let i = 1; i <= 10; i++) requiredAssets.push(`assets/audio/sfx/scale_${i}.mp3`);
    for (const ch of chapters) {
      requiredAssets.push(ch.english.sfx, ch.english.voice, ch.hanzi.voice);
    }

    let missingAssets = 0;
    for (const rel of new Set(requiredAssets)) {
      if (!fs.existsSync(path.join(ROOT_DIR, rel))) {
        logError(`资源死链（缺失文件）: ${rel}`);
        missingAssets++;
      }
    }
    if (missingAssets === 0) {
      logOk(`四季背景与全剧音频资源死链校验通过（共校验 ${new Set(requiredAssets).size} 个文件）`);
    }

    // 统计待美术组交付的动物立绘进度（不阻断白盒与音频阶段）
    const uniqueSprites = [...new Set(chapters.map(c => c.animal.sprite))];
    const presentSprites = uniqueSprites.filter(rel => fs.existsSync(path.join(ROOT_DIR, rel))).length;
    console.log(`\x1b[36m[INFO]\x1b[0m 动物双帧立绘已接入 ${presentSprites}/${uniqueSprites.length} 只（其余走白盒兜底，交付规范见 docs/ART_PRODUCTION_SPEC.md）`);
  }

  if (hasError) process.exit(1);
}

validate();
