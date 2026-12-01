// Tunable arcade parameters, foundry palette, and risk-reward scoring tables for KILNWIRE.

export const STEP = 1 / 60;
export const MAX_FRAME_DT = 0.08;

export const CANVAS_SIZE = Object.freeze({
  width: 1280,
  height: 720,
});

export const ARENA = Object.freeze({
  left: 36,
  top: 78,
  right: 1244,
  bottom: 682,
  width: 1208,
  height: 604,
  cx: 640,
  cy: 380,
});

export const PALETTE = Object.freeze({
  bezelBg: '#080c15',
  bezelInner: '#0d1322',
  floorOuter: '#090f1e',
  floorInner: '#152442',
  floorGrid: 'rgba(214, 180, 110, 0.08)',
  floorRing: 'rgba(214, 180, 110, 0.16)',
  brass: '#d4af63',
  brassBright: '#f5d98e',
  brassDark: '#6b5328',
  ink: '#070a12',
  ivory: '#fffdf4',
  mutedText: '#9aaac7',

  // Player & friendly cyan-gold cues
  playerHull: '#32efe3',
  playerTrim: '#1399a6',
  playerCore: '#ffffff',
  playerShot: '#7efcf2',
  dashArc: '#42fff2',
  dashOverdrive: '#ffd859',
  grazeGold: '#ffd35c',

  // Threats: high-contrast vermilion, molten amber, crimson, violet
  hazardCore: '#fff7e8',
  hazardRed: '#ff3658',
  hazardOrange: '#ff822e',
  hazardAmber: '#ffb838',
  hazardMagenta: '#ff3dc8',
  hazardViolet: '#b45cff',
  telegraphFill: 'rgba(255, 54, 88, 0.16)',
  telegraphStroke: '#ff4b6b',

  // Pickups & positive feedback
  shardGold: '#ffd95a',
  shardEdge: '#ff9c2a',
  shieldGreen: '#4ef29c',
  overdriveTint: 'rgba(255, 198, 72, 0.11)',
});

export const PLAYER_SPEC = Object.freeze({
  moveSpeed: 390,
  focusSpeed: 235,
  hullRadius: 17,
  coreHitRadius: 5.5,
  grazeRadius: 56,
  closeKillRadius: 165,
  magnetRadius: 145,
  fireInterval: 0.115,
  bulletSpeed: 960,
  bulletDamage: 8.5,
  dashDistance: 245,
  dashDuration: 0.14,
  dashCooldown: 1.45,
  dashHitRadius: 38,
  dashCancelRadius: 60,
  dashDamage: 68,
  dashBufferSeconds: 0.12,
  invulnAfterHit: 2.1,
  startingLives: 3,
  maxLives: 5,
  startingCredits: 2,
});

export const RISK_RULES = Object.freeze({
  maxChain: 16,
  chainDuration: 4.8,
  overdriveChain: 8,
  overdriveDuration: 7.5,
  overdriveChargeGoal: 100,
  grazeChargeGain: 14,
  grazeCooldownPerBullet: 0.32,
  dashChargeRefundPerGraze: 0.24,
  counterBonusWindow: 1.0,
  extraLifeThresholds: Object.freeze([45000, 140000, 300000]),
});

export const SCORE_TABLE = Object.freeze({
  normalKill: 120,
  closeKill: 260,
  snapKill: 420,
  counterKill: 640,
  bossPhase: 4500,
  bossDefeat: 12000,
  grazeTick: 40,
  bulletCancel: 65,
  shardValue: 90,
  waveClearBase: 1500,
  noHitWaveBonus: 2000,
});

export const GAME_MODES = Object.freeze([
  { id: 'arcade', label: 'ARCADE', subtitle: '10 Waves + Endless Loop' },
  { id: 'bossrush', label: 'BOSS RUSH', subtitle: 'Wardens & Sovereigns' },
  { id: 'daily', label: 'DAILY SEED', subtitle: 'Fixed Seed Challenge' },
]);

export const STORAGE_KEYS = Object.freeze({
  highScores: 'kilnwire_highscores_v1',
  bestScore: 'kilnwire_best_v1',
  muted: 'kilnwire_muted_v1',
});

export const DEFAULT_HIGH_SCORES = Object.freeze([
  { initials: 'KIL', score: 168400, wave: 10, mode: 'ARCADE' },
  { initials: 'ARC', score: 114200, wave: 8, mode: 'ARCADE' },
  { initials: 'VEX', score: 78650, wave: 6, mode: 'ARCADE' },
  { initials: 'SOL', score: 46900, wave: 4, mode: 'ARCADE' },
  { initials: 'NIX', score: 24500, wave: 3, mode: 'ARCADE' },
]);
