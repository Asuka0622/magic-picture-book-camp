export default class FogAudioGame {
  constructor(width, height, audioPool, options = {}) {
    this.width = width;
    this.height = height;
    this.scale = 0.5;
    this.audioPool = audioPool;
    this.fogCanvas = wx.createCanvas();
    this.fogCanvas.width = Math.ceil(width * this.scale);
    this.fogCanvas.height = Math.ceil(height * this.scale);
    this.fogCtx = this.fogCanvas.getContext('2d');

    this.target = options.target || { x: width * 0.48, y: height * 0.62, radius: 56 };
    this.brushRadius = options.brushRadius || 48;
    this.sfxSrc = options.sfxSrc || '';
    this.phraseSrc = options.phraseSrc || '';
    this.season = options.season || 'spring';
    this.isCleared = Boolean(options.preCleared);
    this.lastPulseTime = 0;
    this.onFound = options.onFound || (() => {});
    if (!this.isCleared) {
      this.resetFog();
    }
  }

  resetFog() {
    this.isCleared = false;
    const ctx = this.fogCtx;
    const fw = this.fogCanvas.width;
    const fh = this.fogCanvas.height;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, fw, fh);

    // 柔和渐隐水墨薄雾：右侧 28% 自然淡出至全透明，彻底消除竖直切割缝
    const grad = ctx.createLinearGradient(0, 0, fw, 0);
    if (this.season === 'winter') {
      grad.addColorStop(0.0, 'rgba(240, 245, 249, 0.88)');
      grad.addColorStop(0.68, 'rgba(224, 234, 242, 0.86)');
      grad.addColorStop(0.88, 'rgba(232, 239, 244, 0.36)');
      grad.addColorStop(1.0, 'rgba(232, 239, 244, 0.0)');
    } else {
      grad.addColorStop(0.0, 'rgba(229, 235, 226, 0.88)');
      grad.addColorStop(0.68, 'rgba(216, 226, 218, 0.84)');
      grad.addColorStop(0.88, 'rgba(226, 232, 224, 0.34)');
      grad.addColorStop(1.0, 'rgba(226, 232, 224, 0.0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, fw, fh);
  }

  handleErase(x, y) {
    if (this.isCleared) return;
    if (x < 0 || x > this.width || y < 0 || y > this.height) return;

    const sx = x * this.scale;
    const sy = y * this.scale;
    const sr = this.brushRadius * this.scale;
    const ctx = this.fogCtx;
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const radGrad = ctx.createRadialGradient(sx, sy, sr * 0.2, sx, sy, sr);
    radGrad.addColorStop(0, 'rgba(0,0,0,1)');
    radGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = radGrad;
    ctx.beginPath();
    ctx.arc(sx, sy, sr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const dist = Math.hypot(x - this.target.x, y - this.target.y);
    const proximity = Math.max(0.15, 1 - dist / (Math.hypot(this.width, this.height) * 0.6));
    if (Date.now() - this.lastPulseTime > 650 && this.sfxSrc && this.audioPool) {
      this.audioPool.playSfx(this.sfxSrc, proximity);
      this.lastPulseTime = Date.now();
    }

    if (dist <= this.target.radius) {
      this.autoReveal();
    }
  }

  // 供 GuidanceSystem 25s / 4次失误自动代劳调用
  autoReveal() {
    if (this.isCleared) return;
    this.isCleared = true;
    this.fogCtx.clearRect(0, 0, this.fogCanvas.width, this.fogCanvas.height);
    if (this.phraseSrc && this.audioPool) {
      this.audioPool.playVoice(this.phraseSrc);
    }
    this.onFound();
  }

  render(mainCtx) {
    if (this.isCleared) return;
    mainCtx.save();
    mainCtx.imageSmoothingEnabled = true;
    mainCtx.drawImage(this.fogCanvas, 0, 0, this.width, this.height);
    mainCtx.restore();
  }
}
