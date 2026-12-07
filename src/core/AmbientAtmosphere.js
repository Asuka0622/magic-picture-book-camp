/**
 * 四季活态水墨画卷动态引擎（零额外图片资源，60fps 轻量化对象池）
 * - 远山流云与山谷卷舒雾带 + 振翅滑翔的远山飞鸟群
 * - 湖底柔和摆尾游弋的水墨/朱红游鱼暗影 + 同心涟漪
 * - 随风波浪轻摆的柔性水墨竹林/荷叶/枫枝/雪梅（中景 + 2.5D 视差前景）
 * - 码头轻摇暖光灯笼倒影 + 春雨/流萤/落枫/飘雪 + 指尖触控水墨淡金光尘
 */
export default class AmbientAtmosphere {
  constructor(worldWidth = 2048, worldHeight = 750) {
    this.worldWidth = worldWidth;
    this.worldHeight = worldHeight;
    this.season = 'spring';
    this.time = 0;
    this.lanternImg = null;

    this.clouds = [];
    this.mistBands = [];
    this.birds = [];
    this.koiShadows = [];
    this.bambooStalks = [];
    this.rainDrops = [];
    this.ripples = [];
    this.leaves = [];
    this.fireflies = [];
    this.snowflakes = [];
    this.touchSparks = [];

    this._initPools();
  }

  setAssets(assets = {}) {
    if (assets.lanternOn) this.lanternImg = assets.lanternOn;
  }

  setSeason(season) {
    if (this.season === season) return;
    this.season = season;
    this._initPools();
  }

  _initPools() {
    const W = this.worldWidth;
    const H = this.worldHeight;

    // 1. 远景缓慢漂浮云朵与山谷水墨雾带
    this.clouds = Array.from({ length: 6 }, (_, i) => ({
      x: i * 380 + Math.random() * 120,
      y: 68 + (i % 3) * 44,
      rx: 155 + Math.random() * 95,
      ry: 28 + Math.random() * 16,
      speed: 9 + Math.random() * 7,
      alpha: 0.16 + Math.random() * 0.12
    }));

    this.mistBands = Array.from({ length: 4 }, (_, i) => ({
      x: i * 560,
      y: 290 + i * 34,
      w: 520 + (i % 2) * 180,
      h: 64 + (i % 2) * 26,
      speed: 12 + i * 3.5,
      alpha: 0.14 + (i % 2) * 0.06
    }));

    // 2. 远山滑翔振翅飞鸟群
    this.birds = Array.from({ length: 5 }, (_, i) => ({
      x: 240 + i * 360 + Math.random() * 120,
      y: 110 + (i % 3) * 42,
      vx: 26 + (i % 3) * 7,
      wingFreq: 4.2 + (i % 3) * 0.65,
      phase: i * 1.3,
      scale: 0.65 + (i % 3) * 0.22
    }));

    // 3. 湖面下摆尾游弋的水墨/朱红游鱼暗影
    this.koiShadows = [
      { cx: 1460, cy: 585, rx: 145, ry: 34, speed: 0.34, phase: 0.2, color: 'rgba(196, 86, 62, 0.24)', size: 15 },
      { cx: 1710, cy: 645, rx: 165, ry: 38, speed: -0.28, phase: 2.1, color: 'rgba(72, 102, 98, 0.22)', size: 13 },
      { cx: 1580, cy: 685, rx: 120, ry: 26, speed: 0.42, phase: 4.0, color: 'rgba(208, 114, 72, 0.22)', size: 11 }
    ];

    // 4. 随风柔性摇曳的活态水墨竹竿/枝条（分布于左林区与中右边缘）
    this.bambooStalks = [
      { x: 95, baseY: 740, h: 490, lean: 0.06, thick: 9, phase: 0.0, depth: 0.72 },
      { x: 165, baseY: 750, h: 540, lean: -0.04, thick: 11, phase: 0.9, depth: 0.95 },
      { x: 560, baseY: 745, h: 430, lean: 0.08, thick: 8, phase: 1.7, depth: 0.65 },
      { x: 650, baseY: 750, h: 470, lean: -0.05, thick: 9, phase: 2.6, depth: 0.8 },
      { x: 1960, baseY: 745, h: 410, lean: -0.1, thick: 8, phase: 3.4, depth: 0.78 }
    ];

    this.rainDrops = Array.from({ length: 64 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      len: 16 + Math.random() * 18,
      vy: 290 + Math.random() * 145,
      vx: -48 - Math.random() * 24,
      alpha: 0.14 + Math.random() * 0.18
    }));

