export default class DifficultyAdapter {
  constructor(initialTier = 'standard') {
    this.tier = initialTier; // 'sprout' | 'standard' | 'advanced'
    this.cleanClearStreak = 0;
    this.currentChapterErrors = 0;
    this.firstReactDelaySec = 0;
  }

  onChapterStart() {
    this.currentChapterErrors = 0;
    this.firstReactDelaySec = 0;
  }

  recordFirstReaction(delaySeconds) {
    this.firstReactDelaySec = delaySeconds;
    if (delaySeconds > 8 && this.tier === 'advanced') this.tier = 'standard';
  }

  recordStrokeReset() {
    this.currentChapterErrors++;
    this._evaluateDowngrade();
  }

  recordMathReject() {
    this.currentChapterErrors++;
    this._evaluateDowngrade();
  }

  _evaluateDowngrade() {
    if (this.currentChapterErrors >= 2) {
      this.cleanClearStreak = 0;
      if (this.tier === 'advanced') this.tier = 'standard';
      else if (this.tier === 'standard') this.tier = 'sprout';
    }
  }

  onChapterComplete() {
    if (this.currentChapterErrors === 0 && this.firstReactDelaySec <= 5) {
      if (++this.cleanClearStreak >= 2) {
        if (this.tier === 'sprout') this.tier = 'standard';
        else if (this.tier === 'standard') this.tier = 'advanced';
        this.cleanClearStreak = 0;
      }
    } else {
      this.cleanClearStreak = 0;
    }
    return this.tier;
  }

  getModifiers() {
    switch (this.tier) {
      case 'sprout':
        return {
          enFogTargetRadius: 72,
          enShowAnimalEarPeek: true,
          enDistractorCount: 0,
          zhStrokeHitRadius: 44,
          zhIsSprout: true,
          mathSimplifyTwoStep: true,
          mathReverseFill: false
        };
      case 'advanced':
        return {
          enFogTargetRadius: 48,
          enShowAnimalEarPeek: false,
          enDistractorCount: 1,
          zhStrokeHitRadius: 32,
          zhIsSprout: false,
          mathSimplifyTwoStep: false,
          mathReverseFill: true
        };
      default:
        return {
          enFogTargetRadius: 56,
          enShowAnimalEarPeek: true,
          enDistractorCount: 0,
          zhStrokeHitRadius: 36,
          zhIsSprout: false,
          mathSimplifyTwoStep: false,
          mathReverseFill: false
        };
    }
  }
}
