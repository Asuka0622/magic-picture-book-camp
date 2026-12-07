import AudioPoolManager from './src/core/AudioPoolManager.js';
import TouchAdapter from './src/core/TouchAdapter.js';
import DifficultyAdapter from './src/core/DifficultyAdapter.js';
import GuidanceSystem from './src/core/GuidanceSystem.js';
import SceneManager from './src/core/SceneManager.js';
import AmbientAtmosphere from './src/core/AmbientAtmosphere.js';
import { AnimalAnimator, InkMorphEffect } from './src/core/SpriteAnimator.js';
import FogAudioGame from './src/gameplay/FogAudioGame.js';
import HanziCanvasGame from './src/gameplay/HanziCanvasGame.js';
import SupplyMathGame from './src/gameplay/SupplyMathGame.js';
import AntiAddictionTimer from './src/parental/AntiAddictionTimer.js';
import ParentGate from './src/parental/ParentGate.js';
import JournalGenerator from './src/parental/JournalGenerator.js';
import curriculumData from './src/configs/curriculum_60.json';
import strokeLibrary from './src/configs/stroke_paths.json';

const SAVE_KEY = 'magic_picture_book_camp_v2_save';
const SCHEMA_VERSION = '1.1.0';

function getTodayStr() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function createDefaultSave() {
  const firstChapter = curriculumData.chapters[0];
  return {
    schema_version: SCHEMA_VERSION,
    first_launch_handoff_done: false,
    child_profile: {
      nickname: '宝贝',
      dda_tier: 'standard',
      daily_limit_minutes: 30,
      today_played_seconds: 0,
      last_active_date: getTodayStr()
    },
    chapter_snapshot: {
      day: firstChapter.day,
      chapter_id: firstChapter.chapter_id,
      sub_stage: 'english',
      stage_progress: {
        en_found: false,
        zh_completed_strokes: 0,
        math_placed_count: 0
      },
      permanent_props: [],
      updated_at: Math.floor(Date.now() / 1000)
    },
    parent_bindings: [],
    journal_records: {}
  };
}

function loadSave() {
  try {
    const raw = wx.getStorageSync(SAVE_KEY);
    if (raw && typeof raw === 'object' && raw.schema_version === SCHEMA_VERSION) {
      return raw;
    }
    if (typeof raw === 'string' && raw.trim()) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schema_version === SCHEMA_VERSION) return parsed;
    }
  } catch (e) {}
  return createDefaultSave();
}

function persistSave(saveState) {
  try {
    saveState.chapter_snapshot.updated_at = Math.floor(Date.now() / 1000);
    wx.setStorageSync(SAVE_KEY, saveState);
  } catch (e) {}
}

