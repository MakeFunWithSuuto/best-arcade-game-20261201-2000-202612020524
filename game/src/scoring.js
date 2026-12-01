// Risk-reward scoring engine, chain decay, Overdrive trigger, 1UPs, and high scores.
import { DEFAULT_HIGH_SCORES, RISK_RULES, SCORE_TABLE, STORAGE_KEYS } from './config.js';

export function loadHighScores() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.highScores);
    if (!raw) return DEFAULT_HIGH_SCORES.map((row) => ({ ...row }));
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_HIGH_SCORES.map((row) => ({ ...row }));
    }
    return parsed
      .filter((r) => r && typeof r.score === 'number')
      .slice(0, 6)
      .map((r) => ({
        initials: String(r.initials || 'ACE').slice(0, 3).toUpperCase(),
        score: Math.max(0, Math.floor(r.score)),
        wave: Math.max(1, Math.floor(r.wave || 1)),
        mode: String(r.mode || 'ARCADE').slice(0, 10),
      }));
  } catch {
    return DEFAULT_HIGH_SCORES.map((row) => ({ ...row }));
  }
}

export function saveHighScore(entry) {
  const board = loadHighScores();
  board.push({
    initials: String(entry.initials || 'YOU').slice(0, 3).toUpperCase(),
    score: Math.max(0, Math.floor(entry.score)),
    wave: Math.max(1, Math.floor(entry.wave || 1)),
    mode: String(entry.mode || 'ARCADE').slice(0, 10),
  });
  board.sort((a, b) => b.score - a.score);
  const trimmed = board.slice(0, 5);
  try {
    window.localStorage.setItem(STORAGE_KEYS.highScores, JSON.stringify(trimmed));
    window.localStorage.setItem(STORAGE_KEYS.bestScore, String(trimmed[0].score));
  } catch {
    // Ignore storage failure in restricted contexts.
  }
  return trimmed;
}

export function createScoreTracker() {
  const board = loadHighScores();
  const bestScore = board.length > 0 ? board[0].score : 0;
  return {
    score: 0,
    bestScore,
    highScores: board,
    chain: 1,
    maxChain: 1,
    chainTimer: 0,
    overdriveCharge: 0,
    overdriveTimer: 0,
    nextExtraLifeIndex: 0,
    totalKills: 0,
    snapKills: 0,
    counterKills: 0,
    closeKills: 0,
    grazeCount: 0,
    bulletsCancelled: 0,
    shardsCollected: 0,
    waveDamageTaken: false,
    newRecord: false,
    recordedOnBoard: false,
  };
}

export function resetScoreTracker(tracker) {
  const board = loadHighScores();
  const bestScore = Math.max(tracker.bestScore, board[0]?.score ?? 0);
  tracker.score = 0;
  tracker.bestScore = bestScore;
  tracker.highScores = board;
  tracker.chain = 1;
  tracker.maxChain = 1;
  tracker.chainTimer = 0;
  tracker.overdriveCharge = 0;
  tracker.overdriveTimer = 0;
  tracker.nextExtraLifeIndex = 0;
  tracker.totalKills = 0;
  tracker.snapKills = 0;
  tracker.counterKills = 0;
  tracker.closeKills = 0;
  tracker.grazeCount = 0;
  tracker.bulletsCancelled = 0;
  tracker.shardsCollected = 0;
  tracker.waveDamageTaken = false;
  tracker.newRecord = false;
  tracker.recordedOnBoard = false;
}

function addPoints(tracker, rawPoints) {
  const mult = tracker.overdriveTimer > 0 ? 2 : 1;
  const gained = Math.round(rawPoints * mult);
  tracker.score += gained;
  if (tracker.score > tracker.bestScore) {
    tracker.bestScore = tracker.score;
    tracker.newRecord = true;
  }
  let extraLife = false;
  while (
    tracker.nextExtraLifeIndex < RISK_RULES.extraLifeThresholds.length &&
    tracker.score >= RISK_RULES.extraLifeThresholds[tracker.nextExtraLifeIndex]
  ) {
    tracker.nextExtraLifeIndex += 1;
    extraLife = true;
  }
  return { gained, extraLife };
}

function bumpChain(tracker, delta) {
  tracker.chain = Math.min(RISK_RULES.maxChain, tracker.chain + delta);
  tracker.maxChain = Math.max(tracker.maxChain, tracker.chain);
  tracker.chainTimer = RISK_RULES.chainDuration;
}

