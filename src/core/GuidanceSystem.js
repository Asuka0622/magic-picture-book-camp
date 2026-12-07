export default class GuidanceSystem {
  constructor(audioPool = null) {
    this.audioPool = audioPool;
    this.idleTime = 0;
    this.errorCount = 0;
    this.isActive = false;

    this.stage5Triggered = false;
    this.stage25Triggered = false;

    this.autoAssistSeconds = 25.0;
    this.maxErrorsBeforeAssist = 4;

    this.focusPoint = null;
    this.demoPath = [];
    this.taskVoiceSrc = '';
    this.assistVoiceSrc = 'assets/audio/sfx/firefly_assist.mp3';

    this.onStage5Cue = null;
    this.onStage25AutoAssist = null;
  }

  startGuidance(focusPoint, demoPath = [], options = {}) {
    this.focusPoint = focusPoint;
    this.demoPath = demoPath;
    this.taskVoiceSrc = options.taskVoiceSrc || '';
    this.onStage5Cue = options.onStage5Cue || null;
    this.onStage25AutoAssist = options.onStage25AutoAssist || null;

    this.idleTime = 0;
    this.errorCount = 0;
    this.stage5Triggered = false;
    this.stage25Triggered = false;
    this.isActive = true;
  }

  notifyUserAction() {
    this.idleTime = 0;
    this.stage5Triggered = false;
  }

  recordAttemptError() {
    if (!this.isActive || this.stage25Triggered) return;
    this.errorCount++;
    if (this.errorCount >= this.maxErrorsBeforeAssist) {
      this._triggerAutoAssist();
    }
  }

  replayAnimalCue() {
    this.notifyUserAction();
    if (this.audioPool && this.taskVoiceSrc) {
      this.audioPool.playVoice(this.taskVoiceSrc);
    }
    if (this.onStage5Cue) this.onStage5Cue();
  }

  _triggerAutoAssist() {
    this.stage25Triggered = true;
    this.isActive = false;
    if (this.audioPool && this.assistVoiceSrc) {
      this.audioPool.playVoice(this.assistVoiceSrc);
    }
    if (this.onStage25AutoAssist) {
      this.onStage25AutoAssist();
    }
  }

  stop() {
    this.isActive = false;
    this.focusPoint = null;
    this.demoPath = [];
  }

  update(dt) {
    if (!this.isActive) return;
    this.idleTime += dt;

    if (this.idleTime >= 5.0 && !this.stage5Triggered) {
      this.stage5Triggered = true;
      if (this.onStage5Cue) this.onStage5Cue();
    }

    if (this.idleTime >= this.autoAssistSeconds && !this.stage25Triggered) {
      this._triggerAutoAssist();
    }
  }

  render(ctx) {
    if (!this.isActive || !this.focusPoint) return;

    const pulse = 0.5 + 0.5 * Math.sin(this.idleTime * 3.5);
    const radius = 26 + pulse * 12;

    ctx.save();
    ctx.strokeStyle = `rgba(235, 185, 65, ${0.45 + pulse * 0.4})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(this.focusPoint.x, this.focusPoint.y, radius, 0, Math.PI * 2);
    ctx.stroke();

    if (this.idleTime >= 10.0 && this.demoPath.length >= 2) {
      const cycleDuration = 2.2;
      const t = ((this.idleTime - 10.0) % cycleDuration) / cycleDuration;
      const pos = this._samplePath(this.demoPath, t);

      if (pos) {
        const glow = ctx.createRadialGradient(pos.x, pos.y, 4, pos.x, pos.y, 28);
        glow.addColorStop(0, 'rgba(255, 248, 190, 0.95)');
        glow.addColorStop(0.5, 'rgba(240, 200, 80, 0.45)');
        glow.addColorStop(1, 'rgba(240, 200, 80, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(pos.x, pos.y, 28, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  _samplePath(pts, progress) {
    if (pts.length === 2) {
      return {
        x: pts[0].x + (pts[1].x - pts[0].x) * progress,
        y: pts[0].y + (pts[1].y - pts[0].y) * progress
      };
    }
    const scaled = progress * (pts.length - 1);
    const idx = Math.min(pts.length - 2, Math.floor(scaled));
    const localT = scaled - idx;
    return {
      x: pts[idx].x + (pts[idx + 1].x - pts[idx].x) * localT,
      y: pts[idx].y + (pts[idx + 1].y - pts[idx].y) * localT
    };
  }
}