class MagicPictureBookCampApp {
  constructor() {
    this.canvas = wx.createCanvas();
    const sys = typeof wx.getWindowInfo === 'function' ? wx.getWindowInfo() : wx.getSystemInfoSync();
    this.screenWidth = Math.max(sys.windowWidth || 960, sys.windowHeight || 540);
    this.screenHeight = Math.min(sys.windowWidth || 960, sys.windowHeight || 540);
    if (sys.windowWidth && sys.windowHeight) {
      this.screenWidth = sys.windowWidth;
      this.screenHeight = sys.windowHeight;
    }

    this.dpr = Math.min(2, sys.pixelRatio || 1);
    this.canvas.width = Math.round(this.screenWidth * this.dpr);
    this.canvas.height = Math.round(this.screenHeight * this.dpr);
    this.ctx = this.canvas.getContext('2d');

    this.save = loadSave();
    this.audioPool = new AudioPoolManager();
    this.touch = new TouchAdapter(this.screenWidth, this.screenHeight);
    this.dda = new DifficultyAdapter(this.save.child_profile.dda_tier);
    this.guidance = new GuidanceSystem(this.audioPool);
    this.scene = new SceneManager(this.screenWidth, this.screenHeight);
    this.ambient = new AmbientAtmosphere(this.scene.worldWidth, this.scene.worldHeight);
    this.inkMorph = new InkMorphEffect();
    this.journalGenerator = new JournalGenerator();

    this.currentChapter = null;
    this.animalAnimator = null;
    this.fogGame = null;
    this.hanziGame = null;
    this.mathGame = null;
    this.chapterStartTime = Date.now();
    this.firstReactionRecorded = false;
    this.toastText = '';
    this.toastTimer = 0;
    this.propFlash = null;
    this.eyeRestBirdX = -60;
    this.journalPreviewUrl = '';
    this.isMorphing = false;
    this.uiSprites = {};
    this.mathSprites = { items: {}, devices: {} };
    this.propSprites = {};

    this.antiAddiction = new AntiAddictionTimer(this.save.child_profile, this.audioPool, {
      onEyeRestStart: () => {
        this.scene.setEyeRestOverview(true);
        this.eyeRestBirdX = -60;
      },
      onEyeRestEnd: () => {
        this.scene.setEyeRestOverview(false);
      },
      onSleepLock: () => {
        if (this.animalAnimator) this.animalAnimator.setState('sleep');
        this.guidance.stop();
        this._pushDailyReportSilently();
      },
      onPersist: (profilePatch) => {
        Object.assign(this.save.child_profile, profilePatch);
        persistSave(this.save);
      }
    });

    this.parentGate = new ParentGate(this.screenWidth, this.screenHeight, this.audioPool, {
      onEasterEggTap: () => {
        if (this.animalAnimator) this.animalAnimator.setState('happy');
      },
      onUnlocked: () => {
        this.parentGate.selectedLimitMinutes = this.save.child_profile.daily_limit_minutes;
      },
      onChangeLimit: (minutes) => {
        this.save.child_profile.daily_limit_minutes = minutes;
        this.antiAddiction.setDailyLimitMinutes(minutes);
        persistSave(this.save);
        this._showToast(`护眼时长已设为 ${minutes} 分钟`);
      },
      onOpenJournal: () => {
        this._openTodayJournal();
      },
      onHandoffComplete: (limitMinutes) => {
        this.save.first_launch_handoff_done = true;
        this.save.child_profile.daily_limit_minutes = limitMinutes;
        this.antiAddiction.setDailyLimitMinutes(limitMinutes);
        persistSave(this.save);
        const cfg = this.scene.seasonConfigs[this.scene.currentSeason];
        if (cfg && cfg.bgmPath) this.audioPool.playBgm(cfg.bgmPath);
      }
    });

    if (!this.save.first_launch_handoff_done) {
      this.parentGate.openFirstLaunchHandoff(this.save.child_profile.daily_limit_minutes);
    }

    this._bindTouch();
    this._bindLifecycle();
    this._preloadArtSprites().then(() => {
      this._loadChapterFromSnapshot();
    });

    this.lastFrameTime = Date.now();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  _bindLifecycle() {
    if (typeof wx.onShow === 'function') {
      wx.onShow(() => {
        this.antiAddiction.onAppShow();
      });
    }
    if (typeof wx.onHide === 'function') {
      wx.onHide(() => {
        this.antiAddiction.onAppHide();
        persistSave(this.save);
      });
    }
  }

  _bindTouch() {
    this.touch.on('start', (pt) => {
      if (this.journalPreviewUrl) {
        this.journalPreviewUrl = '';
        return;
      }

      if (this.antiAddiction.isEyeResting) return;

      if (this.antiAddiction.isSleepLocked) {
        this.parentGate.handleLockedScreenTouch(pt, () => {
          this.antiAddiction.playHandoffReminder();
          this._showToast('小动物们要休息啦，快把手机送回给爸爸妈妈吧！');
        });
        return;
      }

      if (this.parentGate.onTouchStart(pt)) return;
      if (this.isMorphing) return;

      this.guidance.notifyUserAction();
      if (!this.firstReactionRecorded) {
        this.firstReactionRecorded = true;
        this.dda.recordFirstReaction((Date.now() - this.chapterStartTime) / 1000);
      }

      const worldPt = this.scene.screenToWorld(pt.x, pt.y);
      this.ambient.spawnTouchTrail(worldPt.x, worldPt.y);

      // 全屏最大重听键：点击动物本身随时重播任务语音（纯声画反馈，无文字条）
      if (this.animalAnimator && TouchAdapter.hitTest(worldPt.x, worldPt.y, this.animalAnimator.getHitRect())) {
        this.animalAnimator.setState('happy');
        this.guidance.replayAnimalCue();
      }

      // 旧物入画永久留驻道具点击闪回
      if (this._tryTapPermanentProp(worldPt)) return;

      const stage = this.save.chapter_snapshot.sub_stage;
      if (stage === 'english' && this.fogGame) {
        this.fogGame.handleErase(worldPt.x, worldPt.y);
      } else if (stage === 'hanzi' && this.hanziGame) {
        this.hanziGame.onTouchStart(worldPt);
      } else if (stage === 'math' && this.mathGame) {
        this.mathGame.onTouchStart(worldPt);
      }
    });

    this.touch.on('move', (pt) => {
      if (this.antiAddiction.isEyeResting || this.antiAddiction.isSleepLocked) return;
      if (this.parentGate.state !== 'idle' || this.isMorphing) return;

      const worldPt = this.scene.screenToWorld(pt.x, pt.y);
      this.ambient.spawnTouchTrail(worldPt.x, worldPt.y);
      const stage = this.save.chapter_snapshot.sub_stage;
      if (stage === 'english' && this.fogGame) {
        this.fogGame.handleErase(worldPt.x, worldPt.y);
      } else if (stage === 'hanzi' && this.hanziGame) {
        this.hanziGame.onTouchMove(worldPt);
      } else if (stage === 'math' && this.mathGame) {
        this.mathGame.onTouchMove(worldPt);
      }
    });

    this.touch.on('end', (pt) => {
      if (this.parentGate.state === 'pressing') {
        this.parentGate.onTouchEnd();
        return;
      }
      if (this.antiAddiction.isEyeResting || this.antiAddiction.isSleepLocked) return;
      if (this.parentGate.state !== 'idle' || this.isMorphing) return;

      const worldPt = this.scene.screenToWorld(pt.x, pt.y);
      this.ambient.spawnTouchTrail(worldPt.x, worldPt.y);
      const stage = this.save.chapter_snapshot.sub_stage;
      if (stage === 'hanzi' && this.hanziGame) {
        this.hanziGame.onTouchEnd();
      } else if (stage === 'math' && this.mathGame) {
        this.mathGame.onTouchEnd(worldPt);
      }
    });
  }

  _tryTapPermanentProp(worldPt) {
    const props = this.save.chapter_snapshot.permanent_props || [];
    for (let i = 0; i < props.length; i++) {
      const chChar = props[i];
      const meta = curriculumData.chapters.find(c => c.hanzi.char === chChar);
      if (!meta) continue;
      const pos = meta.hanzi.propWorldPos;
      const rect = { x: pos.x - 32, y: pos.y - 32, w: 64, h: 64 };
      if (TouchAdapter.hitTest(worldPt.x, worldPt.y, rect)) {
        this.propFlash = { char: chChar, words: meta.hanzi.words, x: pos.x, y: pos.y, timer: 1.2 };
        this.audioPool.playVoice(meta.hanzi.voice);
        return true;
      }
    }
    return false;
  }

  async _loadChapterFromSnapshot() {
    const snap = this.save.chapter_snapshot;
    let chapter = curriculumData.chapters.find(c => c.chapter_id === snap.chapter_id);
    if (!chapter) chapter = curriculumData.chapters[0];
    this.currentChapter = chapter;
    this.chapterStartTime = Date.now();
    this.firstReactionRecorded = false;
    this.dda.onChapterStart();

    const seasonCfg = await this.scene.loadSeasonForDay(chapter.day);
    this.ambient.setSeason(chapter.season);
    if (this.save.first_launch_handoff_done && seasonCfg && seasonCfg.bgmPath) {
      this.audioPool.playBgm(seasonCfg.bgmPath);
    }

    const spriteImg = await this.scene._loadImage(chapter.animal.sprite);
    this.animalAnimator = new AnimalAnimator(spriteImg, {
      x: chapter.animal.worldPos.x,
      y: chapter.animal.worldPos.y,
      label: chapter.animal.name,
      color: chapter.animal.color
    });
    if (this.antiAddiction.isSleepLocked) {
      this.animalAnimator.setState('sleep');
    }

    const modifiers = this.dda.getModifiers();
    this._setupEnglishStage(chapter, modifiers, snap.stage_progress.en_found);
    this._setupHanziStage(chapter, modifiers, snap.stage_progress.zh_completed_strokes);
    this._setupMathStage(chapter, modifiers);

    const activeStage = snap.sub_stage === 'complete' ? 'english' : snap.sub_stage;
    this._enterSubStage(activeStage, true);
  }

  _setupEnglishStage(chapter, modifiers, preCleared) {
    this.fogGame = new FogAudioGame(720, 750, this.audioPool, {
      season: chapter.season,
      preCleared,
      target: {
        x: chapter.english.targetPos.x,
        y: chapter.english.targetPos.y,
        radius: modifiers.enFogTargetRadius
      },
      sfxSrc: chapter.english.sfx,
      phraseSrc: chapter.english.voice,
      onFound: () => {
        this.save.chapter_snapshot.stage_progress.en_found = true;
        this._recordJournalEn(chapter.english.phrase);
        if (this.animalAnimator) this.animalAnimator.setState('happy');
        this._enterSubStage('hanzi', false);
      }
    });
  }

  _setupHanziStage(chapter, modifiers, resumeStrokeIdx) {
    const cfg = this.scene.seasonConfigs[chapter.season];
    const center = cfg.zones.hanzi.platformCenter;
    const rawEntry = strokeLibrary.characters[chapter.hanzi.char] || strokeLibrary.characters['日'];
    const mapStroke = (stroke) =>
      stroke.map(pt => ({ x: center.x - 150 + pt.x, y: center.y - 150 + pt.y }));

    const standardStrokes = rawEntry.standard.map(mapStroke);
    const sproutStrokes = (rawEntry.sprout || []).map(mapStroke);

    this.hanziGame = new HanziCanvasGame(standardStrokes, {
      isSproutTier: modifiers.zhIsSprout,
      sproutSimplifiedStrokes: sproutStrokes,
      hitRadius: modifiers.zhStrokeHitRadius,
      resumeStrokeIdx,
      onStrokeComplete: (completedCount) => {
        this.save.chapter_snapshot.stage_progress.zh_completed_strokes = completedCount;
        persistSave(this.save);
        this._refreshHanziGuidance();
      },
      onInkFadeReset: () => {
        this.dda.recordStrokeReset();
        this.guidance.recordAttemptError();
      },
      onCharComplete: (simplifiedStrokes) => {
        this.guidance.stop();
        this._recordJournalZh(chapter.hanzi.char, simplifiedStrokes);
        this.audioPool.playVoice(chapter.hanzi.voice);

        // 旧物入画永久留驻：拉回全景 + 二次贝塞尔弧线飞入长卷
        this.isMorphing = true;
        this.scene.zoomOutToPanorama();
        this.inkMorph.triggerHanziMorph(
          { x: center.x, y: center.y },
          chapter.hanzi.propWorldPos,
          () => {
            this.isMorphing = false;
            const props = this.save.chapter_snapshot.permanent_props;
            if (!props.includes(chapter.hanzi.char)) props.push(chapter.hanzi.char);
            this._enterSubStage('math', false);
          }
        );
      }
    });
  }

  async _preloadArtSprites() {
    const load = (p) => this.scene._loadImage(p);
    const [
      owlSeal, lanternOn, lanternOff, certScroll, sealCloud, sealDeer, inkBrush,
      gateBamboo, gateLantern, gateBoat, gateCloud,
      itemFish, itemLotus, itemHoney, itemCarrot,
      deviceScale, deviceMusicbox, deviceStone,
      propMoon, propBoat, propWheat, propStone, propWater, propTree, propEarth, propBird, propNest, propPlum, propLantern
    ] = await Promise.all([
      load('assets/ui/owl_seal.webp'),
      load('assets/ui/lantern_on.webp'),
      load('assets/ui/lantern_off.webp'),
      load('assets/ui/cert_scroll.webp'),
      load('assets/ui/seal_cloud.webp'),
      load('assets/ui/seal_deer.webp'),
      load('assets/ui/ink_brush.webp'),
      load('assets/ui/gate_bamboo.webp'),
      load('assets/ui/gate_lantern.webp'),
      load('assets/ui/gate_boat.webp'),
      load('assets/ui/gate_cloud.webp'),
      load('assets/math/item_fish.webp'),
      load('assets/math/item_lotus.webp'),
      load('assets/math/item_honey.webp'),
      load('assets/math/item_carrot.webp'),
      load('assets/math/device_scale.webp'),
      load('assets/math/device_musicbox.webp'),
      load('assets/math/device_stone.webp'),
      load('assets/props/prop_moon.webp'),
      load('assets/props/prop_boat.webp'),
      load('assets/props/prop_wheat.webp'),
      load('assets/props/prop_stone.webp'),
      load('assets/props/prop_water.webp'),
      load('assets/props/prop_tree.webp'),
      load('assets/props/prop_earth.webp'),
      load('assets/props/prop_bird.webp'),
      load('assets/props/prop_nest.webp'),
      load('assets/props/prop_plum.webp'),
      load('assets/props/prop_lantern.webp')
    ]);

    this.uiSprites = {
      owlSeal, lanternOn, lanternOff, certScroll, sealCloud, sealDeer, inkBrush,
      gateIcons: { bamboo: gateBamboo, lantern: gateLantern, boat: gateBoat, cloud: gateCloud }
    };
    this.parentGate.setUiAssets(this.uiSprites);
    this.scene.inkBrushImage = inkBrush;
    this.ambient.setAssets({ lanternOn });

    this.mathSprites = {
      devices: { scale: deviceScale, musicbox: deviceMusicbox, stone: deviceStone },
      items: {
        supply: itemFish,
        lotus: itemLotus,
        stone: deviceStone,
        fruit: itemCarrot,
        pinecone: itemHoney,
        A: propPlum,
        B: propLantern,
        C: itemHoney,
        short: itemCarrot,
        medium: itemFish,
        long: propBoat,
        circle: itemLotus,
        rect: deviceStone,
        triangle: itemHoney,
        default: itemFish
      }
    };

    this.propSprites = {
      moon: propMoon, boat: propBoat, wheat: propWheat, stone: propStone,
      water: propWater, tree: propTree, earth: propEarth, bird: propBird,
      nest: propNest, plum: propPlum, lantern: propLantern
    };
  }

  _resolveHanziPropImage(chChar) {
    const p = this.propSprites;
    if ('月明夜'.includes(chChar)) return p.moon;
    if ('舟桥'.includes(chChar)) return p.boat;
    if ('禾麦谷丰收秋米'.includes(chChar)) return p.wheat;
    if ('石山大小'.includes(chChar)) return p.stone;
    if ('水河泉冰雨鱼'.includes(chChar)) return p.water;
    if ('木林森竹草叶春果风'.includes(chChar)) return p.tree;
    if ('土田上下虫手足'.includes(chChar)) return p.earth;
    if ('鸟友休目耳'.includes(chChar)) return p.bird;
    if ('家心口亭云'.includes(chChar)) return p.nest;
    if ('梅花红冬雪'.includes(chChar)) return p.plum;
    return p.lantern;
  }

  _setupMathStage(chapter) {
    const m = chapter.math;
    this.mathGame = new SupplyMathGame(this.audioPool, {
      mode: m.mode,
      slots: m.slots,
      items: m.items,
      sprites: this.mathSprites,
      successVoice: chapter.hanzi.voice,
      onItemPlaced: (filledCount) => {
        this.save.chapter_snapshot.stage_progress.math_placed_count = filledCount;
        persistSave(this.save);
        this._refreshMathGuidance();
      },
      onSoftReject: () => {
        this.dda.recordMathReject();
        this.guidance.recordAttemptError();
      },
      onComplete: () => {
        this.guidance.stop();
        this._onChapterComplete();
      }
    });
  }

  _enterSubStage(stageName, immediate = false) {
    this.save.chapter_snapshot.sub_stage = stageName;
    persistSave(this.save);
    this.scene.focusStage(stageName, immediate);

    if (stageName === 'english') {
      const target = this.currentChapter.english.targetPos;
      this.guidance.startGuidance(
        target,
        [
          { x: target.x - 110, y: target.y - 30 },
          { x: target.x + 90, y: target.y + 30 }
        ],
        {
          taskVoiceSrc: this.currentChapter.english.voice,
          onStage5Cue: () => {
            if (this.animalAnimator) this.animalAnimator.setState('happy');
          },
          onStage25AutoAssist: () => {
            if (this.fogGame) this.fogGame.autoReveal();
          }
        }
      );
    } else if (stageName === 'hanzi') {
      this._refreshHanziGuidance();
    } else if (stageName === 'math') {
      this._refreshMathGuidance();
    }
  }

  _refreshHanziGuidance() {
    if (!this.hanziGame || this.hanziGame.isFinished()) {
      this.guidance.stop();
      return;
    }
    const path = this.hanziGame.getCurrentStrokePath();
    if (path.length === 0) return;
    this.guidance.startGuidance(path[0], path, {
      taskVoiceSrc: this.currentChapter.hanzi.voice,
      onStage5Cue: () => {
        if (this.animalAnimator) this.animalAnimator.setState('happy');
      },
      onStage25AutoAssist: () => {
        if (this.hanziGame) this.hanziGame.autoCompleteNextStroke();
      }
    });
  }

  _refreshMathGuidance() {
    if (!this.mathGame || this.mathGame.isCompleted) {
      this.guidance.stop();
      return;
    }
    const hint = this.mathGame.getNextHintPair();
    if (!hint) return;
    this.guidance.startGuidance(hint.start, [hint.start, hint.end], {
      taskVoiceSrc: this.currentChapter.hanzi.voice,
      onStage5Cue: () => {
        if (this.animalAnimator) this.animalAnimator.setState('happy');
      },
      onStage25AutoAssist: () => {
        if (this.mathGame) this.mathGame.autoPlaceNextItem();
      }
    });
  }

  _onChapterComplete() {
    const newTier = this.dda.onChapterComplete();
    this.save.child_profile.dda_tier = newTier;
    const currIdx = this.currentChapter.index;

    // 通关第 4、9、14 天时静默预载下一季节分包
    if (currIdx % 3 === 0) {
      this.scene.preloadNextSeasonIfNeeded(this.currentChapter.day);
    }

    const nextChapter = curriculumData.chapters[currIdx] || null;
    if (!nextChapter) {
      this._openTodayJournal(true);
      this.save.chapter_snapshot.chapter_id = curriculumData.chapters[0].chapter_id;
      this.save.chapter_snapshot.day = 1;
    } else {
      this.save.chapter_snapshot.chapter_id = nextChapter.chapter_id;
      this.save.chapter_snapshot.day = nextChapter.day;
    }

    this.save.chapter_snapshot.sub_stage = 'english';
    this.save.chapter_snapshot.stage_progress = {
      en_found: false,
      zh_completed_strokes: 0,
      math_placed_count: 0
    };
    persistSave(this.save);
    this._loadChapterFromSnapshot();
  }

  _ensureTodayJournalRecord() {
    const today = getTodayStr();
    if (!this.save.journal_records[today]) {
      this.save.journal_records[today] = {
        day: this.currentChapter ? this.currentChapter.day : 1,
        season: this.currentChapter ? this.currentChapter.season : 'spring',
        learned_zh: [],
        learned_en: [],
        simplified_strokes: {}
      };
    }
    return this.save.journal_records[today];
  }

  _recordJournalEn(phrase) {
    const rec = this._ensureTodayJournalRecord();
    if (!rec.learned_en.includes(phrase)) rec.learned_en.push(phrase);
    persistSave(this.save);
  }

  _recordJournalZh(char, simplifiedStrokes) {
    const rec = this._ensureTodayJournalRecord();
    if (!rec.learned_zh.includes(char)) rec.learned_zh.push(char);
    rec.simplified_strokes[char] = simplifiedStrokes;
    persistSave(this.save);
  }

  async _openTodayJournal(isFinale = false) {
    const today = getTodayStr();
    const rec = this._ensureTodayJournalRecord();
    try {
      const pathOrUrl = await this.journalGenerator.generate({
        dateStr: today,
        childName: this.save.child_profile.nickname,
        day: rec.day,
        playedMinutes: Math.max(1, Math.round(this.antiAddiction.elapsedSeconds / 60)),
        learnedZh: rec.learned_zh,
        learnedEn: rec.learned_en,
        simplifiedStrokes: rec.simplified_strokes,
        parentTip: this.currentChapter ? this.currentChapter.parent_tip : '',
        isFinale
      });
      if (typeof wx.previewImage === 'function' && pathOrUrl) {
        wx.previewImage({ urls: [pathOrUrl] });
      } else {
        this.journalPreviewUrl = pathOrUrl;
      }
    } catch (e) {
      this._showToast('今日手账生成中，请稍后再试');
    }
  }

  _pushDailyReportSilently() {
    if (!wx.cloud || typeof wx.cloud.callFunction !== 'function') return;
    const today = getTodayStr();
    const rec = this._ensureTodayJournalRecord();
    wx.cloud.callFunction({
      name: 'pushDailyReport',
      data: {
        day: rec.day,
        dateStr: today,
        learnedSummary: `探索汉字：${rec.learned_zh.join('、') || '自然画卷'}`
      }
    }).catch(() => {});
  }

  _showToast(msg) {
    this.toastText = msg;
    this.toastTimer = 2.6;
  }

  _drawGateIcon(ctx, id, x, y, w, h) {
    const img = this.uiSprites && this.uiSprites.gateIcons ? this.uiSprites.gateIcons[id] : null;
    if (img) {
      ctx.drawImage(img, x, y, w, h);
      return;
    }
    ctx.save();
    ctx.fillStyle = '#7BA08A';
    ctx.strokeStyle = '#4A3F35';
    ctx.lineWidth = 3;
    const cx = x + w / 2;
    const cy = y + h / 2;
    if (id === 'bamboo') {
      ctx.fillRect(cx - 8, y + 6, 16, h - 12);
    } else if (id === 'lantern') {
      ctx.fillStyle = '#C84B31';
      ctx.beginPath();
      ctx.arc(cx, cy, w * 0.36, 0, Math.PI * 2);
      ctx.fill();
    } else if (id === 'boat') {
      ctx.fillStyle = '#C8A882';
      ctx.beginPath();
      ctx.moveTo(x + 6, cy);
      ctx.lineTo(x + w - 6, cy);
      ctx.lineTo(x + w - 16, y + h - 10);
      ctx.lineTo(x + 16, y + h - 10);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = '#8FA3A6';
      ctx.beginPath();
      ctx.arc(cx - 12, cy + 4, 16, 0, Math.PI * 2);
      ctx.arc(cx + 10, cy + 2, 18, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _loop() {
    const now = Date.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
    this.lastFrameTime = now;

    this._update(dt);
    this._render();
    requestAnimationFrame(this._loop);
  }

  _update(dt) {
    this.scene.update(dt);
    this.ambient.update(dt);
    this.parentGate.update(dt);
    this.inkMorph.update(dt);
    if (this.animalAnimator) this.animalAnimator.update(dt);

    if (this.parentGate.state === 'idle' && !this.journalPreviewUrl) {
      this.antiAddiction.update(dt);
    }

    if (this.antiAddiction.isEyeResting) {
      this.eyeRestBirdX += dt * 75;
      if (this.eyeRestBirdX > this.screenWidth + 80) this.eyeRestBirdX = -60;
    } else if (!this.antiAddiction.isSleepLocked && this.parentGate.state === 'idle') {
      this.guidance.update(dt);
      if (this.mathGame) this.mathGame.update(dt);
    }

    if (this.toastTimer > 0) this.toastTimer = Math.max(0, this.toastTimer - dt);
    if (this.propFlash) {
      this.propFlash.timer -= dt;
      if (this.propFlash.timer <= 0) this.propFlash = null;
    }
  }

  _render() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.clearRect(0, 0, this.screenWidth, this.screenHeight);

    // 1. 世界坐标系渲染（受 SceneManager 镜头平移与 1.35x 微距缩放控制）
    ctx.save();
    this.scene.applyCameraTransform(ctx);
    this.scene.renderBackground(ctx);
    this.ambient.renderWorldBack(ctx);
    this.scene.renderFocusMask(ctx);

    // 永久留驻旧物
    this._renderPermanentProps(ctx);

    // 主角动物
    if (this.animalAnimator) this.animalAnimator.render(ctx);

    // 三科玩法渲染
    if (this.fogGame) this.fogGame.render(ctx);
    if (this.hanziGame && this.save.chapter_snapshot.sub_stage === 'hanzi') {
      this.hanziGame.render(ctx);
    }
    if (this.mathGame && this.save.chapter_snapshot.sub_stage === 'math') {
      this.mathGame.render(ctx);
    }

    // 活态季节前景粒子（春雨/流萤/落枫/飘雪/指尖光尘）+ 引导与造物飞入
    this.ambient.renderWorldFront(ctx);
    this.guidance.render(ctx);
    this.inkMorph.render(ctx);
    ctx.restore();

    // 1.5 屏幕空间 2.5D 前景微视差摇曳枝叶
    if (this.parentGate.state !== 'handoff') {
      this.ambient.renderForegroundParallax(ctx, this.screenWidth, this.screenHeight, this.scene.cameraX);
    }

    // 2. 屏幕空间 HUD（右上角保留 >= 150x64 安全区给微信系统胶囊）
    this._renderTopLanternHud(ctx);
    this.parentGate.render(ctx, this._drawGateIcon.bind(this));

    // 3. 15 分钟 20 秒全自动远眺遮罩
    if (this.antiAddiction.isEyeResting) {
      this._renderEyeRestOverlay(ctx);
    }

    // 4. 30 分钟午休/晚安交还手机语音锁
    if (this.antiAddiction.isSleepLocked) {
      this._renderSleepLockOverlay(ctx);
    }

    // 5. 柔和提示条（仅在家长面板/锁屏时显示，儿童游玩态保持零文字纯净绘本画面）
    if (this.toastTimer > 0 && this.toastText && (this.parentGate.state === 'unlocked' || this.antiAddiction.isSleepLocked)) {
      ctx.save();
      ctx.fillStyle = 'rgba(74, 63, 53, 0.84)';
      const boxW = Math.min(this.screenWidth - 160, 560);
      ctx.fillRect((this.screenWidth - boxW) / 2, this.screenHeight - 76, boxW, 48);
      ctx.fillStyle = '#F6F1E3';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.toastText, this.screenWidth / 2, this.screenHeight - 45);
      ctx.restore();
    }

    ctx.restore();
  }

  _renderPermanentProps(ctx) {
    const props = this.save.chapter_snapshot.permanent_props || [];
    for (const chChar of props) {
      const meta = curriculumData.chapters.find(c => c.hanzi.char === chChar);
      if (!meta) continue;
      const pos = meta.hanzi.propWorldPos;
      const isFlashing = this.propFlash && this.propFlash.char === chChar;
      const scale = isFlashing ? 1.2 : 1.0;
      const propImg = this._resolveHanziPropImage(chChar);

      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.scale(scale, scale);
      if (propImg) {
        ctx.drawImage(propImg, -34, -34, 68, 68);
        // 平时纯画入景，仅在点击闪回 1.2s 时浮现一枚单字朱砂印记
        if (isFlashing) {
          ctx.fillStyle = 'rgba(246, 241, 227, 0.92)';
          ctx.strokeStyle = '#C84B31';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, -44, 18, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#C84B31';
          ctx.font = 'bold 18px serif';
          ctx.textAlign = 'center';
          ctx.fillText(chChar, 0, -38);
        }
      } else {
        ctx.fillStyle = 'rgba(246, 241, 227, 0.92)';
        ctx.strokeStyle = '#C84B31';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#C84B31';
        ctx.font = 'bold 26px serif';
        ctx.textAlign = 'center';
        ctx.fillText(chChar, 0, 9);
      }
      ctx.restore();
    }
  }

  _renderTopLanternHud(ctx) {
    if (!this.currentChapter || this.parentGate.state === 'handoff') return;
    const cfg = this.scene.seasonConfigs[this.currentChapter.season];
    const slotIdx = ['morning', 'noon', 'dusk'].indexOf(this.currentChapter.slot);
    const centerX = this.screenWidth * 0.48;

    // 儿童游玩态顶部仅保留 3 盏无文字纸灯笼进度点（纯净绘本风）
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const lx = centerX - 64 + i * 64;
      const ly = 38;
      const img = i <= slotIdx ? this.uiSprites.lanternOn : this.uiSprites.lanternOff;
      if (img) {
        ctx.globalAlpha = i <= slotIdx ? 1.0 : 0.58;
        ctx.drawImage(img, lx - 22, ly - 26, 44, 56);
        ctx.globalAlpha = 1.0;
      } else {
        ctx.fillStyle = i <= slotIdx ? cfg.lanternColor : 'rgba(140, 126, 112, 0.25)';
        ctx.beginPath();
        ctx.arc(lx, ly, 16, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _renderEyeRestOverlay(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(220, 236, 224, 0.52)';
    ctx.fillRect(0, 0, this.screenWidth, this.screenHeight);

    // 远眺飞鸟剪影（纯画面无文字，语音同步播报远眺引导）
    ctx.strokeStyle = '#4A3F35';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(this.eyeRestBirdX - 18, 160);
    ctx.quadraticCurveTo(this.eyeRestBirdX - 8, 146, this.eyeRestBirdX, 160);
    ctx.quadraticCurveTo(this.eyeRestBirdX + 8, 146, this.eyeRestBirdX + 18, 160);
    ctx.stroke();

    // 极简无文字呼吸倒计时圆环
    const progress = Math.max(0, Math.min(1, this.antiAddiction.eyeRestRemainingSec / 20.0));
    const cx = this.screenWidth / 2;
    const cy = this.screenHeight * 0.5;
    ctx.strokeStyle = 'rgba(123, 160, 138, 0.28)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7BA08A';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.stroke();
    ctx.restore();
  }

  _renderSleepLockOverlay(ctx) {
    const isNight = this.antiAddiction.lockMode === 'night';
    ctx.save();
    ctx.fillStyle = isNight ? 'rgba(34, 42, 62, 0.88)' : 'rgba(116, 144, 124, 0.86)';
    ctx.fillRect(0, 0, this.screenWidth, this.screenHeight);

    ctx.fillStyle = '#F6F1E3';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(isNight ? '夜晚晚安打烊时间' : '树荫午休时间', this.screenWidth / 2, this.screenHeight * 0.34);
    ctx.font = '26px sans-serif';
    ctx.fillText('小动物们要休息啦，快把手机送回给爸爸妈妈吧！', this.screenWidth / 2, this.screenHeight * 0.46);
    ctx.restore();

    this.parentGate.renderLockJournalButton(ctx);
  }
}

new MagicPictureBookCampApp();
