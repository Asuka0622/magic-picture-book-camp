import TouchAdapter from '../core/TouchAdapter.js';

export default class ParentGate {
  constructor(screenWidth, screenHeight, audioPool, callbacks = {}) {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.audioPool = audioPool;

    // 左上角家长印章（x:16, y:16），避开右上角微信系统胶囊安全区
    this.sealRect = { x: 16, y: 16, w: 96, h: 96 };
    this.lockJournalBtnRect = { x: screenWidth / 2 - 140, y: screenHeight * 0.62, w: 280, h: 96 };
    this.handoffStartBtnRect = { x: screenWidth / 2 - 170, y: screenHeight * 0.72, w: 340, h: 96 };

    this.state = 'idle'; // 'handoff' | 'idle' | 'pressing' | 'challenge' | 'unlocked'
    this.pressDuration = 0;
    this.requiredHoldSec = 3.0;
    this.selectedLimitMinutes = 30;
    this.targetSequence = [];
    this.inputSequence = [];
    this.optionButtons = [];
    this.uiAssets = {};

    this.onEasterEggTap = callbacks.onEasterEggTap || (() => {});
    this.onUnlocked = callbacks.onUnlocked || (() => {});
    this.onOpenJournal = callbacks.onOpenJournal || (() => {});
    this.onHandoffComplete = callbacks.onHandoffComplete || (() => {});
    this.onChangeLimit = callbacks.onChangeLimit || (() => {});
  }

  setUiAssets(assets = {}) {
    this.uiAssets = assets;
  }

  openFirstLaunchHandoff(defaultLimit = 30) {
    this.selectedLimitMinutes = defaultLimit;
    this.state = 'handoff';
  }

  handleLockedScreenTouch(pt, onRepeatHandoffVoice) {
    if (TouchAdapter.hitTest(pt.x, pt.y, this.lockJournalBtnRect)) {
      this.onOpenJournal();
      return true;
    }
    if (onRepeatHandoffVoice) onRepeatHandoffVoice();
    return true;
  }

  onTouchStart(pt) {
    if (this.state === 'unlocked') {
      this._handleUnlockedPanelTap(pt);
      return true;
    }
    if (this.state === 'handoff') {
      this._handleHandoffTap(pt);
      return true;
    }
    if (this.state === 'challenge') {
      this._handleChallengeTap(pt);
      return true;
    }
    if (TouchAdapter.hitTest(pt.x, pt.y, this.sealRect)) {
      this.state = 'pressing';
      this.pressDuration = 0;
      return true;
    }
    return false;
  }

  onTouchEnd() {
    if (this.state === 'pressing' && this.pressDuration < this.requiredHoldSec) {
      this.state = 'idle';
      this.pressDuration = 0;
      this.onEasterEggTap();
    }
  }

  update(dt) {
    if (this.state !== 'pressing') return;
    this.pressDuration += dt;
    if (this.pressDuration >= this.requiredHoldSec) {
      this.pressDuration = 0;
      this._openChallenge();
    }
  }

  _handleHandoffTap(pt) {
    [15, 20, 30].forEach((min, idx) => {
      const btnRect = {
        x: this.screenWidth / 2 - 220 + idx * 155,
        y: this.screenHeight * 0.48,
        w: 130,
        h: 84
      };
      if (TouchAdapter.hitTest(pt.x, pt.y, btnRect)) this.selectedLimitMinutes = min;
    });
    if (TouchAdapter.hitTest(pt.x, pt.y, this.handoffStartBtnRect)) {
      this.state = 'idle';
      this.onHandoffComplete(this.selectedLimitMinutes);
    }
  }

  _handleUnlockedPanelTap(pt) {
    [15, 20, 30].forEach((min, idx) => {
      const btnRect = {
        x: this.screenWidth / 2 - 220 + idx * 155,
        y: this.screenHeight * 0.42,
        w: 130,
        h: 78
      };
      if (TouchAdapter.hitTest(pt.x, pt.y, btnRect)) {
        this.selectedLimitMinutes = min;
        this.onChangeLimit(min);
      }
    });

    const journalBtn = {
      x: this.screenWidth / 2 - 230,
      y: this.screenHeight * 0.62,
      w: 220,
      h: 80
    };
    const closeBtn = {
      x: this.screenWidth / 2 + 20,
      y: this.screenHeight * 0.62,
      w: 210,
      h: 80
    };
    if (TouchAdapter.hitTest(pt.x, pt.y, journalBtn)) {
      this.onOpenJournal();
    } else if (TouchAdapter.hitTest(pt.x, pt.y, closeBtn)) {
      this.closePanel();
    }
  }

