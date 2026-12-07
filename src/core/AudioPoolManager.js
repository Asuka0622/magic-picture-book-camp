export default class AudioPoolManager {
  constructor() {
    this.bgm = this._createContext(true, 0.45);
    this.voice = this._createContext(false, 1.0);
    this.sfxPool = [
      this._createContext(false, 0.85),
      this._createContext(false, 0.85)
    ];
    this.sfxCursor = 0;
    this.bgmBaseVolume = 0.45;

    this.voice.onEnded(() => this._restoreBgm());
    this.voice.onStop(() => this._restoreBgm());
    this.voice.onError(() => this._restoreBgm());
  }

  _createContext(loop, volume) {
    const ctx = wx.createInnerAudioContext({ useWebAudioImplement: false });
    ctx.loop = loop;
    ctx.volume = volume;
    ctx.obeyMuteSwitch = false; // 强制穿透 iOS 物理静音键
    return ctx;
  }

  playBgm(src) {
    if (!src) return;
    if (this.bgm.src === src && !this.bgm.paused) return;
    this.bgm.src = src;
    this.bgm.volume = this.bgmBaseVolume;
    this.bgm.play();
  }

  playVoice(src, onEndCallback = null) {
    if (!src) {
      if (onEndCallback) onEndCallback();
      return;
    }
    this.voice.stop();
    this.bgm.volume = this.bgmBaseVolume * 0.25;
    this.voice.src = src;
    if (onEndCallback) {
      let called = false;
      const done = () => {
        if (called) return;
        called = true;
        if (this.voice.offEnded) this.voice.offEnded(done);
        if (this.voice.offError) this.voice.offError(done);
        onEndCallback();
      };
      this.voice.onEnded(done);
      this.voice.onError(done);
    }
    this.voice.play();
  }

  stopVoice() {
    this.voice.stop();
    this._restoreBgm();
  }

  playSfx(src, volume = 0.85) {
    if (!src) return;
    const ctx = this.sfxPool[this.sfxCursor];
    this.sfxCursor = (this.sfxCursor + 1) % this.sfxPool.length;
    ctx.stop();
    ctx.volume = Math.max(0, Math.min(1, volume));
    ctx.src = src;
    ctx.play();
  }

  _restoreBgm() {
    this.bgm.volume = this.bgmBaseVolume;
  }

  destroy() {
    this.bgm.destroy();
    this.voice.destroy();
    this.sfxPool.forEach(c => c.destroy());
  }
}
