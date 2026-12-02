// Deterministic live-simulation screenshot director for ?shot=action|boss|title|gameover.
import { ARENA, PLAYER_SPEC, STEP } from './config.js';
import { instantRestart, stepWorldFrame } from './world.js';
import { startWave } from './waves.js';

export function computeAutopilotInput(world, opts = {}) {
  const aggressive = opts.aggressive ?? true;
  const holdFire = opts.holdFire ?? false;
  const preferSnap = opts.preferSnap ?? true;
  const player = world.player;
  let steerX = 0;
  let steerY = 0;

  // Dodge close bullets while weaving near graze range (40..72px)
  for (let i = 0; i < world.enemyBullets.length; i += 1) {
    const b = world.enemyBullets[i];
    const dx = player.x - b.x;
    const dy = player.y - b.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < 44) {
      const push = (1 - d / 46) * 3.4;
      steerX += (dx / d) * push;
      steerY += (dy / d) * push;
    } else if (d < 78 && aggressive) {
      // Tangential graze skim!
      steerX += (-dy / d) * 0.65;
      steerY += (dx / d) * 0.65;
    }
  }

  for (let i = 0; i < world.hazards.length; i += 1) {
    const hz = world.hazards[i];
    if (hz.kind === 'ring') {
      const dx = player.x - hz.x;
      const dy = player.y - hz.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d < hz.radius + 32) {
        steerX += (dx / d) * 3.2;
        steerY += (dy / d) * 3.2;
      }
    }
  }

  // Pick nearest enemy to engage with Snap-Dash or pulse fire
  let target = null;
  let bestDist = Infinity;
  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d < bestDist) {
      bestDist = d;
      target = e;
    }
  }

  if (target) {
    const dx = target.x - player.x;
    const dy = target.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    const ideal = preferSnap ? 145 : 210;
    const radial = d > ideal ? 0.9 : -0.45;
    steerX += (dx / d) * radial + (-dy / d) * 0.55;
    steerY += (dy / d) * radial + (dx / d) * 0.55;
  }

  if (player.x < ARENA.left + 135) steerX += 1.6;
  if (player.x > ARENA.right - 135) steerX -= 1.6;
  if (player.y < ARENA.top + 115) steerY += 1.6;
  if (player.y > ARENA.bottom - 115) steerY -= 1.6;

  const mag = Math.hypot(steerX, steerY) || 1;
  const wantDash =
    preferSnap &&
    player.dashCooldown <= 0 &&
    target &&
    bestDist < PLAYER_SPEC.dashDistance * 0.94 &&
    bestDist > 55 &&
    (!target.isBoss || world.enemyBullets.length >= 8);

  return {
    moveX: steerX / mag,
    moveY: steerY / mag,
    aimX: target ? target.x : ARENA.cx,
    aimY: target ? target.y : ARENA.cy,
    pointerActive: Boolean(target),
    firing: !holdFire,
    dashBuffered: wantDash,
    confirm: false,
    restart: false,
    pause: false,
    mute: false,
    credit: false,
    modeDelta: 0,
    consumeDash: null,
  };
}

