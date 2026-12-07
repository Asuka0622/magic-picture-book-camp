import TouchAdapter from '../core/TouchAdapter.js';

export default class SupplyMathGame {
  constructor(audioPool, options = {}) {
    this.audioPool = audioPool;
    this.mode = options.mode || 'slot_count';
    this.scaleAudioPrefix = options.scaleAudioPrefix || 'assets/audio/sfx/scale_';
    this.bounceSfx = options.bounceSfx || 'assets/audio/sfx/gentle_bounce.mp3';
    this.snapSfx = options.snapSfx || 'assets/audio/sfx/wood_snap.mp3';
    this.successVoice = options.successVoice || '';

    this.slots = (options.slots || []).map(s => ({ ...s, filledItemId: s.prefilled ? `prefilled_${s.id}` : null }));
    this.items = (options.items || []).map(it => ({
      ...it,
      originX: it.x,
      originY: it.y,
      consumed: false,
      returning: false
    }));

    this.currentTilt = 0;
    this.targetTilt = 0;
    this.draggingItem = null;
    this.dragStartPt = null;
    this.isCompleted = false;
    this.sprites = options.sprites || {};

    this.onItemPlaced = options.onItemPlaced || (() => {});
    this.onSoftReject = options.onSoftReject || (() => {});
    this.onComplete = options.onComplete || (() => {});
    this._recalcBalanceTilt();
  }

  getNextHintPair() {
    const emptySlot = this.slots.find(s => s.filledItemId === null);
    if (!emptySlot) return null;
    const validItem = this.items.find(
      it => !it.consumed && (!emptySlot.acceptType || emptySlot.acceptType === it.type)
    );
    if (!validItem) return null;
    return {
      start: { x: validItem.x + validItem.w / 2, y: validItem.y + validItem.h / 2 },
      end: { x: emptySlot.x + emptySlot.w / 2, y: emptySlot.y + emptySlot.h / 2 }
    };
  }