    this.ripples = Array.from({ length: 9 }, () => ({
      x: 1160 + Math.random() * 840,
      y: 525 + Math.random() * 195,
      r: Math.random() * 26,
      maxR: 24 + Math.random() * 24,
      speed: 14 + Math.random() * 11
    }));

    this.leaves = Array.from({ length: 18 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      size: 7 + Math.random() * 7,
      vy: 22 + Math.random() * 24,
      vx: 18 + Math.random() * 18,
      phase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 1.8,
      kind: Math.random() > 0.5 ? 'a' : 'b'
    }));

    this.fireflies = Array.from({ length: 28 }, () => ({
      baseX: Math.random() * W,
      baseY: 160 + Math.random() * 480,
      ampX: 30 + Math.random() * 54,
      ampY: 16 + Math.random() * 34,
      freq: 0.45 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
      r: 3.5 + Math.random() * 3.5
    }));

    this.snowflakes = Array.from({ length: 54 }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 2.2 + Math.random() * 3.8,
      vy: 26 + Math.random() * 32,
      phase: Math.random() * Math.PI * 2,
      isPetal: Math.random() < 0.24
    }));
  }

  spawnTouchTrail(worldX, worldY) {
    if (this.touchSparks.length > 42) return;
    for (let i = 0; i < 2; i++) {
      this.touchSparks.push({
        x: worldX + (Math.random() - 0.5) * 14,
        y: worldY + (Math.random() - 0.5) * 14,
        vx: (Math.random() - 0.5) * 28,
        vy: -14 - Math.random() * 26,
        r: 2.5 + Math.random() * 4.0,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.35
      });
    }
  }

  update(dt) {
    this.time += dt;
    const W = this.worldWidth;
    const H = this.worldHeight;

    for (const c of this.clouds) {
      c.x += c.speed * dt;
      if (c.x - c.rx > W + 40) c.x = -c.rx - 40;
    }

    for (const m of this.mistBands) {
      m.x += m.speed * dt;
      if (m.x - m.w * 0.5 > W + 60) m.x = -m.w * 0.5 - 60;
    }

    for (const b of this.birds) {
      b.x += b.vx * dt;
      b.y += Math.sin(this.time * 1.1 + b.phase) * 7 * dt;
      if (b.x > W + 90) {
        b.x = -90;
        b.y = 95 + Math.random() * 115;
      }
    }

    if (this.season === 'spring') {
      for (const r of this.rainDrops) {
        r.x += r.vx * dt;
        r.y += r.vy * dt;
        if (r.y > H + 20 || r.x < -30) {
          r.x = Math.random() * (W + 180);
          r.y = -20 - Math.random() * 80;
        }
      }
      for (const rp of this.ripples) {
        rp.r += rp.speed * dt;
        if (rp.r >= rp.maxR) {
          rp.r = 2;
          rp.x = 1160 + Math.random() * 840;
          rp.y = 525 + Math.random() * 195;
        }
      }
      this._updateLeaves(dt);
    } else if (this.season === 'summer') {
      for (const rp of this.ripples) {
        rp.r += rp.speed * 0.75 * dt;
        if (rp.r >= rp.maxR) {
          rp.r = 2;
          rp.x = 140 + Math.random() * 1760;
          rp.y = 480 + Math.random() * 220;
        }
      }
    } else if (this.season === 'autumn') {
      this._updateLeaves(dt);
    } else if (this.season === 'winter') {
      for (const s of this.snowflakes) {
        s.y += s.vy * dt;
        s.x += Math.sin(this.time * 1.4 + s.phase) * 22 * dt;
        if (s.y > H + 15) {
          s.y = -12;
          s.x = Math.random() * W;
        }
      }
    }

    for (let i = this.touchSparks.length - 1; i >= 0; i--) {
      const sp = this.touchSparks[i];
      sp.life += dt;
      if (sp.life >= sp.maxLife) {
        this.touchSparks.splice(i, 1);
        continue;
      }
      sp.x += sp.vx * dt;
      sp.y += sp.vy * dt;
    }
  }

  _updateLeaves(dt) {
    const W = this.worldWidth;
    const H = this.worldHeight;
    for (const lf of this.leaves) {
      lf.y += lf.vy * dt;
      lf.x += (lf.vx + Math.sin(this.time * 1.8 + lf.phase) * 26) * dt;
      lf.rot += lf.rotSpeed * dt;
      if (lf.y > H + 20 || lf.x > W + 30) {
        lf.y = -20 - Math.random() * 60;
        lf.x = Math.random() * W;
      }
    }
  }

  /** 绘制在背景长卷之上、角色之下：云岚、山雾、远山飞鸟、湖底游鱼、柔摇竹枝、码头暖灯 */
  renderWorldBack(ctx) {
    ctx.save();

    // 1. 远景缓慢漂浮水墨云朵
    for (const c of this.clouds) {
      const g = ctx.createRadialGradient(c.x, c.y, c.ry * 0.2, c.x, c.y, c.rx);
      g.addColorStop(0, `rgba(250, 247, 238, ${c.alpha})`);
      g.addColorStop(1, 'rgba(250, 247, 238, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, c.rx, c.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. 山腰缓缓卷舒的横向水墨雾带
    for (const m of this.mistBands) {
      const g = ctx.createRadialGradient(m.x, m.y, m.h * 0.15, m.x, m.y, m.w * 0.5);
      g.addColorStop(0, `rgba(248, 245, 236, ${m.alpha})`);
      g.addColorStop(0.65, `rgba(244, 242, 234, ${m.alpha * 0.45})`);
      g.addColorStop(1, 'rgba(244, 242, 234, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(m.x, m.y, m.w * 0.5, m.h * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. 远山振翅飞鸟群
    ctx.strokeStyle = 'rgba(72, 86, 78, 0.42)';
    ctx.lineCap = 'round';
    for (const b of this.birds) {
      const flap = Math.sin(this.time * b.wingFreq + b.phase) * 7 * b.scale;
      const span = 12 * b.scale;
      ctx.lineWidth = 1.8 * b.scale;
      ctx.beginPath();
      ctx.moveTo(b.x - span, b.y - flap);
      ctx.quadraticCurveTo(b.x - span * 0.45, b.y - Math.abs(flap) * 0.5 - 3, b.x, b.y);
      ctx.quadraticCurveTo(b.x + span * 0.45, b.y - Math.abs(flap) * 0.5 - 3, b.x + span, b.y - flap);
      ctx.stroke();
    }

    // 4. 春/秋透云光柱呼吸
    if (this.season === 'spring' || this.season === 'autumn') {
      const pulse = 0.5 + 0.5 * Math.sin(this.time * 0.75);
      const rayColor = this.season === 'spring' ? '255, 250, 226' : '255, 224, 152';
      for (let i = 0; i < 3; i++) {
        const rx = 280 + i * 620 + Math.sin(this.time * 0.35 + i) * 38;
        const grad = ctx.createLinearGradient(rx, 0, rx - 140, 560);
        grad.addColorStop(0, `rgba(${rayColor}, ${0.08 + pulse * 0.06})`);
        grad.addColorStop(1, `rgba(${rayColor}, 0)`);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(rx - 45, 0);
        ctx.lineTo(rx + 65, 0);
        ctx.lineTo(rx - 70, 560);
        ctx.lineTo(rx - 210, 560);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 5. 湖底水墨/朱红游鱼暗影（春/夏可见，自然摆尾游动）
    if (this.season === 'spring' || this.season === 'summer') {
      this._renderKoiShadows(ctx);
      for (const rp of this.ripples) {
        const alpha = (1 - rp.r / rp.maxR) * 0.38;
        ctx.strokeStyle = `rgba(255, 252, 242, ${alpha})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.32, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // 6. 中景随风柔性摇曳的活态水墨竹枝/季节树梢
    this._renderSwayingWorldFoliage(ctx);

    // 7. 码头畔微微晃动的暖光纸灯笼与水面倒影光晕
    this._renderDockLantern(ctx);

    ctx.restore();
  }

  _renderKoiShadows(ctx) {
    for (const k of this.koiShadows) {
      const ang = this.time * k.speed + k.phase;
      const x = k.cx + Math.cos(ang) * k.rx;
      const y = k.cy + Math.sin(ang * 2) * k.ry * 0.5;
      const vx = -Math.sin(ang) * k.rx * k.speed;
      const vy = Math.cos(ang * 2) * k.ry * k.speed;
      const heading = Math.atan2(vy, vx);
      const wag = Math.sin(this.time * 7.5 + k.phase) * 0.35;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(heading);
      ctx.fillStyle = k.color;
      // 鱼身
      ctx.beginPath();
      ctx.ellipse(0, 0, k.size, k.size * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      // 摆动鱼尾
      ctx.rotate(wag);
      ctx.beginPath();
      ctx.moveTo(-k.size * 0.85, 0);
      ctx.lineTo(-k.size * 1.55, -k.size * 0.38);
      ctx.lineTo(-k.size * 1.55, k.size * 0.38);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  _renderSwayingWorldFoliage(ctx) {
    const leafColors = {
      spring: ['rgba(104, 146, 112, 0.32)', 'rgba(132, 168, 128, 0.28)'],
      summer: ['rgba(86, 134, 116, 0.28)', 'rgba(228, 152, 158, 0.28)'],
      autumn: ['rgba(206, 98, 56, 0.30)', 'rgba(229, 169, 60, 0.28)'],
      winter: ['rgba(128, 136, 144, 0.28)', 'rgba(200, 75, 49, 0.32)']
    };
    const [stemCol, leafCol] = leafColors[this.season] || leafColors.spring;

    for (const st of this.bambooStalks) {
      const wind = Math.sin(this.time * 1.35 + st.phase) * 0.045
        + Math.sin(this.time * 2.9 + st.phase * 1.7) * 0.015;
      const topX = st.x + Math.sin(st.lean + wind) * st.h;
      const topY = st.baseY - Math.cos(st.lean + wind) * st.h;
      const ctrlX = st.x + Math.sin(st.lean + wind * 0.45) * (st.h * 0.55);
      const ctrlY = st.baseY - st.h * 0.52;

      ctx.save();
      ctx.strokeStyle = stemCol;
      ctx.lineWidth = st.thick * st.depth;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(st.x, st.baseY);
      ctx.quadraticCurveTo(ctrlX, ctrlY, topX, topY);
      ctx.stroke();

      // 沿竹竿上方 3 处节点绘制随风轻晃的竹叶/梅花簇
      for (let k = 1; k <= 3; k++) {
        const u = 0.42 + k * 0.18;
        const inv = 1 - u;
        const nx = inv * inv * st.x + 2 * inv * u * ctrlX + u * u * topX;
        const ny = inv * inv * st.baseY + 2 * inv * u * ctrlY + u * u * topY;
        const flutter = Math.sin(this.time * 2.6 + st.phase + k) * 0.14;

        ctx.save();
        ctx.translate(nx, ny);
        ctx.rotate(flutter);
        ctx.fillStyle = leafCol;
        for (const side of [-1, 1]) {
          for (let j = 0; j < 2; j++) {
            ctx.save();
            ctx.rotate(side * (0.45 + j * 0.36));
            ctx.beginPath();
            ctx.ellipse(side * 22 * st.depth, 0, 22 * st.depth, 5.5 * st.depth, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();
      }
      ctx.restore();
    }
  }

  _renderDockLantern(ctx) {
    const lx = 1396;
    const ly = 486;
    const swing = Math.sin(this.time * 1.7) * 0.08;
    const pulse = 0.5 + 0.5 * Math.sin(this.time * 3.2);

    ctx.save();
    // 细竹灯竿
    ctx.strokeStyle = 'rgba(104, 86, 68, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(lx - 26, ly + 115);
    ctx.lineTo(lx - 26, ly - 18);
    ctx.quadraticCurveTo(lx - 22, ly - 32, lx, ly - 24);
    ctx.stroke();

    // 柔和暖灯晕光
    const halo = ctx.createRadialGradient(lx, ly + 6, 4, lx, ly + 6, 62 + pulse * 14);
    halo.addColorStop(0, `rgba(255, 226, 138, ${0.32 + pulse * 0.12})`);
    halo.addColorStop(1, 'rgba(255, 226, 138, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(lx, ly + 6, 62 + pulse * 14, 0, Math.PI * 2);
    ctx.fill();

    // 随风轻摇的纸灯笼
    ctx.save();
    ctx.translate(lx, ly - 22);
    ctx.rotate(swing);
    if (this.lanternImg) {
      ctx.drawImage(this.lanternImg, -16, 0, 32, 46);
    } else {
      ctx.fillStyle = 'rgba(244, 184, 78, 0.88)';
      ctx.beginPath();
      ctx.ellipse(0, 22, 11, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 水面暖光倒影微晃
    const refl = ctx.createRadialGradient(lx + Math.sin(this.time * 2.4) * 5, ly + 132, 4, lx, ly + 132, 46);
    refl.addColorStop(0, `rgba(255, 214, 120, ${0.24 + pulse * 0.08})`);
    refl.addColorStop(1, 'rgba(255, 214, 120, 0)');
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.ellipse(lx + Math.sin(this.time * 2.4) * 5, ly + 132, 46, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /** 绘制在世界坐标顶层（位于角色之上：春雨、飘叶、萤火、雪花、指尖光尘） */
  renderWorldFront(ctx) {
    ctx.save();

    if (this.season === 'spring') {
      ctx.lineCap = 'round';
      for (const r of this.rainDrops) {
        ctx.strokeStyle = `rgba(235, 245, 240, ${r.alpha})`;
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x + r.vx * 0.055, r.y + r.len);
        ctx.stroke();
      }
      this._renderLeaves(ctx, '#7DA385', '#9AB89B');
    } else if (this.season === 'summer') {
      for (const f of this.fireflies) {
        const fx = f.baseX + Math.sin(this.time * f.freq + f.phase) * f.ampX;
        const fy = f.baseY + Math.cos(this.time * f.freq * 1.2 + f.phase) * f.ampY;
        const glowAlpha = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(this.time * 3.1 + f.phase));
        const g = ctx.createRadialGradient(fx, fy, 1, fx, fy, f.r * 3.8);
        g.addColorStop(0, `rgba(255, 248, 192, ${glowAlpha})`);
        g.addColorStop(0.5, `rgba(242, 206, 94, ${glowAlpha * 0.45})`);
        g.addColorStop(1, 'rgba(242, 206, 94, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(fx, fy, f.r * 3.8, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.season === 'autumn') {
      this._renderLeaves(ctx, '#D4623F', '#E6A83A');
    } else if (this.season === 'winter') {
      for (const s of this.snowflakes) {
        if (s.isPetal) {
          ctx.fillStyle = 'rgba(208, 82, 68, 0.72)';
          ctx.beginPath();
          ctx.ellipse(s.x, s.y, s.r * 1.4, s.r * 0.8, Math.sin(this.time + s.phase), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    for (const sp of this.touchSparks) {
      const alpha = (1 - sp.life / sp.maxLife) * 0.85;
      const g = ctx.createRadialGradient(sp.x, sp.y, 0.5, sp.x, sp.y, sp.r * 2.4);
      g.addColorStop(0, `rgba(255, 246, 198, ${alpha})`);
      g.addColorStop(0.55, `rgba(235, 185, 65, ${alpha * 0.45})`);
      g.addColorStop(1, 'rgba(235, 185, 65, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, sp.r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _renderLeaves(ctx, colorA, colorB) {
    for (const lf of this.leaves) {
      ctx.save();
      ctx.translate(lf.x, lf.y);
      ctx.rotate(lf.rot);
      ctx.fillStyle = lf.kind === 'a' ? colorA : colorB;
      ctx.globalAlpha = 0.65;
      ctx.beginPath();
      ctx.ellipse(0, 0, lf.size, lf.size * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  /** 屏幕空间前景 2.5D 微视差轻摇枝叶（不遮挡核心操作区） */
  renderForegroundParallax(ctx, screenWidth, screenHeight, cameraX) {
    const sway = Math.sin(this.time * 1.55) * 0.065;
    const parallaxX = -(cameraX * 0.22) % 220;
    const tint =
      this.season === 'spring'
        ? 'rgba(84, 122, 94, 0.26)'
        : this.season === 'summer'
          ? 'rgba(68, 114, 106, 0.24)'
          : this.season === 'autumn'
            ? 'rgba(182, 92, 54, 0.24)'
            : 'rgba(116, 104, 108, 0.24)';

    ctx.save();
    ctx.translate(screenWidth + 14 + parallaxX * 0.14, screenHeight + 10);
    ctx.rotate(sway);
    ctx.fillStyle = tint;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(-0.42 - i * 0.25);
      ctx.beginPath();
      ctx.ellipse(-66, -16, 60, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    ctx.save();
    ctx.translate(-14 + parallaxX * 0.12, screenHeight + 8);
    ctx.rotate(-sway * 0.9);
    ctx.fillStyle = tint;
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(0.4 + i * 0.27);
      ctx.beginPath();
      ctx.ellipse(62, -14, 56, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
