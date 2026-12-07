export default class AntiAddictionTimer {
  constructor(profile = {}, audioPool = null, callbacks = {}) {
    this.audioPool = audioPool;
    this.dailyLimitSeconds = (profile.daily_limit_minutes || 30) * 60;
    this.elapsedSeconds = profile.today_played_seconds || 0;
    this.lastActiveDate = profile.last_active_date || this._getTodayStr();

    this.eyeRestThreshold = 15 * 60;
    this.eyeRestTriggered = this.elapsedSeconds >= this.eyeRestThreshold;
    this.isEyeResting = false;
    this.eyeRestRemainingSec = 0;

    this.isSleepLocked = this.elapsedSeconds >= this.dailyLimitSeconds;
    this.lockMode = this._resolveLockMode(); // 'nap' | 'night'
    this.isPaused = false;

    this.eyeRestVoiceSrc = 'assets/audio/sfx/eye_rest_20s.mp3';
    this.handoffVoiceSrc = 'assets/audio/sfx/handoff_to_parent.mp3';

    this.lastPersistTime = Date.now();
    this.onEyeRestStart = callbacks.onEyeRestStart || (() => {});
    this.onEyeRestEnd = callbacks.onEyeRestEnd || (() => {});
    this.onSleepLock = callbacks.onSleepLock || (() => {});
    this.onPersist = callbacks.onPersist || (() => {});
    this._checkDateRollover();
  }

  _getTodayStr() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  _resolveLockMode() {
    const hour = new Date().getHours();
    return hour >= 18 || hour < 6 ? 'night' : 'nap';
  }

  _checkDateRollover() {
    const today = this._getTodayStr();
    if (this.lastActiveDate !== today) {
      this.lastActiveDate = today;
      this.elapsedSeconds = 0;
      this.eyeRestTriggered = false;
      this.isEyeResting = false;
      this.isSleepLocked = false;
      this._persistState();
    }
  }

  onAppShow() {
    this._checkDateRollover();
    this.lockMode = this._resolveLockMode();
    this.isPaused = false;
  }

  onAppHide() {
    this.isPaused = true;
    this._persistState();
  }

  setDailyLimitMinutes(minutes) {
    const valid = [15, 20, 30].includes(minutes) ? minutes : 30;
    this.dailyLimitSeconds = valid * 60;
    this.isSleepLocked = this.elapsedSeconds >= this.dailyLimitSeconds;
    this._persistState();
    if (this.isSleepLocked) this._enterSleepLock();
  }

  playHandoffReminder() {
    if (this.audioPool && this.handoffVoiceSrc) this.audioPool.playVoice(this.handoffVoiceSrc);
  }

  _enterSleepLock() {
    this.isSleepLocked = true;
    this.isEyeResting = false;
    this.lockMode = this._resolveLockMode();
    this.playHandoffReminder();
    this.onSleepLock(this.lockMode);
  }

  update(dt) {
    if (this.isPaused || this.isSleepLocked) return;

    if (this.isEyeResting) {
      this.eyeRestRemainingSec -= dt;
      if (this.eyeRestRemainingSec <= 0) {
        this.isEyeResting = false;
        this.onEyeRestEnd();
      }
      return;
    }

    this.elapsedSeconds += dt;

    if (
      !this.eyeRestTriggered &&
      this.elapsedSeconds >= this.eyeRestThreshold &&
      this.dailyLimitSeconds > this.eyeRestThreshold
    ) {
      this.eyeRestTriggered = true;
      this.isEyeResting = true;
      this.eyeRestRemainingSec = 20.0;
      if (this.audioPool && this.eyeRestVoiceSrc) this.audioPool.playVoice(this.eyeRestVoiceSrc);
      this.onEyeRestStart();
      return;
    }

    if (this.elapsedSeconds >= this.dailyLimitSeconds) {
      this.elapsedSeconds = this.dailyLimitSeconds;
      this._persistState();
      this._enterSleepLock();
      return;
    }

    if (Date.now() - this.lastPersistTime >= 15000) this._persistState();
  }

  _persistState() {
    this.lastPersistTime = Date.now();
    this.onPersist({
      today_played_seconds: Math.floor(this.elapsedSeconds),
      last_active_date: this.lastActiveDate,
      daily_limit_minutes: Math.round(this.dailyLimitSeconds / 60)
    });
  }
}
