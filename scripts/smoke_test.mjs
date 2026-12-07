import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Mock minimal WeChat Mini Game runtime for headless verification
const loadedSubpackages = [];
const mockContexts = [];

function createMockCtx2d() {
  const grad = { addColorStop() {} };
  return {
    save() {}, restore() {}, clearRect() {}, fillRect() {}, strokeRect() {}, rect() {},
    beginPath() {}, moveTo() {}, lineTo() {}, quadraticCurveTo() {}, arc() {}, closePath() {},
    fill() {}, stroke() {}, translate() {}, scale() {}, rotate() {}, drawImage() {},
    setLineDash() {}, fillText() {},
    measureText: (t) => ({ width: String(t).length * 14 }),
    createLinearGradient: () => grad,
    createRadialGradient: () => grad
  };
}

globalThis.wx = {
  createCanvas() {
    return {
      width: 960,
      height: 540,
      getContext: () => createMockCtx2d(),
      toTempFilePath: ({ success }) => success({ tempFilePath: 'mock://journal_750x1334.png' })
    };
  },
  createInnerAudioContext() {
    const c = {
      src: '', loop: false, volume: 1, paused: true, obeyMuteSwitch: true,
      _ended: [], _stop: [], _error: [],
      play() { this.paused = false; },
      stop() { this.paused = true; this._stop.forEach(fn => fn()); },
      destroy() {},
      onEnded(fn) { this._ended.push(fn); },
      offEnded(fn) { this._ended = this._ended.filter(f => f !== fn); },
      onStop(fn) { this._stop.push(fn); },
      onError(fn) { this._error.push(fn); },
      offError(fn) { this._error = this._error.filter(f => f !== fn); }
    };
    mockContexts.push(c);
    return c;
  },
  onTouchStart() {}, onTouchMove() {}, onTouchEnd() {}, onTouchCancel() {},
  loadSubpackage({ name, success }) {
    loadedSubpackages.push(name);
    if (success) success();
  }
};

const { default: AudioPoolManager } = await import('../src/core/AudioPoolManager.js');
const { default: TouchAdapter } = await import('../src/core/TouchAdapter.js');
const { default: DifficultyAdapter } = await import('../src/core/DifficultyAdapter.js');
const { default: GuidanceSystem } = await import('../src/core/GuidanceSystem.js');
const { default: SceneManager } = await import('../src/core/SceneManager.js');
const { AnimalAnimator, InkMorphEffect } = await import('../src/core/SpriteAnimator.js');
const { default: FogAudioGame } = await import('../src/gameplay/FogAudioGame.js');
const { default: HanziCanvasGame } = await import('../src/gameplay/HanziCanvasGame.js');
const { default: SupplyMathGame } = await import('../src/gameplay/SupplyMathGame.js');
const { default: AntiAddictionTimer } = await import('../src/parental/AntiAddictionTimer.js');
const { default: ParentGate } = await import('../src/parental/ParentGate.js');
const { default: JournalGenerator } = await import('../src/parental/JournalGenerator.js');

const curriculum = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/configs/curriculum_60.json'), 'utf8'));
const strokeLib = JSON.parse(fs.readFileSync(path.join(rootDir, 'src/configs/stroke_paths.json'), 'utf8'));

// 1. AudioPoolManager: obeyMuteSwitch = false & BGM ducking
const audioPool = new AudioPoolManager();
assert.equal(mockContexts.length, 4, '应创建 4 通道音频复用池');
for (const ctx of mockContexts) {
  assert.equal(ctx.obeyMuteSwitch, false, '音频上下文必须穿透 iOS 物理静音键');
}
audioPool.playVoice('assets/audio/test.mp3');
assert.ok(audioPool.bgm.volume < audioPool.bgmBaseVolume, '播报语音时应压低背景音乐');

// 2. TouchAdapter: 96px hitbox + Douglas-Peucker simplification
assert.equal(TouchAdapter.hitTest(50, 50, { x: 40, y: 40, w: 20, h: 20 }), true);
const densePts = Array.from({ length: 120 }, (_, i) => ({ x: i * 2, y: 50 + Math.sin(i * 0.2) * 0.5 }));
const simplified = TouchAdapter.simplifyStroke(densePts, 4.0);
assert.ok(simplified.length <= 10, `抽稀后点数过多: ${simplified.length}`);

// 3. SceneManager: 1.35x hanzi zoom + day 4/9/14 preload + 0.82x eye rest
const scene = new SceneManager(960, 540);
scene.focusStage('hanzi');
assert.equal(scene.targetZoom, 1.35, '画台阶段应推近至 1.35x 微距');
scene.setEyeRestOverview(true);
assert.equal(scene.targetZoom, 0.82, '远眺阶段应拉远至 0.82x');
scene.preloadNextSeasonIfNeeded(4);
scene.preloadNextSeasonIfNeeded(9);
scene.preloadNextSeasonIfNeeded(14);
assert.deepEqual(loadedSubpackages, ['sub_summer', 'sub_autumn', 'sub_winter']);

// 4. GuidanceSystem: 5s cue & 25s / 4-error auto assist
let cueCount = 0;
let assistCount = 0;
const guidance = new GuidanceSystem(audioPool);
guidance.startGuidance({ x: 100, y: 100 }, [{ x: 100, y: 100 }, { x: 200, y: 200 }], {
  onStage5Cue: () => { cueCount++; },
  onStage25AutoAssist: () => { assistCount++; }
});
guidance.update(5.1);
assert.equal(cueCount, 1, '闲置 5s 应触发动作提示');
guidance.update(20.0);
assert.equal(assistCount, 1, '闲置 25s 应触发萤火虫自动代劳');