  _openChallenge() {
    this.state = 'challenge';
    this.inputSequence = [];
    const pool = [{ id: 'bamboo' }, { id: 'lantern' }, { id: 'boat' }, { id: 'cloud' }];
    const shuffled = pool.sort(() => Math.random() - 0.5);
    this.targetSequence = shuffled.slice(0, 3);
    const btnSize = 110;
    const gap = 36;
    const totalW = btnSize * 4 + gap * 3;
    const startX = (this.screenWidth - totalW) / 2;
    const startY = this.screenHeight * 0.48;
    this.optionButtons = shuffled.map((item, idx) => ({
      ...item,
      x: startX + idx * (btnSize + gap),
      y: startY,
      w: btnSize,
      h: btnSize
    }));
  }

  _handleChallengeTap(pt) {
    const modalRect = {
      x: this.screenWidth * 0.15,
      y: this.screenHeight * 0.2,
      w: this.screenWidth * 0.7,
      h: this.screenHeight * 0.6
    };
    if (!TouchAdapter.hitTest(pt.x, pt.y, modalRect)) {
      this.state = 'idle';
      return;
    }
    for (const btn of this.optionButtons) {
      if (TouchAdapter.hitTest(pt.x, pt.y, btn)) {
        const expected = this.targetSequence[this.inputSequence.length];
        if (btn.id === expected.id) {
          this.inputSequence.push(btn.id);
          if (this.inputSequence.length === this.targetSequence.length) {
            this.state = 'unlocked';
            this.onUnlocked();
          }
        } else {
          this.inputSequence = [];
        }
        break;
      }
    }
  }

  closePanel() {
    this.state = 'idle';
  }

