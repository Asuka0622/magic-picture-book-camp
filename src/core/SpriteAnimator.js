export class AnimalAnimator {
  constructor(spriteSheetImg, options = {}) {
    this.img = spriteSheetImg || null; // 512x256 双帧横向合图（左：睁眼，右：闭眼）
    this.frameW = options.frameW || 256;
    this.frameH = options.frameH || 256;
    this.x = options.x || 0;
    this.y = options.y || 0;
    this.label = options.label || '小动物';
    this.color = options.color || '#7BA08A';
    this.state = 'idle'; // 'idle' | 'happy' | 'sleep'
    this.time = Math.random() * 10;
    this.happyTimer = 0;
    this.bubbleProgress = 0;
  }

  setState(newState) {
    if (this.state === newState) return;
    this.state = newState;
    if (newState === 'happy') this.happyTimer = 0;
    else if (newState === 'sleep') this.bubbleProgress = 0;
  }

  getHitRect() {
    return { x: this.x - 75, y: this.y - 160, w: 150, h: 160 };
  }

  update(dt) {
    this.time += dt;
    if (this.state === 'happy') {
      this.happyTimer += dt;
      if (this.happyTimer >= 1.6) this.state = 'idle';
    } else if (this.state === 'sleep') {
      this.bubbleProgress = (this.bubbleProgress + dt * 0.45) % 1.0;
    }
  }

  render(ctx) {
    let frameIdx = 0;
    let scaleX = 1.0;
    let scaleY = 1.0;
    let offsetY = 0;
    let rotation = 0;

    if (this.state === 'idle') {
      const breath = Math.sin(this.time * 2.6);
      scaleY = 1.0 + breath * 0.028;
      scaleX = 1.0 - breath * 0.018;
      rotation = Math.sin(this.time * 1.3) * 0.03;
    } else if (this.state === 'happy') {
      const cycle = (this.happyTimer % 0.8) / 0.8;
      if (cycle < 0.65) {
        const jumpT = cycle / 0.65;
        offsetY = -Math.sin(jumpT * Math.PI) * 34;
        scaleX = 0.94;
        scaleY = 1.07;
        rotation = Math.sin(jumpT * Math.PI * 2) * 0.08;
      } else {
        const squash = Math.sin(((cycle - 0.65) / 0.35) * Math.PI);
        scaleX = 1.0 + squash * 0.12;
        scaleY = 1.0 - squash * 0.10;
      }
    } else if (this.state === 'sleep') {
      frameIdx = 1;
      const slowBreath = Math.sin(this.time * 1.4);
      scaleY = 1.0 + slowBreath * 0.035;
      scaleX = 1.0 - slowBreath * 0.02;
    }

    ctx.save();
    ctx.translate(this.x, this.y + offsetY);
    ctx.rotate(rotation);
    ctx.scale(scaleX, scaleY);

    if (this.img) {
      ctx.drawImage(
        this.img,
        frameIdx * this.frameW,
        0,
        this.frameW,
        this.frameH,
        -this.frameW / 2,
        -this.frameH,
        this.frameW,
        this.frameH
      );
    } else {
      // 白盒占位：脚底中心锚点水墨圆团
      ctx.fillStyle = this.color;
      ctx.beginPath();
      ctx.arc(0, -68, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-34, -114, 18, 0, Math.PI * 2);
      ctx.arc(34, -114, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F6F1E3';
      ctx.beginPath();
      ctx.arc(0, -62, 42, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#3B322C';
      ctx.fillStyle = '#3B322C';
      ctx.lineWidth = 3;
      if (frameIdx === 1) {
        ctx.beginPath();
        ctx.moveTo(-22, -72); ctx.lineTo(-10, -72);
        ctx.moveTo(10, -72); ctx.lineTo(22, -72);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-16, -72, 5, 0, Math.PI * 2);
        ctx.arc(16, -72, 5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.label, 0, -28);
    }
    ctx.restore();

    if (this.state === 'sleep') {
      const p = this.bubbleProgress;
      const radius = 6 + Math.sin(p * Math.PI) * 12;
      const alpha = Math.sin(p * Math.PI) * 0.65;
      ctx.save();
      ctx.strokeStyle = `rgba(143, 179, 184, ${alpha})`;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.45})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(this.x + 18 + p * 14, this.y - 108 - p * 22, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
}

export class InkMorphEffect {
  constructor() {
    this.particles = [];
    this.activeFlight = null;
  }

  triggerHanziMorph(startPt, endPt, onArrive) {
    this.activeFlight = {
      startPt,
      ctrlPt: { x: (startPt.x + endPt.x) / 2, y: Math.min(startPt.y, endPt.y) - 140 },
      endPt,
      progress: 0,
      duration: 0.75,
      onArrive
    };
    this._spawnInkBurst(startPt.x, startPt.y, '#EBB941', 12);
  }

  _spawnInkBurst(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.3;
      const speed = 45 + Math.random() * 85;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 4 + Math.random() * 6,
        color,
        alpha: 0.9,
        life: 0,
        maxLife: 0.65
      });
    }
  }

  update(dt) {
    if (this.activeFlight) {
      const f = this.activeFlight;
      f.progress += dt / f.duration;
      if (f.progress >= 1.0) {
        this._spawnInkBurst(f.endPt.x, f.endPt.y, '#7BA08A', 16);
        if (f.onArrive) f.onArrive();
        this.activeFlight = null;
      }
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
      p.alpha = 1 - p.life / p.maxLife;
    }
  }

  render(ctx) {
    ctx.save();
    if (this.activeFlight) {
      const f = this.activeFlight;
      const t = f.progress;
      const inv = 1 - t;
      const wx = inv * inv * f.startPt.x + 2 * inv * t * f.ctrlPt.x + t * t * f.endPt.x;
      const wy = inv * inv * f.startPt.y + 2 * inv * t * f.ctrlPt.y + t * t * f.endPt.y;
      const grad = ctx.createRadialGradient(wx, wy, 4, wx, wy, 32);
      grad.addColorStop(0, 'rgba(255, 248, 200, 1)');
      grad.addColorStop(0.5, 'rgba(235, 185, 65, 0.65)');
      grad.addColorStop(1, 'rgba(235, 185, 65, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(wx, wy, 32, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
