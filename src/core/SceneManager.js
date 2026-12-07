export default class SceneManager {
  constructor(screenWidth, screenHeight) {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.worldWidth = 2048;
    this.worldHeight = 750;
    this.baseScale = this.screenHeight / this.worldHeight;

    this.cameraX = 0;
    this.targetCameraX = 0;
    this.focusWorldX = Math.min(this.worldWidth / 2, (this.screenWidth / this.baseScale) / 2);
    this.targetFocusWorldX = this.focusWorldX;
    this.focusWorldY = this.worldHeight / 2;
    this.targetFocusWorldY = this.focusWorldY;
    this.zoom = 1.0;
    this.targetZoom = 1.0;
    this.focusCenterX = screenWidth / 2;
    this.focusCenterY = screenHeight / 2;

    this.currentSeason = 'spring';
    this.activeZone = 'english';
    this.bgImage = null;
    this.inkBrushImage = null;
    this.waterTime = 0;
    this.subpackageLoaded = { spring: true, summer: false, autumn: false, winter: false };

    this.seasonConfigs = {
      spring: {
        dayRange: [1, 5],
        subpackage: null,
        bgPath: 'assets/bg/bg_spring_bamboo.webp',
        bgmPath: 'assets/audio/bgm_spring.mp3',
        lanternColor: '#7BA08A',
        waterBand: { x: 1120, y: 470, w: 928, h: 280, amp: 4.5, speed: 2.1 },
        palette: { skyTop: '#EEF4EC', skyBottom: '#F6F1E3', hillFar: '#B5CBBF', hillNear: '#89AC96', ground: '#DCE6D5', accent: '#7BA08A', label: '春雨竹林篇' },
        zones: {
          english: { x: 0, w: 720, cameraX: 0 },
          hanzi: { x: 720, w: 620, cameraX: 560, platformCenter: { x: 1030, y: 455 } },
          math: { x: 1340, w: 708, cameraX: Math.max(0, 2048 - screenWidth) }
        }
      },
      summer: {
        dayRange: [6, 10],
        subpackage: 'sub_summer',
        bgPath: 'subpackages/sub_summer/bg/bg_summer_lotus.webp',
        bgmPath: 'subpackages/sub_summer/audio/bgm_summer.mp3',
        lanternColor: '#E4989E',
        waterBand: { x: 0, y: 460, w: 2048, h: 290, amp: 5.0, speed: 1.8 },
        palette: { skyTop: '#E4EEF0', skyBottom: '#F5EFE3', hillFar: '#9DBCC2', hillNear: '#6F9EA4', ground: '#CFE0DB', accent: '#E4989E', label: '夏夜荷塘篇' },
        zones: {
          english: { x: 0, w: 720, cameraX: 0 },
          hanzi: { x: 720, w: 620, cameraX: 560, platformCenter: { x: 1024, y: 440 } },
          math: { x: 1340, w: 708, cameraX: Math.max(0, 2048 - screenWidth) }
        }
      },
      autumn: {
        dayRange: [11, 15],
        subpackage: 'sub_autumn',
        bgPath: 'subpackages/sub_autumn/bg/bg_autumn_harvest.webp',
        bgmPath: 'subpackages/sub_autumn/audio/bgm_autumn.mp3',
        lanternColor: '#E5A93C',
        waterBand: null,
        palette: { skyTop: '#F6EAD7', skyBottom: '#F8F2E6', hillFar: '#D8B384', hillNear: '#C28D58', ground: '#EAD9BE', accent: '#E5A93C', label: '秋山丰收篇' },
        zones: {
          english: { x: 0, w: 720, cameraX: 0 },
          hanzi: { x: 720, w: 620, cameraX: 560, platformCenter: { x: 1020, y: 470 } },
          math: { x: 1340, w: 708, cameraX: Math.max(0, 2048 - screenWidth) }
        }
      },
      winter: {
        dayRange: [16, 20],
        subpackage: 'sub_winter',
        bgPath: 'subpackages/sub_winter/bg/bg_winter_plum.webp',
        bgmPath: 'subpackages/sub_winter/audio/bgm_winter.mp3',
        lanternColor: '#C84B31',
        waterBand: { x: 1260, y: 500, w: 788, h: 250, amp: 3.6, speed: 1.5 },
        palette: { skyTop: '#E9EEF2', skyBottom: '#F7F5F0', hillFar: '#BFCAD2', hillNear: '#9AA9B5', ground: '#EFECE6', accent: '#C84B31', label: '冬雪梅林篇' },
        zones: {
          english: { x: 0, w: 720, cameraX: 0 },
          hanzi: { x: 720, w: 620, cameraX: 560, platformCenter: { x: 1024, y: 465 } },
          math: { x: 1340, w: 708, cameraX: Math.max(0, 2048 - screenWidth) }
        }
      }
    };
  }

  resolveSeasonByDay(day) {
    if (day <= 5) return 'spring';
    if (day <= 10) return 'summer';
    if (day <= 15) return 'autumn';
    return 'winter';
  }

  preloadNextSeasonIfNeeded(completedDay) {
    const preloadMap = { 4: 'summer', 9: 'autumn', 14: 'winter' };
    const nextSeason = preloadMap[completedDay];
    if (!nextSeason || this.subpackageLoaded[nextSeason]) return;

    const subName = this.seasonConfigs[nextSeason].subpackage;
    if (typeof wx !== 'undefined' && wx.loadSubpackage && subName) {
      wx.loadSubpackage({
        name: subName,
        success: () => { this.subpackageLoaded[nextSeason] = true; }
      });
    }
  }

  async loadSeasonForDay(day) {
    const season = this.resolveSeasonByDay(day);
    this.currentSeason = season;
    const cfg = this.seasonConfigs[season];

    if (cfg.subpackage && !this.subpackageLoaded[season] && typeof wx !== 'undefined' && wx.loadSubpackage) {
      await new Promise((resolve) => {
        wx.loadSubpackage({
          name: cfg.subpackage,
          success: () => { this.subpackageLoaded[season] = true; resolve(); },
          fail: () => resolve()
        });
      });
    }

    this.bgImage = await this._loadImage(cfg.bgPath);
    return cfg;
  }

  focusStage(stageName, immediate = false) {
    const cfg = this.seasonConfigs[this.currentSeason];
    const zone = cfg.zones[stageName];
    if (!zone) return;

    this.activeZone = stageName;
    const visibleWorldW = this.screenWidth / this.baseScale;
    const minFocusX = Math.min(this.worldWidth / 2, visibleWorldW / 2);
    const maxFocusX = Math.max(this.worldWidth / 2, this.worldWidth - visibleWorldW / 2);

    if (stageName === 'hanzi' && zone.platformCenter) {
      this.targetZoom = 1.35; // 微距推近防止手机小屏手指遮挡
      this.targetFocusWorldX = zone.platformCenter.x;
      this.targetFocusWorldY = zone.platformCenter.y;
      this.focusCenterX = this.screenWidth / 2;
      this.focusCenterY = this.screenHeight * 0.54;
    } else {
      this.targetZoom = 1.0;
      const desiredCenterX = stageName === 'english' ? 360 : stageName === 'math' ? 1690 : zone.x + zone.w / 2;
      this.targetFocusWorldX = Math.max(minFocusX, Math.min(maxFocusX, desiredCenterX));
      this.targetFocusWorldY = this.worldHeight / 2;
      this.focusCenterX = this.screenWidth / 2;
      this.focusCenterY = this.screenHeight / 2;
    }

    this.targetCameraX = Math.max(0, this.targetFocusWorldX - visibleWorldW / 2);

    if (immediate) {
      this.cameraX = this.targetCameraX;
      this.focusWorldX = this.targetFocusWorldX;
      this.focusWorldY = this.targetFocusWorldY;
      this.zoom = this.targetZoom;
    }
  }

  zoomOutToPanorama() {
    this.targetZoom = 1.0;
    this.targetFocusWorldY = this.worldHeight / 2;
    this.focusCenterY = this.screenHeight / 2;
  }

  setEyeRestOverview(active) {
    if (active) {
      this.targetFocusWorldX = this.worldWidth / 2;
      this.targetFocusWorldY = this.worldHeight / 2;
      this.targetZoom = 0.82;
      this.focusCenterX = this.screenWidth / 2;
      this.focusCenterY = this.screenHeight * 0.5;
    } else {
      this.focusStage(this.activeZone);
    }
  }

  screenToWorld(sx, sy) {
    const totalScale = this.baseScale * this.zoom;
    return {
      x: (sx - this.focusCenterX) / totalScale + this.focusWorldX,
      y: (sy - this.focusCenterY) / totalScale + this.focusWorldY
    };
  }

  update(dt) {
    this.waterTime += dt;
    const lerp = Math.min(1, dt * 5.0);
    this.cameraX += (this.targetCameraX - this.cameraX) * lerp;
    this.focusWorldX += (this.targetFocusWorldX - this.focusWorldX) * lerp;
    this.focusWorldY += (this.targetFocusWorldY - this.focusWorldY) * lerp;
    this.zoom += (this.targetZoom - this.zoom) * lerp;
  }

  applyCameraTransform(ctx) {
    const totalScale = this.baseScale * this.zoom;
    ctx.translate(this.focusCenterX, this.focusCenterY);
    ctx.scale(totalScale, totalScale);
    ctx.translate(-this.focusWorldX, -this.focusWorldY);
  }

  renderBackground(ctx) {
    if (this.bgImage) {
      ctx.drawImage(this.bgImage, 0, 0, this.worldWidth, this.worldHeight);
      this._renderAnimatedWaterSurface(ctx);
      if (this.activeZone === 'hanzi') {
        this._renderHanziPaperSheet(ctx);
      }
      return;
    }
    this._renderWhiteboxScroll(ctx);
  }

  _renderAnimatedWaterSurface(ctx) {
    const cfg = this.seasonConfigs[this.currentSeason];
    const wb = cfg && cfg.waterBand;
    if (!wb || !this.bgImage || !this.bgImage.width) return;

    // 对湖面区域逐条做水平正弦折射荡漾（码头与山影随之真实微晃）
    const sxScale = this.bgImage.width / this.worldWidth;
    const syScale = this.bgImage.height / this.worldHeight;
    const stripH = 8;
    const t = this.waterTime;

    ctx.save();
    for (let dy = 0; dy < wb.h; dy += stripH) {
      const progress = dy / wb.h;
      // 岸线处波幅从 0 平滑渐增，避免岸边出现断层
      const ramp = Math.min(1, progress * 3.5);
      const waveX = Math.sin(t * wb.speed + dy * 0.085) * wb.amp * ramp
        + Math.cos(t * (wb.speed * 0.65) + dy * 0.045) * (wb.amp * 0.45) * ramp;

      const wy = wb.y + dy;
      const drawH = Math.min(stripH + 1, wb.y + wb.h - wy);
      ctx.globalAlpha = 0.72 * ramp;
      ctx.drawImage(
        this.bgImage,
        wb.x * sxScale,
        wy * syScale,
        wb.w * sxScale,
        drawH * syScale,
        wb.x + waveX,
        wy,
        wb.w,
        drawH
      );
    }

    // 柔和银白/暖金水面流动波光条纹
    ctx.globalAlpha = 1.0;
    const shimmerColor = this.currentSeason === 'summer' ? '255, 240, 195' : '255, 253, 246';
    for (let i = 0; i < 12; i++) {
      const phase = t * 0.75 + i * 1.13;
      const sx = wb.x + 80 + ((i * 137 + t * (16 + (i % 3) * 6)) % Math.max(200, wb.w - 160));
      const sy = wb.y + 26 + ((i * 47) % Math.max(60, wb.h - 52));
      const len = 34 + (i % 4) * 18 + Math.sin(phase) * 10;
      const alpha = (0.14 + 0.14 * (0.5 + 0.5 * Math.sin(phase * 1.7)));
      ctx.strokeStyle = `rgba(${shimmerColor}, ${alpha})`;
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + len, sy);
      ctx.stroke();
    }
    ctx.restore();
  }

  _renderHanziPaperSheet(ctx) {
    const cfg = this.seasonConfigs[this.currentSeason];
    const center = cfg.zones.hanzi.platformCenter;
    if (!center) return;
    const x = center.x - 165;
    const y = center.y - 165;
    const s = 330;
    const r = 16;

    ctx.save();
    // 柔和宣纸压案投影，自然融入水墨石案
    ctx.fillStyle = 'rgba(74, 63, 53, 0.14)';
    ctx.beginPath();
    ctx.moveTo(x + r + 5, y + 8);
    ctx.lineTo(x + s - r + 5, y + 8);
    ctx.quadraticCurveTo(x + s + 5, y + 8, x + s + 5, y + r + 8);
    ctx.lineTo(x + s + 5, y + s - r + 8);
    ctx.quadraticCurveTo(x + s + 5, y + s + 8, x + s - r + 5, y + s + 8);
    ctx.lineTo(x + r + 5, y + s + 8);
    ctx.quadraticCurveTo(x + 5, y + s + 8, x + 5, y + s - r + 8);
    ctx.lineTo(x + 5, y + r + 8);
    ctx.quadraticCurveTo(x + 5, y + 8, x + r + 5, y + 8);
    ctx.closePath();
    ctx.fill();

    // 圆角宣纸底面
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + s - r, y);
    ctx.quadraticCurveTo(x + s, y, x + s, y + r);
    ctx.lineTo(x + s, y + s - r);
    ctx.quadraticCurveTo(x + s, y + s, x + s - r, y + s);
    ctx.lineTo(x + r, y + s);
    ctx.quadraticCurveTo(x, y + s, x, y + s - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
    ctx.fillStyle = 'rgba(247, 242, 229, 0.88)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(182, 150, 114, 0.85)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(182, 150, 114, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + 10, y + 10, s - 20, s - 20);

    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(123, 160, 138, 0.42)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - 150);
    ctx.lineTo(center.x, center.y + 150);
    ctx.moveTo(center.x - 150, center.y);
    ctx.lineTo(center.x + 150, center.y);
    ctx.stroke();
    if (this.inkBrushImage) {
      ctx.setLineDash([]);
      ctx.drawImage(this.inkBrushImage, center.x + 110, center.y + 112, 54, 48);
    }
    ctx.restore();
  }

  _renderWhiteboxScroll(ctx) {
    const cfg = this.seasonConfigs[this.currentSeason];
    const p = cfg.palette;
    const skyGrad = ctx.createLinearGradient(0, 0, 0, this.worldHeight);
    skyGrad.addColorStop(0, p.skyTop);
    skyGrad.addColorStop(1, p.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, this.worldWidth, this.worldHeight);

    // 远山层
    ctx.fillStyle = p.hillFar;
    ctx.beginPath();
    ctx.moveTo(0, 420);
    for (let x = 0; x <= this.worldWidth; x += 160) {
      const y = 300 + Math.sin(x * 0.0045) * 65 + Math.cos(x * 0.009) * 24;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.worldWidth, this.worldHeight);
    ctx.lineTo(0, this.worldHeight);
    ctx.closePath();
    ctx.fill();

    // 近坡与营地岸线
    ctx.fillStyle = p.hillNear;
    ctx.beginPath();
    ctx.moveTo(0, 500);
    for (let x = 0; x <= this.worldWidth; x += 140) {
      const y = 450 + Math.sin(x * 0.006 + 1.2) * 32;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(this.worldWidth, this.worldHeight);
    ctx.lineTo(0, this.worldHeight);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = p.ground;
    ctx.fillRect(0, 520, this.worldWidth, this.worldHeight - 520);

    // 象形画台石案占位（中区）
    const center = cfg.zones.hanzi.platformCenter;
    ctx.save();
    ctx.fillStyle = 'rgba(246, 241, 227, 0.92)';
    ctx.strokeStyle = '#C8A882';
    ctx.lineWidth = 5;
    ctx.fillRect(center.x - 165, center.y - 165, 330, 330);
    ctx.strokeRect(center.x - 165, center.y - 165, 330, 330);
    ctx.setLineDash([8, 8]);
    ctx.strokeStyle = 'rgba(123, 160, 138, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(center.x, center.y - 155);
    ctx.lineTo(center.x, center.y + 155);
    ctx.moveTo(center.x - 155, center.y);
    ctx.lineTo(center.x + 155, center.y);
    ctx.stroke();
    if (this.inkBrushImage) {
      ctx.setLineDash([]);
      ctx.drawImage(this.inkBrushImage, center.x + 112, center.y + 114, 52, 46);
    }
    ctx.restore();
  }

  renderFocusMask(ctx) {
    // 柔边渐隐聚焦遮罩：用 180px 水平过渡消除硬直切割缝，保持整幅画卷完整连贯
    const cfg = this.seasonConfigs[this.currentSeason];
    const active = cfg.zones[this.activeZone];
    if (!active) return;

    const feather = 180;
    const tint = 'rgba(246, 241, 227, 0.16)';
    const clear = 'rgba(246, 241, 227, 0.0)';

    ctx.save();
    if (active.x > 0) {
      const gLeft = ctx.createLinearGradient(0, 0, active.x + feather * 0.4, 0);
      gLeft.addColorStop(0, tint);
      gLeft.addColorStop(Math.max(0, (active.x - feather) / Math.max(1, active.x + feather * 0.4)), tint);
      gLeft.addColorStop(1, clear);
      ctx.fillStyle = gLeft;
      ctx.fillRect(0, 0, active.x + feather * 0.4, this.worldHeight);
    }
    const rightStart = active.x + active.w;
    if (rightStart < this.worldWidth) {
      const fadeBegin = Math.max(0, rightStart - feather * 0.4);
      const gRight = ctx.createLinearGradient(fadeBegin, 0, this.worldWidth, 0);
      gRight.addColorStop(0, clear);
      gRight.addColorStop(Math.min(1, feather / Math.max(1, this.worldWidth - fadeBegin)), tint);
      gRight.addColorStop(1, tint);
      ctx.fillStyle = gRight;
      ctx.fillRect(fadeBegin, 0, this.worldWidth - fadeBegin, this.worldHeight);
    }
    ctx.restore();
  }

  _loadImage(src) {
    return new Promise((resolve) => {
      if (!src) {
        resolve(null);
        return;
      }
      const img = typeof wx !== 'undefined' && wx.createImage ? wx.createImage() : new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }
}