export function stageArcadeShot(shotName, world, seed = 202612) {
  if (shotName === 'title') {
    instantRestart(world, seed);
    world.screen = 'title';
    world.credits = PLAYER_SPEC.startingCredits;
    startWave(world, 3);
    world.waveBanner = null;
    for (let i = 0; i < 240; i += 1) {
      stepWorldFrame(world, {
        moveX: 0, moveY: 0, aimX: ARENA.cx, aimY: ARENA.cy,
        pointerActive: false, firing: false, dashBuffered: false,
        confirm: false, restart: false, pause: false, mute: false, credit: false, modeDelta: 0,
      }, STEP);
    }
    return;
  }

  if (shotName === 'boss') {
    instantRestart(world, seed + 17);
    world.credits = 2;
    startWave(world, 5);
    world.waveBanner = null;
    // Simulate real Boss Wave 5 until Astrolabe Warden is in Phase 2 with beams + spiral + clean HUD
    for (let i = 0; i < 780; i += 1) {
      if (world.screen !== 'play') {
        instantRestart(world, seed + 17 + i);
        startWave(world, 5);
      }
      const boss = world.enemies.find((e) => e.isBoss);
      const holdFire = Boolean(boss && boss.hp < boss.maxHp * 0.56);
      const input = computeAutopilotInput(world, { aggressive: true, holdFire, preferSnap: true });
      world.player.invulnTimer = Math.max(world.player.invulnTimer, 0.05);
      if (world.player.lives < 3) world.player.lives = 3;
      stepWorldFrame(world, input, STEP);
      if (
        i > 240 &&
        boss &&
        boss.phase >= 2 &&
        world.hazards.length >= 2 &&
        world.enemyBullets.length >= 12 &&
        world.scoring.chain >= 4
      ) {
        break;
      }
    }
    world.player.invulnTimer = 0;
    world.waveBanner = null;
    return;
  }

  if (shotName === 'gameover') {
    instantRestart(world, seed + 41);
    world.credits = 1;
    startWave(world, 6);
    world.waveBanner = null;
    // Play authentically with Snap-Dash & grazes to earn real stats, then drift into a clear threat
    for (let i = 0; i < 360 && world.screen === 'play'; i += 1) {
      const input = computeAutopilotInput(world, { aggressive: true, holdFire: i < 180, preferSnap: true });
      if (world.player.lives < 2) world.player.lives = 2;
      stepWorldFrame(world, input, STEP);
      if (world.scoring.snapKills >= 3 && world.scoring.grazeCount >= 5 && i > 200) break;
    }
    world.player.lives = 1;
    world.player.invulnTimer = 0;
    for (let i = 0; i < 500 && world.screen === 'play'; i += 1) {
      let threat = null;
      let bestScore = Infinity;
      for (const b of world.enemyBullets) {
        const d = Math.hypot(b.x - world.player.x, b.y - world.player.y) + (b.x < ARENA.cx + 180 ? 380 : 0);
        if (d < bestScore) { bestScore = d; threat = b; }
      }
      if (!threat && world.enemies.length > 0) {
        threat = world.enemies.find((e) => e.x > ARENA.cx + 140) || world.enemies[0];
      }
      const dx = threat ? threat.x - world.player.x : 1;
      const dy = threat ? threat.y - world.player.y : 0;
      const mag = Math.hypot(dx, dy) || 1;
      stepWorldFrame(world, {
        moveX: dx / mag,
        moveY: dy / mag,
        aimX: ARENA.cx,
        aimY: ARENA.cy,
        pointerActive: false,
        firing: false,
        dashBuffered: false,
        confirm: false,
        restart: false,
        pause: false,
        mute: false,
        credit: false,
        modeDelta: 0,
      }, STEP);
    }
    return;
  }

  // Default: 'action' (COVER SCREENSHOT) — Peak Snap-Dash Shatter moment with ghost afterimages, shockwaves & rich enemies!
  instantRestart(world, seed + 23);
  world.credits = 2;
  startWave(world, 7);
  world.waveBanner = null;
  for (let i = 0; i < 620; i += 1) {
    if (world.screen !== 'play') {
      instantRestart(world, seed + 23 + i);
      startWave(world, 7);
    }
    const holdFire = i < 195 || world.enemies.length <= 6;
    const input = computeAutopilotInput(world, { aggressive: true, holdFire, preferSnap: i > 165 });
    world.player.invulnTimer = Math.max(world.player.invulnTimer, 0.05);
    if (world.player.lives < 3) world.player.lives = 3;
    stepWorldFrame(world, input, STEP);

    if (
      i > 220 &&
      world.enemies.length >= 6 &&
      world.enemyBullets.length >= 12 &&
      world.player.x > ARENA.left + 180 &&
      world.player.x < ARENA.right - 180 &&
      world.player.y > ARENA.top + 120 &&
      world.player.y < ARENA.bottom - 140 &&
      world.fx.ribbons.length > 0 &&
      world.fx.ribbons[world.fx.ribbons.length - 1].life > 0.22 &&
      world.fx.particles.length >= 14 &&
      world.fx.rings.length >= 2 &&
      world.scoring.snapKills >= 2
    ) {
      break;
    }
  }
  world.player.invulnTimer = 0;
  world.waveBanner = null;
}
