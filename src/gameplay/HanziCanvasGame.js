import TouchAdapter from '../core/TouchAdapter.js';

export default class HanziCanvasGame {
  constructor(strokeData, options = {}) {
    const useSimple =
      options.isSproutTier &&
      Array.isArray(options.sproutSimplifiedStrokes) &&
      options.sproutSimplifiedStrokes.length > 0;
    this.strokes = useSimple ? options.sproutSimplifiedStrokes : strokeData;
    this.standardDisplayStrokes = strokeData;

    this.hitRadius = options.hitRadius || 36;
    this.passRatio = options.passRatio || 0.75;
    this.maxAreaRatio = options.maxAreaRatio || 1.8;

    this.currentStrokeIdx = Math.min(options.resumeStrokeIdx || 0, this.strokes.length);
    this.activePoints = [];
    this.nextCheckpointIdx = 0;
    this.completedSimplifiedStrokes = [];
    for (let i = 0; i < this.currentStrokeIdx; i++) {
      this.completedSimplifiedStrokes.push(this.strokes[i].map(p => [Math.round(p.x), Math.round(p.y)]));
    }

    this.onStrokeComplete = options.onStrokeComplete || (() => {});
    this.onCharComplete = options.onCharComplete || (() => {});
    this.onInkFadeReset = options.onInkFadeReset || (() => {});
  }

  getCurrentStrokePath() {
    if (this.isFinished()) return [];
    return this.strokes[this.currentStrokeIdx] || [];
  }

  onTouchStart(pt) {
    if (this.isFinished()) return;
    this.activePoints = [pt];
    this.nextCheckpointIdx = 0;
    this._advanceCheckpoints(pt);
  }

  onTouchMove(pt) {
    if (this.isFinished() || this.activePoints.length === 0) return;
    this.activePoints.push(pt);
    this._advanceCheckpoints(pt);
  }

  onTouchEnd() {
    if (this.isFinished() || this.activePoints.length < 2) {
      this.activePoints = [];
      return;
    }

    const stdStroke = this.strokes[this.currentStrokeIdx];
    const hitRatio = this.nextCheckpointIdx / stdStroke.length;
    const userArea = this._calcBoundingArea(this.activePoints);
    const stdArea = Math.max(this._calcBoundingArea(stdStroke), 2500);

    if (userArea > stdArea * this.maxAreaRatio || hitRatio < this.passRatio) {
      this.activePoints = [];
      this.nextCheckpointIdx = 0;
      this.onInkFadeReset(this.currentStrokeIdx);
      return;
    }

    const simplified = TouchAdapter.simplifyStroke(this.activePoints, 4.0).map(p => [Math.round(p.x), Math.round(p.y)]);
    this._completeCurrentStroke(simplified);
  }

  // 供 GuidanceSystem 25s / 4次失误自动代劳调用
  autoCompleteNextStroke() {
    if (this.isFinished()) return;
    const stdStroke = this.strokes[this.currentStrokeIdx];
    const simplified = stdStroke.map(p => [Math.round(p.x), Math.round(p.y)]);
    this._completeCurrentStroke(simplified);
  }

  _completeCurrentStroke(simplified) {
    this.completedSimplifiedStrokes.push(simplified);
    this.activePoints = [];
    this.currentStrokeIdx++;
    this.onStrokeComplete(this.currentStrokeIdx, simplified);
    if (this.isFinished()) {
      this.onCharComplete(this.completedSimplifiedStrokes);
    }
  }

  _advanceCheckpoints(pt) {
    const stdStroke = this.strokes[this.currentStrokeIdx];
    while (this.nextCheckpointIdx < stdStroke.length) {
      const target = stdStroke[this.nextCheckpointIdx];
      if (Math.hypot(pt.x - target.x, pt.y - target.y) <= this.hitRadius) this.nextCheckpointIdx++;
      else break;
    }
  }

  _calcBoundingArea(points) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of points) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    return Math.max(20, maxX - minX) * Math.max(20, maxY - minY);
  }

  isFinished() {
    return this.currentStrokeIdx >= this.strokes.length;
  }

  render(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 18;
    ctx.strokeStyle = '#2B2B2B';

    if (this.isFinished()) {
      for (const stroke of this.standardDisplayStrokes) this._drawSmoothCurve(ctx, stroke);
      ctx.restore();
      return;
    }

    for (let i = 0; i < this.currentStrokeIdx; i++) this._drawSmoothCurve(ctx, this.strokes[i]);

    const curr = this.strokes[this.currentStrokeIdx];
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(218, 165, 32, 0.85)';
    this._drawSmoothCurve(ctx, curr);
    ctx.restore();

    // 起点呼吸标记
    if (curr && curr.length > 0) {
      ctx.fillStyle = '#C84B31';
      ctx.beginPath();
      ctx.arc(curr[0].x, curr[0].y, 8, 0, Math.PI * 2);
      ctx.fill();
    }

    if (this.activePoints.length > 1) {
      ctx.lineWidth = 16;
      ctx.strokeStyle = '#3A3A3A';
      this._drawSmoothCurve(ctx, this.activePoints);
    }
    ctx.restore();
  }

  _drawSmoothCurve(ctx, pts) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length - 1; i++) {
      const midX = (pts[i].x + pts[i + 1].x) / 2;
      const midY = (pts[i].y + pts[i + 1].y) / 2;
      ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
    }
    const last = pts[pts.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
}
