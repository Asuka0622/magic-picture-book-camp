export default class JournalGenerator {
  constructor() {
    this.width = 750;
    this.height = 1334;
    this.assetPaths = {
      scroll: 'assets/ui/cert_scroll.webp',
      spring: 'assets/ui/badge_spring.webp',
      summer: 'assets/ui/badge_summer.webp',
      autumn: 'assets/ui/badge_autumn.webp',
      winter: 'assets/ui/badge_winter.webp',
      sealCloud: 'assets/ui/seal_cloud.webp',
      sealDeer: 'assets/ui/seal_deer.webp'
    };
  }

  _loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      let img = null;
      if (typeof wx !== 'undefined' && typeof wx.createImage === 'function') {
        img = wx.createImage();
      } else if (typeof Image !== 'undefined') {
        img = new Image();
      } else {
        return resolve(null);
      }
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async _loadUiAssets() {
    const keys = Object.keys(this.assetPaths);
    const loaded = await Promise.all(keys.map(k => this._loadImage(this.assetPaths[k])));
    const map = {};
    keys.forEach((k, i) => { map[k] = loaded[i]; });
    return map;
  }

  async generate(data) {
    const ui = await this._loadUiAssets();
    return new Promise((resolve, reject) => {
      const canvas = wx.createCanvas();
      canvas.width = this.width;
      canvas.height = this.height;
      const ctx = canvas.getContext('2d');

      // 宣纸暖底与双线竹青画框
      ctx.fillStyle = '#F6F1E3';
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.strokeStyle = '#7BA08A';
      ctx.lineWidth = 8;
      ctx.strokeRect(26, 26, this.width - 52, this.height - 52);
      ctx.lineWidth = 2;
      ctx.strokeRect(38, 38, this.width - 76, this.height - 76);

      // 1. 顶部 2.5D 古画卷毕业/每日手账底卡
      if (ui.scroll) {
        ctx.drawImage(ui.scroll, 45, 48, 660, 236);
      }
      ctx.fillStyle = '#4A3F35';
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      const title = data.isFinale ? '四季小画师 · 毕业手账' : '魔法绘本营地 · 每日手账';
      ctx.fillText(title, this.width / 2, 152);

      ctx.fillStyle = '#7BA08A';
      ctx.font = '23px sans-serif';
      ctx.fillText(
        `${data.dateStr}  |  小画师：${data.childName || '宝贝'}  |  第 ${data.day || 1} 天`,
        this.width / 2,
        198
      );

      // 2. 四季通关勋章陈列行（按当前进度点亮对应季节）
      const day = data.day || 1;
      const badges = [
        { key: 'spring', label: '春·青竹', unlocked: day >= 1 },
        { key: 'summer', label: '夏·红荷', unlocked: day >= 6 || Boolean(data.isFinale) },
        { key: 'autumn', label: '秋·金杏', unlocked: day >= 11 || Boolean(data.isFinale) },
        { key: 'winter', label: '冬·雪梅', unlocked: day >= 16 || Boolean(data.isFinale) }
      ];
      badges.forEach((b, idx) => {
        const bx = 94 + idx * 146;
        const by = 290;
        ctx.save();
        ctx.globalAlpha = b.unlocked ? 1.0 : 0.25;
        if (ui[b.key]) {
          ctx.drawImage(ui[b.key], bx, by, 102, 102);
        } else {
          ctx.strokeStyle = '#C84B31';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(bx + 51, by + 51, 44, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.fillStyle = '#4A3F35';
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, bx + 51, by + 120);
        ctx.restore();
      });

      // 3. 今日营地探索收获
      this._drawSectionCard(ctx, 64, 428, 622, 206, '今日营地探索收获');
      ctx.textAlign = 'left';
      ctx.fillStyle = '#4A3F35';
      ctx.font = '26px sans-serif';
      ctx.fillText(`• 专注探索时长：${data.playedMinutes || 25} 分钟（已开启护眼作息）`, 94, 510);
      ctx.fillText(`• 象形造物汉字：${(data.learnedZh || []).join('、') || '日、舟、月'}`, 94, 558);
      ctx.fillText(`• 雾谷寻音短语：${(data.learnedEn || []).join(' / ') || 'Panda / Cat / Duck'}`, 94, 606);

      // 4. 小画师亲笔水墨印章
      this._drawSectionCard(ctx, 64, 654, 622, 366, '小画师亲笔水墨印章');
      const strokeEntries = Object.entries(data.simplifiedStrokes || {}).slice(0, 2);
      if (strokeEntries.length === 0) {
        ctx.fillStyle = '#8C7E70';
        ctx.font = '25px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('完成今日象形画台描红后，印章将自动拓印于此', this.width / 2, 855);
      } else {
        strokeEntries.forEach(([char, strokes], idx) => {
          this._drawChildStrokeSeal(ctx, char, strokes, 126 + idx * 278, 728, 210);
        });
      }

      // 5. 今晚睡前亲子小游戏
      this._drawSectionCard(ctx, 64, 1040, 622, 188, '今晚睡前亲子小游戏');
      ctx.fillStyle = '#4A3F35';
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'left';
      this._wrapText(
        ctx,
        data.parentTip || '睡前和宝贝一起指指窗外的月亮，轮流模仿今天遇到的小动物叫声吧！',
        94,
        1122,
        560,
        36
      );

      // 6. 底部祈福小印章（祥云 + 瑞鹿）与分享文案
      if (ui.sealCloud) ctx.drawImage(ui.sealCloud, 72, 1240, 42, 58);
      if (ui.sealDeer) ctx.drawImage(ui.sealDeer, 626, 1244, 52, 52);

      ctx.fillStyle = '#8C7E70';
      ctx.font = '21px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('长按保存手账长图 · 留存孩子的每一次自然发现', this.width / 2, 1278);

      if (typeof canvas.toTempFilePath === 'function') {
        canvas.toTempFilePath({
          x: 0,
          y: 0,
          width: this.width,
          height: this.height,
          destWidth: this.width,
          destHeight: this.height,
          fileType: 'png',
          success: res => resolve(res.tempFilePath),
          fail: reject
        });
      } else if (typeof canvas.toDataURL === 'function') {
        resolve(canvas.toDataURL('image/png'));
      } else {
        resolve('');
      }
    });
  }

  _drawSectionCard(ctx, x, y, w, h, title) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.strokeStyle = '#C8A882';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = '#7BA08A';
    ctx.fillRect(x, y, w, 48);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 25px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 24, y + 33);
    ctx.restore();
  }

  _drawChildStrokeSeal(ctx, char, strokes, boxX, boxY, boxSize) {
    ctx.save();
    ctx.strokeStyle = '#C84B31';
    ctx.lineWidth = 6;
    ctx.strokeRect(boxX, boxY, boxSize, boxSize);
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const stroke of strokes) {
      for (const [px, py] of stroke) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
    const spanW = Math.max(40, maxX - minX);
    const spanH = Math.max(40, maxY - minY);
    const padding = 28;
    const scale = (boxSize - padding * 2) / Math.max(spanW, spanH);
    const offsetX = boxX + (boxSize - spanW * scale) / 2 - minX * scale;
    const offsetY = boxY + (boxSize - spanH * scale) / 2 - minY * scale;

    ctx.strokeStyle = '#C84B31';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const stroke of strokes) {
      if (stroke.length < 2) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0][0] * scale + offsetX, stroke[0][1] * scale + offsetY);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i][0] * scale + offsetX, stroke[i][1] * scale + offsetY);
      }
      ctx.stroke();
    }
    ctx.fillStyle = '#4A3F35';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`「${char}」`, boxX + boxSize / 2, boxY + boxSize + 38);
    ctx.restore();
  }

  _wrapText(ctx, text, x, y, maxWidth, lineHeight) {
    let line = '';
    let currY = y;
    for (const ch of text) {
      const testLine = line + ch;
      if (ctx.measureText(testLine).width > maxWidth && line.length > 0) {
        ctx.fillText(line, x, currY);
        line = ch;
        currY += lineHeight;
      } else {
        line = testLine;
      }
    }
    if (line) ctx.fillText(line, x, currY);
  }
}