guidance.startGuidance({ x: 100, y: 100 }, [], { onStage25AutoAssist: () => { assistCount++; } });
for (let i = 0; i < 4; i++) guidance.recordAttemptError();
assert.equal(assistCount, 2, '失误 4 次应触发萤火虫自动代劳');

// 5. AntiAddictionTimer: 15 min -> 20s auto eye rest -> resume -> 30 min sleep lock
let eyeStart = 0, eyeEnd = 0, sleepLocked = 0;
const timer = new AntiAddictionTimer({ daily_limit_minutes: 30, today_played_seconds: 899 }, audioPool, {
  onEyeRestStart: () => { eyeStart++; },
  onEyeRestEnd: () => { eyeEnd++; },
  onSleepLock: () => { sleepLocked++; }
});
timer.update(1.5);
assert.equal(eyeStart, 1, '满 15 分钟应进入远眺');
assert.equal(timer.isEyeResting, true);
timer.update(20.5);
assert.equal(eyeEnd, 1, '20 秒远眺结束应自动恢复');
assert.equal(timer.isEyeResting, false);
timer.elapsedSeconds = 1799.5;
timer.update(1.0);
assert.equal(sleepLocked, 1, '满 30 分钟应进入午休/晚安交还锁');
assert.equal(timer.isSleepLocked, true);

// 6. ParentGate: top-left (16, 16) seal + 3s hold + lock journal button
let journalOpened = 0;
const gate = new ParentGate(960, 540, audioPool, { onOpenJournal: () => { journalOpened++; } });
assert.deepEqual(gate.sealRect, { x: 16, y: 16, w: 96, h: 96 }, '家长印章必须位于左上角 x:16, y:16');
assert.equal(gate.onTouchStart({ x: 30, y: 30 }), true);
gate.update(3.1);
assert.equal(gate.state, 'challenge', '长按 3 秒应进入图形验证');
gate.handleLockedScreenTouch({ x: gate.lockJournalBtnRect.x + 50, y: gate.lockJournalBtnRect.y + 40 });
assert.equal(journalOpened, 1, '锁屏中央手账按钮应单点直达');

// 7. Traverse ALL 60 chapters (English Fog -> Hanzi Standard & Sprout -> Math Supply)
const dda = new DifficultyAdapter('standard');
assert.equal(curriculum.chapters.length, 60);
for (const ch of curriculum.chapters) {
  // English Fog
  let found = false;
  const fog = new FogAudioGame(720, 750, audioPool, {
    season: ch.season,
    target: { x: ch.english.targetPos.x, y: ch.english.targetPos.y, radius: 56 },
    onFound: () => { found = true; }
  });
  fog.handleErase(ch.english.targetPos.x, ch.english.targetPos.y);
  assert.equal(found, true, `[${ch.chapter_id}] 英语寻音未触发通关`);

  // Hanzi standard & sprout
  const entry = strokeLib.characters[ch.hanzi.char];
  assert.ok(entry && entry.standard.length > 0, `[${ch.chapter_id}] 缺少汉字笔顺`);
  let charDone = false;
  const hanzi = new HanziCanvasGame(entry.standard, {
    isSproutTier: ch.index % 3 === 0,
    sproutSimplifiedStrokes: entry.sprout,
    onCharComplete: () => { charDone = true; }
  });
  while (!hanzi.isFinished()) hanzi.autoCompleteNextStroke();
  assert.equal(charDone, true, `[${ch.chapter_id}] 汉字描红未完成`);

  // Math supply
  let mathDone = false;
  const math = new SupplyMathGame(audioPool, {
    mode: ch.math.mode,
    slots: ch.math.slots,
    items: ch.math.items,
    onComplete: () => { mathDone = true; }
  });
  let guard = 20;
  while (!math.isCompleted && guard-- > 0) math.autoPlaceNextItem();
  assert.equal(mathDone, true, `[${ch.chapter_id}] 数学补给 (${ch.math.mode}) 未完成`);
  math.render(createMockCtx2d());

  // Animator + InkMorph render sanity
  const anim = new AnimalAnimator(null, { x: ch.animal.worldPos.x, y: ch.animal.worldPos.y, label: ch.animal.name });
  anim.update(0.016);
  anim.render(createMockCtx2d());
}

// 8. JournalGenerator 750x1334 synthesis
const journal = new JournalGenerator();
const imgPath = await journal.generate({
  dateStr: '2026-12-03',
  childName: '豆豆',
  day: 20,
  playedMinutes: 30,
  learnedZh: ['雪', '梅', '春'],
  learnedEn: ['Cold panda!', 'Spring is coming!'],
  simplifiedStrokes: { '春': [[[82, 74], [218, 74]], [[150, 48], [62, 204]]] },
  isFinale: true
});
assert.equal(imgPath, 'mock://journal_750x1334.png');

// 9. InkMorphEffect Bezier arrival
let arrived = false;
const morph = new InkMorphEffect();
morph.triggerHanziMorph({ x: 1030, y: 455 }, { x: 200, y: 230 }, () => { arrived = true; });
morph.update(0.8);
assert.equal(arrived, true, '汉字造物贝塞尔飞入应正常到达');

console.log('[PASS] 全量白盒联调自测通过：9 大核心机制与全部 60 关闭环验证 100% 通过！');