function addOverdriveCharge(tracker, amount) {
  if (tracker.overdriveTimer > 0) {
    tracker.overdriveTimer = Math.min(RISK_RULES.overdriveDuration, tracker.overdriveTimer + amount * 0.025);
    return false;
  }
  tracker.overdriveCharge = Math.min(RISK_RULES.overdriveChargeGoal, tracker.overdriveCharge + amount);
  if (tracker.overdriveCharge >= RISK_RULES.overdriveChargeGoal) {
    tracker.overdriveCharge = 0;
    tracker.overdriveTimer = RISK_RULES.overdriveDuration;
    return true;
  }
  return false;
}

export function awardKillScore(tracker, kind, weight = 1) {
  tracker.totalKills += 1;
  let base = SCORE_TABLE.normalKill;
  let tag = '';
  let chainGain = 1;
  let chargeGain = 7;

  if (kind === 'counter') {
    base = SCORE_TABLE.counterKill;
    tag = 'COUNTER SHATTER!';
    chainGain = 2;
    chargeGain = 24;
    tracker.snapKills += 1;
    tracker.counterKills += 1;
  } else if (kind === 'snap') {
    base = SCORE_TABLE.snapKill;
    tag = 'SNAP SHATTER!';
    chainGain = 1;
    chargeGain = 18;
    tracker.snapKills += 1;
  } else if (kind === 'close') {
    base = SCORE_TABLE.closeKill;
    tag = 'CLOSE RISK!';
    chainGain = 1;
    chargeGain = 12;
    tracker.closeKills += 1;
  } else if (kind === 'boss') {
    base = SCORE_TABLE.bossDefeat;
    tag = 'WARDEN SHATTERED!';
    chainGain = 4;
    chargeGain = 50;
  }

  bumpChain(tracker, chainGain);
  const triggeredOverdrive = addOverdriveCharge(tracker, chargeGain);
  const { gained, extraLife } = addPoints(tracker, base * weight * tracker.chain);
  return { gained, tag, chain: tracker.chain, triggeredOverdrive, extraLife };
}

export function awardGrazeScore(tracker) {
  tracker.grazeCount += 1;
  tracker.chainTimer = Math.max(tracker.chainTimer, RISK_RULES.chainDuration * 0.85);
  const triggeredOverdrive = addOverdriveCharge(tracker, RISK_RULES.grazeChargeGain);
  const { gained, extraLife } = addPoints(tracker, SCORE_TABLE.grazeTick * tracker.chain);
  return { gained, triggeredOverdrive, extraLife };
}

export function awardBulletCancel(tracker) {
  tracker.bulletsCancelled += 1;
  const triggeredOverdrive = addOverdriveCharge(tracker, 5);
  const { gained, extraLife } = addPoints(tracker, SCORE_TABLE.bulletCancel * tracker.chain);
  return { gained, triggeredOverdrive, extraLife };
}

export function awardShardPickup(tracker) {
  tracker.shardsCollected += 1;
  tracker.chainTimer = Math.max(tracker.chainTimer, RISK_RULES.chainDuration * 0.7);
  const { gained, extraLife } = addPoints(tracker, SCORE_TABLE.shardValue * tracker.chain);
  return { gained, extraLife };
}

export function awardWaveClear(tracker, waveNumber) {
  const noHit = !tracker.waveDamageTaken;
  const raw = SCORE_TABLE.waveClearBase * waveNumber + (noHit ? SCORE_TABLE.noHitWaveBonus * waveNumber : 0);
  const { gained, extraLife } = addPoints(tracker, raw);
  tracker.waveDamageTaken = false;
  return { gained, noHit, extraLife };
}

export function penalizePlayerHit(tracker) {
  tracker.waveDamageTaken = true;
  tracker.chain = Math.max(1, Math.floor(tracker.chain * 0.4));
  tracker.chainTimer = tracker.chain > 1 ? RISK_RULES.chainDuration * 0.5 : 0;
  tracker.overdriveTimer = 0;
  tracker.overdriveCharge = Math.floor(tracker.overdriveCharge * 0.35);
}

export function stepScoreTracker(tracker, dt) {
  if (tracker.overdriveTimer > 0) {
    tracker.overdriveTimer = Math.max(0, tracker.overdriveTimer - dt);
  }
  if (tracker.chain > 1) {
    tracker.chainTimer -= dt;
    if (tracker.chainTimer <= 0) {
      tracker.chain = Math.max(1, tracker.chain - 1);
      tracker.chainTimer = tracker.chain > 1 ? 1.4 : 0;
    }
  }
}
