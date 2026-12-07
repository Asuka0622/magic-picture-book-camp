export const TOUCH_CONFIG = {
  MIN_HITBOX: 96,       // 最小逻辑触控热区 96px
  EDGE_DEAD_ZONE: 20,   // 屏幕四周 20px 防手掌误触盲区
  SNAP_RATIO: 0.5,      // 拖拽过半程即自动磁吸
  SNAP_RADIUS: 60       // 进入目标中心 60px 内直接吸附
};

export default class TouchAdapter {
  constructor(screenWidth, screenHeight) {
    this.screenWidth = screenWidth;
    this.screenHeight = screenHeight;
    this.activeTouchId = null;
    this.listeners = { start: [], move: [], end: [] };
    this._bindWeChatEvents();
  }

  _bindWeChatEvents() {
    wx.onTouchStart(res => {
      if (this.activeTouchId !== null) return;
      const touch = res.changedTouches[0];
      if (!touch || this._isInDeadZone(touch.clientX, touch.clientY)) return;
      this.activeTouchId = touch.identifier;
      this._emit('start', { x: touch.clientX, y: touch.clientY, time: Date.now() });
    });

    wx.onTouchMove(res => {
      if (this.activeTouchId === null) return;
      const touch = Array.from(res.changedTouches).find(t => t.identifier === this.activeTouchId);
      if (!touch) return;
      this._emit('move', { x: touch.clientX, y: touch.clientY, time: Date.now() });
    });

    const handleEnd = res => {
      if (this.activeTouchId === null) return;
      const touch = Array.from(res.changedTouches).find(t => t.identifier === this.activeTouchId);
      if (!touch) return;
      this.activeTouchId = null;
      this._emit('end', { x: touch.clientX, y: touch.clientY, time: Date.now() });
    };

    wx.onTouchEnd(handleEnd);
    wx.onTouchCancel(handleEnd);
  }

  _isInDeadZone(x, y) {
    const m = TOUCH_CONFIG.EDGE_DEAD_ZONE;
    return x < m || x > this.screenWidth - m || y < m || y > this.screenHeight - m;
  }

  on(event, cb) {
    if (this.listeners[event]) this.listeners[event].push(cb);
  }

  off(event, cb) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(fn => fn !== cb);
  }

  _emit(event, payload) {
    this.listeners[event].forEach(cb => cb(payload));
  }

  static hitTest(px, py, rect) {
    const w = Math.max(rect.w, TOUCH_CONFIG.MIN_HITBOX);
    const h = Math.max(rect.h, TOUCH_CONFIG.MIN_HITBOX);
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    return px >= cx - w / 2 && px <= cx + w / 2 && py >= cy - h / 2 && py <= cy + h / 2;
  }

  static shouldMagneticSnap(startPt, currentPt, targetPt) {
    const totalDist = Math.hypot(targetPt.x - startPt.x, targetPt.y - startPt.y);
    const remainDist = Math.hypot(targetPt.x - currentPt.x, targetPt.y - currentPt.y);
    if (remainDist <= TOUCH_CONFIG.SNAP_RADIUS) return true;
    if (totalDist > 0 && (totalDist - remainDist) / totalDist >= TOUCH_CONFIG.SNAP_RATIO) return true;
    return false;
  }

  static simplifyStroke(points, epsilon = 4.0) {
    if (!points || points.length <= 2) return points;
    let maxDist = 0;
    let index = 0;
    const start = points[0];
    const end = points[points.length - 1];

    for (let i = 1; i < points.length - 1; i++) {
      const d = this._perpendicularDist(points[i], start, end);
      if (d > maxDist) {
        maxDist = d;
        index = i;
      }
    }

    if (maxDist > epsilon) {
      const left = this.simplifyStroke(points.slice(0, index + 1), epsilon);
      const right = this.simplifyStroke(points.slice(index), epsilon);
      return left.slice(0, -1).concat(right);
    }
    return [start, end];
  }

  static _perpendicularDist(pt, lineStart, lineEnd) {
    const dx = lineEnd.x - lineStart.x;
    const dy = lineEnd.y - lineStart.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(pt.x - lineStart.x, pt.y - lineStart.y);
    const num = Math.abs(dy * pt.x - dx * pt.y + lineEnd.x * lineStart.y - lineEnd.y * lineStart.x);
    return num / Math.sqrt(lenSq);
  }
}