  _drawRoundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  render(ctx, drawIconFn) {
    // 始终在左上角绘制闭眼猫头鹰家长印章（优先真实木雕贴图）
    if (this.state !== 'handoff') {
      const cx = this.sealRect.x + this.sealRect.w / 2;
      const cy = this.sealRect.y + this.sealRect.h / 2;
      ctx.save();
      if (this.uiAssets.owlSeal) {
        ctx.fillStyle = 'rgba(246, 241, 227, 0.78)';
        ctx.beginPath();
        ctx.arc(cx, cy, 38, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(this.uiAssets.owlSeal, cx - 34, cy - 34, 68, 68);
      } else {
        ctx.fillStyle = 'rgba(246, 241, 227, 0.9)';
        ctx.strokeStyle = '#7BA08A';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 34, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#4A3F35';
        ctx.beginPath();
        ctx.arc(cx, cy + 2, 18, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (this.state === 'handoff') {
      ctx.save();
      ctx.fillStyle = '#F6F1E3';
      ctx.fillRect(0, 0, this.screenWidth, this.screenHeight);

      // 宣纸内框装饰
      ctx.strokeStyle = 'rgba(123, 160, 138, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(22, 22, this.screenWidth - 44, this.screenHeight - 44);

      if (this.uiAssets.certScroll) {
        const sw = Math.min(620, this.screenWidth * 0.72);
        const sh = sw * (248 / 680);
        ctx.drawImage(this.uiAssets.certScroll, (this.screenWidth - sw) / 2, this.screenHeight * 0.08, sw, sh);
      }
      if (this.uiAssets.sealCloud) ctx.drawImage(this.uiAssets.sealCloud, 48, this.screenHeight - 104, 44, 60);
      if (this.uiAssets.sealDeer) ctx.drawImage(this.uiAssets.sealDeer, this.screenWidth - 98, this.screenHeight - 98, 52, 52);

      ctx.fillStyle = '#4A3F35';
      ctx.font = 'bold 30px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('魔法绘本营地 · 家长交接设置', this.screenWidth / 2, this.screenHeight * 0.22);

      ctx.fillStyle = '#7BA08A';
      ctx.font = '22px sans-serif';
      ctx.fillText('设置宝贝单次探索护眼时长（后续启动自动跳过，到点自动提醒交还手机）：', this.screenWidth / 2, this.screenHeight * 0.40);

      [15, 20, 30].forEach((min, idx) => {
        const bx = this.screenWidth / 2 - 220 + idx * 155;
        const by = this.screenHeight * 0.48;
        const active = this.selectedLimitMinutes === min;
        this._drawRoundRect(ctx, bx, by, 130, 84, 14);
        ctx.fillStyle = active ? '#7BA08A' : 'rgba(255, 255, 255, 0.72)';
        ctx.fill();
        ctx.strokeStyle = active ? '#5B806B' : '#C8A882';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = active ? '#FFFFFF' : '#4A3F35';
        ctx.font = 'bold 25px sans-serif';
        ctx.fillText(`${min} 分钟`, bx + 65, by + 51);
      });

      const btn = this.handoffStartBtnRect;
      this._drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 18);
      ctx.fillStyle = '#C84B31';
      ctx.fill();
      ctx.strokeStyle = '#F6F1E3';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px sans-serif';
      ctx.fillText('交给宝贝开始探索', btn.x + btn.w / 2, btn.y + 58);
      ctx.restore();
      return;
    }

    if (this.state === 'pressing') {
      const cx = this.sealRect.x + this.sealRect.w / 2;
      const cy = this.sealRect.y + this.sealRect.h / 2;
      const progress = Math.min(1, this.pressDuration / this.requiredHoldSec);
      ctx.save();
      ctx.strokeStyle = '#C84B31';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(cx, cy, 42, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
      ctx.stroke();
      ctx.restore();
    }

    if (this.state === 'challenge') {
      ctx.save();
      ctx.fillStyle = 'rgba(43, 43, 43, 0.55)';
      ctx.fillRect(0, 0, this.screenWidth, this.screenHeight);
      this._drawRoundRect(ctx, this.screenWidth * 0.15, this.screenHeight * 0.18, this.screenWidth * 0.7, this.screenHeight * 0.64, 18);
      ctx.fillStyle = '#F6F1E3';
      ctx.fill();
      ctx.strokeStyle = '#C8A882';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#4A3F35';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('家长验证：请按顺序点选上方 3 枚印记', this.screenWidth / 2, this.screenHeight * 0.25);

      this.targetSequence.forEach((t, idx) => {
        ctx.globalAlpha = idx < this.inputSequence.length ? 0.32 : 1.0;
        if (drawIconFn) drawIconFn(ctx, t.id, this.screenWidth * 0.36 + idx * 95, this.screenHeight * 0.29, 60, 60);
      });
      ctx.globalAlpha = 1.0;
      for (const btn of this.optionButtons) {
        this._drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 12);
        ctx.fillStyle = 'rgba(255,255,255,0.68)';
        ctx.fill();
        ctx.strokeStyle = '#7BA08A';
        ctx.lineWidth = 3;
        ctx.stroke();
        if (drawIconFn) drawIconFn(ctx, btn.id, btn.x + 15, btn.y + 15, 80, 80);
      }
      ctx.restore();
    }

    if (this.state === 'unlocked') {
      ctx.save();
      ctx.fillStyle = 'rgba(43, 43, 43, 0.55)';
      ctx.fillRect(0, 0, this.screenWidth, this.screenHeight);
      this._drawRoundRect(ctx, this.screenWidth * 0.13, this.screenHeight * 0.12, this.screenWidth * 0.74, this.screenHeight * 0.76, 18);
      ctx.fillStyle = '#F6F1E3';
      ctx.fill();
      ctx.strokeStyle = '#7BA08A';
      ctx.lineWidth = 4;
      ctx.stroke();

      if (this.uiAssets.certScroll) {
        const sw = Math.min(480, this.screenWidth * 0.52);
        const sh = sw * (248 / 680);
        ctx.drawImage(this.uiAssets.certScroll, (this.screenWidth - sw) / 2, this.screenHeight * 0.14, sw, sh);
      }

      ctx.fillStyle = '#4A3F35';
      ctx.font = 'bold 26px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('家长守护中心 · 护眼与手账', this.screenWidth / 2, this.screenHeight * 0.26);

      [15, 20, 30].forEach((min, idx) => {
        const bx = this.screenWidth / 2 - 220 + idx * 155;
        const by = this.screenHeight * 0.42;
        const active = this.selectedLimitMinutes === min;
        this._drawRoundRect(ctx, bx, by, 130, 78, 12);
        ctx.fillStyle = active ? '#7BA08A' : 'rgba(255, 255, 255, 0.72)';
        ctx.fill();
        ctx.strokeStyle = '#C8A882';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = active ? '#FFFFFF' : '#4A3F35';
        ctx.font = 'bold 24px sans-serif';
        ctx.fillText(`${min} 分钟`, bx + 65, by + 48);
      });

      this._drawRoundRect(ctx, this.screenWidth / 2 - 230, this.screenHeight * 0.62, 220, 80, 14);
      ctx.fillStyle = '#C84B31';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 24px sans-serif';
      ctx.fillText('生成今日营地手账', this.screenWidth / 2 - 120, this.screenHeight * 0.62 + 49);

      this._drawRoundRect(ctx, this.screenWidth / 2 + 20, this.screenHeight * 0.62, 210, 80, 14);
      ctx.fillStyle = '#7BA08A';
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('返回营地画卷', this.screenWidth / 2 + 125, this.screenHeight * 0.62 + 49);
      ctx.restore();
    }
  }

  renderLockJournalButton(ctx) {
    const btn = this.lockJournalBtnRect;
    ctx.save();
    this._drawRoundRect(ctx, btn.x, btn.y, btn.w, btn.h, 16);
    ctx.fillStyle = '#7BA08A';
    ctx.fill();
    ctx.strokeStyle = '#F6F1E3';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('查看今日营地手账', btn.x + btn.w / 2, btn.y + 57);
    ctx.restore();
  }
}