  onTouchStart(pt) {
    if (this.isCompleted) return false;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.consumed || item.returning) continue;
      if (TouchAdapter.hitTest(pt.x, pt.y, item)) {
        this.draggingItem = item;
        this.dragStartPt = { x: item.x, y: item.y };
        return true;
      }
    }
    return false;
  }

  onTouchMove(pt) {
    if (!this.draggingItem) return;
    this.draggingItem.x = pt.x - this.draggingItem.w / 2;
    this.draggingItem.y = pt.y - this.draggingItem.h / 2;
  }

  onTouchEnd(pt) {
    if (!this.draggingItem) return;
    const item = this.draggingItem;
    this.draggingItem = null;

    const itemCenter = { x: item.x + item.w / 2, y: item.y + item.h / 2 };
    let matchedSlot = null;
    let rejectedByWrongType = false;

    for (const slot of this.slots) {
      if (slot.filledItemId) continue;
      const slotCenter = { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2 };
      const inSnapRange =
        TouchAdapter.hitTest(pt.x, pt.y, slot) ||
        TouchAdapter.shouldMagneticSnap(this.dragStartPt, itemCenter, slotCenter);

      if (inSnapRange) {
        if (!slot.acceptType || slot.acceptType === item.type) {
          matchedSlot = slot;
          break;
        } else {
          rejectedByWrongType = true;
        }
      }
    }

    if (matchedSlot) {
      this._placeItemInSlot(item, matchedSlot);
    } else {
      item.returning = true;
      if (rejectedByWrongType || this.slots.every(s => s.filledItemId !== null)) {
        if (this.audioPool) this.audioPool.playSfx(this.bounceSfx);
        this.onSoftReject(item.type);
      }
    }
  }

  // 供 GuidanceSystem 25s / 4次失误自动代劳调用
  autoPlaceNextItem() {
    if (this.isCompleted) return;
    const emptySlot = this.slots.find(s => s.filledItemId === null);
    if (!emptySlot) return;
    const validItem = this.items.find(
      it => !it.consumed && (!emptySlot.acceptType || emptySlot.acceptType === it.type)
    );
    if (validItem) this._placeItemInSlot(validItem, emptySlot);
  }

  _placeItemInSlot(item, matchedSlot) {
    item.x = matchedSlot.x + (matchedSlot.w - item.w) / 2;
    item.y = matchedSlot.y + (matchedSlot.h - item.h) / 2;
    item.consumed = true;
    matchedSlot.filledItemId = item.id;

    const filledCount = this.slots.filter(s => s.filledItemId !== null).length;
    if (this.audioPool) {
      if (this.mode === 'slot_count') {
        const scaleIdx = Math.min(10, Math.max(1, filledCount));
        this.audioPool.playSfx(`${this.scaleAudioPrefix}${scaleIdx}.mp3`);
      } else {
        this.audioPool.playSfx(this.snapSfx);
      }
    }

    this._recalcBalanceTilt();
    this.onItemPlaced(filledCount, this.slots.length);

    if (filledCount === this.slots.length) {
      this.isCompleted = true;
      if (this.successVoice && this.audioPool) this.audioPool.playVoice(this.successVoice);
      this.onComplete();
    }
  }

  _recalcBalanceTilt() {
    if (this.mode !== 'balance_scale') return;
    let leftCount = 0;
    let rightCount = 0;
    for (const slot of this.slots) {
      if (!slot.filledItemId) continue;
      if (slot.side === 'left') leftCount++;
      else rightCount++;
    }
    this.targetTilt = Math.max(-0.22, Math.min(0.22, (rightCount - leftCount) * 0.07));
  }

  update(dt) {
    for (const item of this.items) {
      if (!item.returning) continue;
      const dx = item.originX - item.x;
      const dy = item.originY - item.y;
      if (Math.hypot(dx, dy) < 1.5) {
        item.x = item.originX;
        item.y = item.originY;
        item.returning = false;
      } else {
        const factor = Math.min(1, dt * 12);
        item.x += dx * factor;
        item.y += dy * factor;
      }
    }
    if (this.mode === 'balance_scale') {
      this.currentTilt += (this.targetTilt - this.currentTilt) * Math.min(1, dt * 8);
    }
  }

  _resolveItemSprite(type) {
    const map = this.sprites.items || {};
    return map[type] || map.default || null;
  }

  render(ctx) {
    ctx.save();
    const devices = this.sprites.devices || {};

    // 背景机关装饰（木质天平 / 齿轮八音盒）
    if (this.mode === 'balance_scale' && this.slots.length > 0) {
      const cx = this.slots.reduce((sum, s) => sum + s.x + s.w / 2, 0) / this.slots.length;
      const cy = this.slots[0].y + this.slots[0].h + 36;
      if (devices.scale) {
        ctx.drawImage(devices.scale, cx - 54, cy - 30, 108, 128);
      }
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.currentTilt);
      ctx.fillStyle = '#9B7653';
      ctx.strokeStyle = '#5C432C';
      ctx.lineWidth = 2;
      ctx.fillRect(-195, -7, 390, 14);
      ctx.strokeRect(-195, -7, 390, 14);
      ctx.restore();
    } else if (this.mode === 'music_box' && this.slots.length > 0 && devices.musicbox) {
      const cx = this.slots.reduce((sum, s) => sum + s.x + s.w / 2, 0) / this.slots.length;
      ctx.drawImage(devices.musicbox, cx - 68, this.slots[0].y + 84, 136, 112);
    }

    // 渲染目标槽位（优先青石板底座贴图）
    for (const slot of this.slots) {
      ctx.save();
      if (devices.stone) {
        ctx.globalAlpha = slot.filledItemId ? 0.95 : 0.72;
        ctx.drawImage(devices.stone, slot.x - 4, slot.y - 4, slot.w + 8, slot.h + 8);
        ctx.globalAlpha = 1.0;
      } else {
        ctx.fillStyle = slot.filledItemId ? 'rgba(123, 160, 138, 0.25)' : 'rgba(246, 241, 227, 0.85)';
        ctx.strokeStyle = slot.color || '#7BA08A';
        ctx.lineWidth = 3;
        if (!slot.filledItemId) ctx.setLineDash([6, 6]);
        this._drawShape(ctx, slot.shape || 'rect', slot.x, slot.y, slot.w, slot.h, true, true);
      }

      if (slot.prefilled) {
        const preImg = this._resolveItemSprite(slot.acceptType || 'stone');
        if (preImg) {
          ctx.drawImage(preImg, slot.x + 6, slot.y + 6, slot.w - 12, slot.h - 12);
        } else {
          ctx.setLineDash([]);
          ctx.fillStyle = slot.color || '#C8A882';
          this._drawShape(ctx, slot.shape || 'circle', slot.x + 10, slot.y + 10, slot.w - 20, slot.h - 20, true, false);
        }
      } else if (!slot.filledItemId) {
        // 无文字图形剪影提示：用淡雅透明水墨影子示意待放入的物品
        const ghostImg = this._resolveItemSprite(slot.acceptType || 'supply');
        if (ghostImg) {
          ctx.globalAlpha = 0.24;
          ctx.drawImage(ghostImg, slot.x + 10, slot.y + 10, slot.w - 20, slot.h - 20);
          ctx.globalAlpha = 1.0;
        }
      }
      ctx.restore();
    }

    // 渲染可拖拽水墨补给道具
    for (const item of this.items) {
      ctx.save();
      const sprite = this._resolveItemSprite(item.type);
      if (sprite) {
        // 拖拽时柔和放大 1.08x 并带底影
        const lift = this.draggingItem === item ? 1.08 : 1.0;
        const dw = item.w * lift;
        const dh = item.h * lift;
        const dx = item.x + (item.w - dw) / 2;
        const dy = item.y + (item.h - dh) / 2;
        ctx.drawImage(sprite, dx, dy, dw, dh);
      } else {
        ctx.fillStyle = item.color || '#E5A93C';
        ctx.strokeStyle = '#4A3F35';
        ctx.lineWidth = 3;
        this._drawShape(ctx, item.shape || 'circle', item.x, item.y, item.w, item.h, true, true);
        if (item.label) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = 'bold 20px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(item.label, item.x + item.w / 2, item.y + item.h / 2 + 7);
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  _drawShape(ctx, shape, x, y, w, h, doFill, doStroke) {
    ctx.beginPath();
    if (shape === 'circle') {
      ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) / 2, 0, Math.PI * 2);
    } else if (shape === 'triangle') {
      ctx.moveTo(x + w / 2, y);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.closePath();
    } else {
      ctx.rect(x, y, w, h);
    }
    if (doFill) ctx.fill();
    if (doStroke) ctx.stroke();
  }
}
