// Unified game state machine, zero-latency instant restart, and fixed-step simulation.
import { ARENA, GAME_MODES, PALETTE, PLAYER_SPEC } from './config.js';
import { createSeededRng, dailySeedNumber } from './rng.js';
import { createScoreTracker, resetScoreTracker, saveHighScore, stepScoreTracker } from './scoring.js';
import { createEffectsEngine, resetEffects, spawnScorePopup, stepEffects } from './effects.js';
import { clearDeathAudit, createDeathAudit, stepDeathAudit } from './deathAudit.js';
import { resetEntityIds, stepEnemies } from './enemies.js';
import { createWaveDirector, startWave, stepWaveDirector } from './waves.js';
import { resolveCombatCollisions, stepPlayerMovement } from './combat.js';

function createFreshPlayer() {
  return {
    x: ARENA.cx,
    y: ARENA.cy + 115,
    vx: 0,
    vy: 0,
    aimAngle: -Math.PI * 0.5,
    lives: PLAYER_SPEC.startingLives,
    invulnTimer: 1.0,
    fireTimer: 0,
    dashCooldown: 0,
    dashActiveTimer: 0,
    dashStartX: ARENA.cx,
    dashStartY: ARENA.cy + 115,
    grazeGlow: 0,
    squash: 1,
  };
}

export function createGameWorld(audio, initialSeed = 104729) {
  const world = {
    screen: 'title', // 'title' | 'play' | 'paused' | 'gameover'
    mode: 'arcade',
    baseSeed: initialSeed,
    runCount: 0,
    rng: createSeededRng(initialSeed),
    audio,
    time: 0,
    wave: 1,
    credits: PLAYER_SPEC.startingCredits,
    player: createFreshPlayer(),
    enemies: [],
    playerBullets: [],
    enemyBullets: [],
    hazards: [],
    shards: [],
    scoring: createScoreTracker(),
    fx: createEffectsEngine(),
    deathAudit: createDeathAudit(),
    waveDirector: createWaveDirector(),
    waveBanner: null,
    statusText: 'KILNWIRE ready. Press Space or click to start.',
    grantExtraLife() {
      if (world.player.lives < PLAYER_SPEC.maxLives) {
        world.player.lives += 1;
        world.audio.playExtraLife();
        spawnScorePopup(world.fx, world.player.x, world.player.y - 46, '1UP! EXTRA LIFE', PALETTE.shieldGreen, 22);
      }
    },
    onGameOver() {
      world.screen = 'gameover';
      if (!world.scoring.recordedOnBoard && world.scoring.score > 0) {
        world.scoring.highScores = saveHighScore({
          initials: 'YOU',
          score: world.scoring.score,
          wave: world.wave,
          mode: world.mode.toUpperCase(),
        });
        world.scoring.recordedOnBoard = true;
      }
      world.statusText = `Game Over. Final score ${world.scoring.score} on wave ${world.wave}. Press R or Space to restart instantly.`;
    },
  };

  return world;
}

export function instantRestart(world, seedOverride = null) {
  world.runCount += 1;
  const seed = seedOverride !== null
    ? seedOverride
    : world.mode === 'daily'
      ? dailySeedNumber()
      : (world.baseSeed + world.runCount * 7919) >>> 0;

  world.rng = createSeededRng(seed);
  resetEntityIds();
  world.time = 0;
  world.wave = 1;
  world.player = createFreshPlayer();
  world.enemies.length = 0;
  world.playerBullets.length = 0;
  world.enemyBullets.length = 0;
  world.hazards.length = 0;
  world.shards.length = 0;
  resetScoreTracker(world.scoring);
  resetEffects(world.fx);
  clearDeathAudit(world.deathAudit);
  world.waveDirector = createWaveDirector();
  world.screen = 'play';
  startWave(world, 1);
  world.statusText = `Wave 1 started in ${world.mode} mode.`;
}

export function cycleGameMode(world, delta) {
  if (delta === -101) {
    world.mode = 'arcade';
    return;
  }
  if (delta === -102) {
    world.mode = 'bossrush';
    return;
  }
  if (delta === -103) {
    world.mode = 'daily';
    return;
  }
  const idx = GAME_MODES.findIndex((m) => m.id === world.mode);
  const next = (idx + delta + GAME_MODES.length) % GAME_MODES.length;
  world.mode = GAME_MODES[next].id;
}

export function stepWorldFrame(world, input, dt) {
  if (input.mute) {
    world.audio.toggleMute();
  }
  if (input.credit) {
    world.credits = Math.min(9, world.credits + 1);
    world.audio.playExtraLife();
  }

  if (world.screen === 'title') {
    if (input.modeDelta !== 0) {
      cycleGameMode(world, input.modeDelta);
    }
    if (input.confirm || input.restart) {
      world.audio.unlock();
      if (world.credits > 0) world.credits -= 1;
      instantRestart(world);
      return;
    }
    // Live attract-mode arena animation behind the title card
    stepAttractBackdrop(world, dt);
    return;
  }

  if (world.screen === 'paused') {
    if (input.pause) {
      world.screen = 'play';
      return;
    }
    if (input.restart) {
      instantRestart(world);
      return;
    }
    return;
  }

  if (world.screen === 'gameover') {
    world.time += dt;
    // Zero-latency instant restart on R, Space, Enter, or Click!
    if (input.restart || input.confirm) {
      world.audio.unlock();
      if (world.credits === 0) world.credits = PLAYER_SPEC.startingCredits;
      else world.credits -= 1;
      instantRestart(world);
      return;
    }
    return;
  }

  // Active gameplay screen
  if (input.pause) {
    world.screen = 'paused';
    return;
  }
  if (input.restart) {
    instantRestart(world);
    return;
  }

  world.time += dt;
  if (world.waveBanner && world.waveBanner.timer > 0) {
    world.waveBanner.timer = Math.max(0, world.waveBanner.timer - dt);
  }

  stepEffects(world.fx, dt, world.rng);
  stepDeathAudit(world.deathAudit, dt);

  // During Sakurai hitstop, pause physics/actors while hit-marks & shake stay alive!
  if (world.fx.hitstopTimer > 0) {
    return;
  }

  stepScoreTracker(world.scoring, dt);
  stepPlayerMovement(world, input, dt);
  stepEnemies(world, dt);
  resolveCombatCollisions(world, dt);

  if (world.screen === 'play') {
    stepWaveDirector(world, dt);
  }
}

function stepAttractBackdrop(world, dt) {
  if (world.enemies.length === 0 && world.waveDirector.queue.length === 0) {
    startWave(world, 2);
    world.waveBanner = null;
  }
  world.time += dt;
  const orbitX = ARENA.cx + Math.cos(world.time * 0.9) * 210;
  const orbitY = ARENA.cy + Math.sin(world.time * 1.2) * 130;
  const fakeInput = {
    moveX: Math.max(-1, Math.min(1, (orbitX - world.player.x) / 60)),
    moveY: Math.max(-1, Math.min(1, (orbitY - world.player.y) / 60)),
    aimX: ARENA.cx,
    aimY: ARENA.cy,
    pointerActive: false,
    firing: true,
    dashBuffered: false,
    consumeDash: null,
  };
  world.player.invulnTimer = 1;
  stepEffects(world.fx, dt, world.rng);
  stepPlayerMovement(world, fakeInput, dt);
  stepEnemies(world, dt);
  resolveCombatCollisions(world, dt);
  if (world.enemies.length < 4 && world.waveDirector.queue.length === 0) {
    startWave(world, 2);
    world.waveBanner = null;
  } else {
    stepWaveDirector(world, dt);
  }
}
