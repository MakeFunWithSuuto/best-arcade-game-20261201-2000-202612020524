// Enemy archetypes, articulated multi-phase bosses, telegraphed attacks, and movement AI.
import { ARENA, PALETTE } from './config.js';

export const ENEMY_ROSTER = Object.freeze({
  drifter: {
    name: 'BRONZE DRIFTER',
    hp: 26,
    radius: 17,
    speed: 108,
    scoreWeight: 1,
    color: '#ff6e3a',
    attackName: 'EMBER BOLT',
    tip: 'Graze its slow bolts to build Snap charge, then Snap-Dash to shatter.',
  },
  lancer: {
    name: 'CRIMSON LANCER',
    hp: 34,
    radius: 19,
    speed: 120,
    scoreWeight: 1.5,
    color: '#ff3658',
    attackName: 'LOCK-ON LUNGE',
    tip: 'Snap-Dash into a Lancer during its dashed aim lock for a COUNTER SHATTER.',
  },
  spinner: {
    name: 'AMBER PINWHEEL',
    hp: 46,
    radius: 21,
    speed: 78,
    scoreWeight: 1.4,
    color: '#ffaa30',
    attackName: 'FOUR-SPOKE SPIRAL',
    tip: 'Orbit its spiral arms to farm Graze charge, then slash across to cancel bullets.',
  },
  bastion: {
    name: 'OBSIDIAN BASTION',
    hp: 58,
    radius: 23,
    speed: 68,
    scoreWeight: 1.7,
    color: '#f2507b',
    attackName: 'SHIELD VOLLEY',
    tip: 'Its bronze front shield blocks shots — Snap-Dash straight through to shatter it.',
  },
  mortar: {
    name: 'VESPER MORTAR',
    hp: 44,
    radius: 20,
    speed: 64,
    scoreWeight: 1.6,
    color: '#c45cff',
    attackName: 'BLAST RING SHELL',
    tip: 'Leave the expanding countdown ring before detonation or Snap-Dash through the rim.',
  },
  splitter: {
    name: 'TWIN PRISM',
    hp: 32,
    radius: 18,
    speed: 128,
    scoreWeight: 1.3,
    color: '#ff3dc8',
    attackName: 'FRACTURE SHARD',
    tip: 'Kill with Snap-Dash to prevent splitting and earn double score.',
  },
  shardling: {
    name: 'PRISM SHARDLING',
    hp: 14,
    radius: 12,
    speed: 175,
    scoreWeight: 0.7,
    color: '#ff6bd6',
    attackName: 'SWARM DART',
    tip: 'Sweep a Snap-Dash through clustered shardlings to chain instant resets.',
  },
  relay: {
    name: 'SOLSTICE RELAY',
    hp: 48,
    radius: 19,
    speed: 74,
    scoreWeight: 1.8,
    color: '#ff5238',
    attackName: 'SOLSTICE LANCE BEAM',
    tip: 'Watch the dashed beam telegraph; shatter the Relay mid-charge for COUNTER bonus.',
  },
  warden: {
    name: 'ASTROLABE WARDEN',
    hp: 640,
    radius: 48,
    speed: 64,
    scoreWeight: 5,
    color: '#ff3658',
    attackName: 'MERIDIAN BEAM SWEEP',
    tip: 'Graze the orbital spiral to keep Snap-Dash ready, then punish between beam sweeps.',
  },
  sovereign: {
    name: 'KILN SOVEREIGN',
    hp: 920,
    radius: 54,
    speed: 72,
    scoreWeight: 7,
    color: '#ff6a2b',
    attackName: 'SOLAR CROWN LANCE',
    tip: 'Cut through crown curtains with Snap-Dash to turn bullets into gold shards.',
  },
});

let nextEntityId = 1;

export function resetEntityIds() {
  nextEntityId = 1;
}

export function spawnEnemy(world, kind, x, y, loopScale = 1) {
  const spec = ENEMY_ROSTER[kind] || ENEMY_ROSTER.drifter;
  const enemy = {
    id: nextEntityId++,
    kind,
    name: spec.name,
    attackName: spec.attackName,
    tip: spec.tip,
    isBoss: kind === 'warden' || kind === 'sovereign',
    x,
    y,
    vx: 0,
    vy: 0,
    angle: Math.atan2(world.player.y - y, world.player.x - x),
    spinAngle: 0,
    radius: spec.radius,
    hp: Math.round(spec.hp * loopScale),
    maxHp: Math.round(spec.hp * loopScale),
    speed: spec.speed * (1 + (loopScale - 1) * 0.2),
    scoreWeight: spec.scoreWeight,
    color: spec.color,
    state: 'enter',
    stateTimer: 0.45,
    fireTimer: 0.9 + world.rng.range(0.1, 0.9),
    hitFlash: 0,
    shake: 0,
    telegraph: null,
    phase: 1,
    lungeVx: 0,
    lungeVy: 0,
    orbitDir: world.rng.chance(0.5) ? 1 : -1,
  };
  world.enemies.push(enemy);
  return enemy;
}

export function spawnBoss(world, kind, loopScale = 1) {
  const boss = spawnEnemy(world, kind, ARENA.cx, ARENA.top + 115, loopScale);
  boss.state = 'patrol';
  boss.stateTimer = 1.4;
  boss.fireTimer = 1.1;
  boss.phase = 1;
  boss.patternIndex = 0;
  return boss;
}

export function spawnEnemyBullet(world, opts) {
  world.enemyBullets.push({
    id: nextEntityId++,
    x: opts.x,
    y: opts.y,
    vx: opts.vx,
    vy: opts.vy,
    radius: opts.radius ?? 7,
    color: opts.color ?? PALETTE.hazardRed,
    shape: opts.shape ?? 'orb',
    killerName: opts.killerName ?? 'FOUNDRY HAZARD',
    attackName: opts.attackName ?? 'PLASMA ORB',
    tip: opts.tip ?? 'Graze near projectiles to build charge, or Snap-Dash to cancel them.',
    life: opts.life ?? 7.5,
    grazedTimer: 0,
  });
}

export function spawnHazardZone(world, opts) {
  world.hazards.push({
    id: nextEntityId++,
    kind: opts.kind, // 'ring' or 'beam'
    x: opts.x,
    y: opts.y,
    x2: opts.x2 ?? opts.x,
    y2: opts.y2 ?? opts.y,
    radius: opts.radius ?? 74,
    width: opts.width ?? 22,
    chargeTime: opts.chargeTime ?? 0.95,
    activeTime: opts.activeTime ?? 0.34,
    elapsed: 0,
    killerName: opts.killerName ?? 'VESPER MORTAR',
    attackName: opts.attackName ?? 'BLAST RING',
    tip: opts.tip ?? 'Dash across the perimeter just before detonation.',
    ownerId: opts.ownerId ?? null,
    warned: false,
  });
}

function clampToArena(entity, pad = 26) {
  entity.x = Math.max(ARENA.left + pad, Math.min(ARENA.right - pad, entity.x));
  entity.y = Math.max(ARENA.top + pad, Math.min(ARENA.bottom - pad, entity.y));
}

function stepStandardEnemy(world, enemy, dt, speedScale) {
  const player = world.player;
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy) || 1;
  const toPlayer = Math.atan2(dy, dx);

  if (enemy.state === 'enter') {
    enemy.stateTimer -= dt;
    const pull = 120 * dt;
    enemy.x += (ARENA.cx - enemy.x) * Math.min(1, dt * 1.4);
    enemy.y += (ARENA.cy - enemy.y) * Math.min(1, dt * 1.4);
    if (enemy.stateTimer <= 0) {
      enemy.state = 'active';
    }
    enemy.angle = toPlayer;
    return;
  }

  if (enemy.kind === 'drifter') {
    const desired = 210;
    const radial = dist > desired ? 1 : dist < desired - 60 ? -0.6 : 0;
    const tx = -dy / dist * enemy.orbitDir;
    const ty = dx / dist * enemy.orbitDir;
    enemy.vx = ((dx / dist) * radial * 0.8 + tx * 0.7) * enemy.speed;
    enemy.vy = ((dy / dist) * radial * 0.8 + ty * 0.7) * enemy.speed;
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.angle = toPlayer;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 1.65;
      const spd = 245 * speedScale;
      spawnEnemyBullet(world, {
        x: enemy.x + Math.cos(toPlayer) * 18,
        y: enemy.y + Math.sin(toPlayer) * 18,
        vx: Math.cos(toPlayer) * spd,
        vy: Math.sin(toPlayer) * spd,
        radius: 7,
        color: PALETTE.hazardOrange,
        killerName: enemy.name,
        attackName: enemy.attackName,
        tip: enemy.tip,
      });
    }
  } else if (enemy.kind === 'lancer') {
    if (enemy.state === 'telegraph') {
      enemy.stateTimer -= dt;
      enemy.telegraph.progress = Math.min(1, 1 - enemy.stateTimer / enemy.telegraph.duration);
      if (enemy.stateTimer <= 0) {
        enemy.state = 'lunge';
        enemy.stateTimer = 0.56;
        const spd = 610 * speedScale;
        enemy.lungeVx = Math.cos(enemy.angle) * spd;
        enemy.lungeVy = Math.sin(enemy.angle) * spd;
        enemy.telegraph = null;
        // Leave two flanking sparks on lunge start
        for (const offset of [-0.28, 0.28]) {
          const a = enemy.angle + offset;
          spawnEnemyBullet(world, {
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(a) * 235 * speedScale,
            vy: Math.sin(a) * 235 * speedScale,
            radius: 6.5,
            shape: 'diamond',
            color: PALETTE.hazardRed,
            killerName: enemy.name,
            attackName: 'LANCE WAKE',
            tip: enemy.tip,
          });
        }
      }
    } else if (enemy.state === 'lunge') {
      enemy.stateTimer -= dt;
      enemy.x += enemy.lungeVx * dt;
      enemy.y += enemy.lungeVy * dt;
      if (
        enemy.x <= ARENA.left + 24 ||
        enemy.x >= ARENA.right - 24 ||
        enemy.y <= ARENA.top + 24 ||
        enemy.y >= ARENA.bottom - 24 ||
        enemy.stateTimer <= 0
      ) {
        enemy.state = 'active';
        enemy.fireTimer = 1.55;
      }
    } else {
      enemy.angle = toPlayer;
      enemy.x += (dx / dist) * enemy.speed * 0.72 * dt;
      enemy.y += (dy / dist) * enemy.speed * 0.72 * dt;
      enemy.fireTimer -= dt * speedScale;
      if (enemy.fireTimer <= 0) {
        enemy.state = 'telegraph';
        const dur = 0.85;
        enemy.stateTimer = dur;
        enemy.angle = toPlayer;
        enemy.telegraph = {
          kind: 'line',
          x1: enemy.x,
          y1: enemy.y,
          x2: enemy.x + Math.cos(toPlayer) * 340,
          y2: enemy.y + Math.sin(toPlayer) * 340,
          duration: dur,
          progress: 0,
        };
        world.audio.playTelegraphWarn();
      }
    }
  } else if (enemy.kind === 'spinner') {
    enemy.spinAngle += dt * 2.2 * enemy.orbitDir;
    const tx = -dy / dist * enemy.orbitDir;
    const ty = dx / dist * enemy.orbitDir;
    enemy.x += (tx * 0.85 + (dist > 250 ? dx / dist * 0.5 : 0)) * enemy.speed * dt;
    enemy.y += (ty * 0.85 + (dist > 250 ? dy / dist * 0.5 : 0)) * enemy.speed * dt;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 0.62;
      const arms = 4;
      for (let i = 0; i < arms; i += 1) {
        const a = enemy.spinAngle + (Math.PI * 2 * i) / arms;
        spawnEnemyBullet(world, {
          x: enemy.x + Math.cos(a) * 18,
          y: enemy.y + Math.sin(a) * 18,
          vx: Math.cos(a) * 195 * speedScale,
          vy: Math.sin(a) * 195 * speedScale,
          radius: 6.5,
          color: PALETTE.hazardAmber,
          killerName: enemy.name,
          attackName: enemy.attackName,
          tip: enemy.tip,
        });
      }
    }
  } else if (enemy.kind === 'bastion') {
    // Smoothly turns front shield toward player
    let diff = toPlayer - enemy.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    enemy.angle += Math.max(-1.7 * dt, Math.min(1.7 * dt, diff));
    enemy.x += Math.cos(enemy.angle) * enemy.speed * dt;
    enemy.y += Math.sin(enemy.angle) * enemy.speed * dt;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 1.9;
      for (const offset of [-0.26, 0, 0.26]) {
        const a = enemy.angle + offset;
        spawnEnemyBullet(world, {
          x: enemy.x + Math.cos(a) * 24,
          y: enemy.y + Math.sin(a) * 24,
          vx: Math.cos(a) * 235 * speedScale,
          vy: Math.sin(a) * 235 * speedScale,
          radius: 7.5,
          shape: 'diamond',
          color: PALETTE.hazardRed,
          killerName: enemy.name,
          attackName: enemy.attackName,
          tip: enemy.tip,
        });
      }
    }
  } else if (enemy.kind === 'mortar') {
    enemy.spinAngle += dt * 1.4;
    const desired = 290;
    const radial = dist > desired ? 0.8 : dist < desired - 70 ? -0.7 : 0;
    enemy.x += ((dx / dist) * radial + (-dy / dist) * 0.55 * enemy.orbitDir) * enemy.speed * dt;
    enemy.y += ((dy / dist) * radial + (dx / dist) * 0.55 * enemy.orbitDir) * enemy.speed * dt;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 2.35;
      const leadX = Math.max(ARENA.left + 80, Math.min(ARENA.right - 80, player.x + player.vx * 0.35));
      const leadY = Math.max(ARENA.top + 80, Math.min(ARENA.bottom - 80, player.y + player.vy * 0.35));
      spawnHazardZone(world, {
        kind: 'ring',
        x: leadX,
        y: leadY,
        radius: 76,
        chargeTime: 1.05,
        activeTime: 0.28,
        killerName: enemy.name,
        attackName: enemy.attackName,
        tip: enemy.tip,
        ownerId: enemy.id,
      });
      world.audio.playTelegraphWarn();
    }
  } else if (enemy.kind === 'splitter' || enemy.kind === 'shardling') {
    enemy.angle = toPlayer;
    enemy.spinAngle += dt * 3.4;
    const weave = Math.sin(world.time * 4.5 + enemy.id) * 0.55;
    const moveA = toPlayer + weave;
    enemy.x += Math.cos(moveA) * enemy.speed * dt;
    enemy.y += Math.sin(moveA) * enemy.speed * dt;
    if (enemy.kind === 'splitter') {
      enemy.fireTimer -= dt * speedScale;
      if (enemy.fireTimer <= 0) {
        enemy.fireTimer = 1.95;
        for (const offset of [-0.18, 0.18]) {
          const a = toPlayer + offset;
          spawnEnemyBullet(world, {
            x: enemy.x,
            y: enemy.y,
            vx: Math.cos(a) * 260 * speedScale,
            vy: Math.sin(a) * 260 * speedScale,
            radius: 6,
            shape: 'diamond',
            color: PALETTE.hazardMagenta,
            killerName: enemy.name,
            attackName: enemy.attackName,
            tip: enemy.tip,
          });
        }
      }
    }
  } else if (enemy.kind === 'relay') {
    enemy.spinAngle += dt * 1.9;
    const targetX = ARENA.cx + Math.cos(world.time * 0.65 + enemy.id * 1.7) * 340;
    const targetY = ARENA.cy + Math.sin(world.time * 0.85 + enemy.id * 1.3) * 195;
    enemy.x += (targetX - enemy.x) * Math.min(1, dt * 1.6);
    enemy.y += (targetY - enemy.y) * Math.min(1, dt * 1.6);
    enemy.angle = toPlayer;
    enemy.fireTimer -= dt * speedScale;
    if (enemy.fireTimer <= 0) {
      enemy.fireTimer = 2.65;
      const beamLen = 960;
      spawnHazardZone(world, {
        kind: 'beam',
        x: enemy.x,
        y: enemy.y,
        x2: enemy.x + Math.cos(toPlayer) * beamLen,
        y2: enemy.y + Math.sin(toPlayer) * beamLen,
        width: 24,
        chargeTime: 1.0,
        activeTime: 0.34,
        killerName: enemy.name,
        attackName: enemy.attackName,
        tip: enemy.tip,
        ownerId: enemy.id,
      });
      enemy.state = 'telegraph';
      enemy.stateTimer = 1.0;
      world.audio.playTelegraphWarn();
    } else if (enemy.state === 'telegraph') {
      enemy.stateTimer -= dt;
      if (enemy.stateTimer <= 0) enemy.state = 'active';
    }
  }

  clampToArena(enemy, enemy.radius + 10);
}

function stepBossEnemy(world, boss, dt, speedScale) {
  const player = world.player;
  const hpRatio = boss.hp / boss.maxHp;
  const desiredPhase = hpRatio < 0.38 ? 3 : hpRatio < 0.72 ? 2 : 1;
  if (desiredPhase > boss.phase) {
    boss.phase = desiredPhase;
    world.audio.playBossAlarm();
    world.fx.rings.push({
      x: boss.x,
      y: boss.y,
      startRadius: 30,
      endRadius: 210,
      color: PALETTE.hazardAmber,
      width: 6,
      life: 0.5,
      maxLife: 0.5,
    });
    // Phase burst clears nothing unfair, announces escalation clearly
    world.waveBanner = {
      title: `${boss.name} · PHASE ${boss.phase}`,
      subtitle: boss.phase === 3 ? 'FINAL OVERLOAD — READ THE LANCES!' : 'PATTERN ESCALATING',
      timer: 2.1,
    };
  }

  boss.spinAngle += dt * (0.9 + boss.phase * 0.45);
  const orbitT = world.time * (0.55 + boss.phase * 0.14);
  const targetX = ARENA.cx + Math.cos(orbitT) * 260;
  const targetY = ARENA.top + 150 + Math.sin(orbitT * 2) * 65;
  boss.x += (targetX - boss.x) * Math.min(1, dt * 1.8);
  boss.y += (targetY - boss.y) * Math.min(1, dt * 1.8);
  boss.angle = Math.atan2(player.y - boss.y, player.x - boss.x);

  boss.fireTimer -= dt * speedScale;
  if (boss.fireTimer <= 0) {
    boss.patternIndex = (boss.patternIndex + 1) % 3;
    const isSovereign = boss.kind === 'sovereign';

    if (boss.patternIndex === 0) {
      // Spiral curtain — prime graze & snap-cancel pattern
      const spokes = (isSovereign ? 10 : 8) + boss.phase * 2;
      for (let i = 0; i < spokes; i += 1) {
        const a = boss.spinAngle + (Math.PI * 2 * i) / spokes;
        spawnEnemyBullet(world, {
          x: boss.x + Math.cos(a) * 44,
          y: boss.y + Math.sin(a) * 44,
          vx: Math.cos(a) * (185 + boss.phase * 22) * speedScale,
          vy: Math.sin(a) * (185 + boss.phase * 22) * speedScale,
          radius: 7.5,
          color: i % 2 === 0 ? PALETTE.hazardRed : PALETTE.hazardAmber,
          killerName: boss.name,
          attackName: 'ORBITAL CURTAIN',
          tip: boss.tip,
        });
      }
      boss.fireTimer = Math.max(0.75, 1.35 - boss.phase * 0.16);
    } else if (boss.patternIndex === 1) {
      // Telegraphed meridian beam cross/fan
      const beams = boss.phase >= 2 ? 3 : 2;
      const spread = 0.42;
      const baseAngle = boss.angle;
      for (let i = 0; i < beams; i += 1) {
        const offset = (i - (beams - 1) / 2) * spread;
        const a = baseAngle + offset;
        spawnHazardZone(world, {
          kind: 'beam',
          x: boss.x,
          y: boss.y,
          x2: boss.x + Math.cos(a) * 1100,
          y2: boss.y + Math.sin(a) * 1100,
          width: 28,
          chargeTime: Math.max(0.78, 1.05 - boss.phase * 0.08),
          activeTime: 0.38,
          killerName: boss.name,
          attackName: boss.attackName,
          tip: boss.tip,
          ownerId: boss.id,
        });
      }
      world.audio.playTelegraphWarn();
      boss.fireTimer = Math.max(1.15, 1.75 - boss.phase * 0.16);
    } else {
      // Targeted blast rings + aimed lance fan
      const fanCount = isSovereign ? 5 : 3;
      for (let i = 0; i < fanCount; i += 1) {
        const a = boss.angle + (i - (fanCount - 1) / 2) * 0.22;
        spawnEnemyBullet(world, {
          x: boss.x + Math.cos(a) * 46,
          y: boss.y + Math.sin(a) * 46,
          vx: Math.cos(a) * 285 * speedScale,
          vy: Math.sin(a) * 285 * speedScale,
          radius: 8,
          shape: 'diamond',
          color: PALETTE.hazardMagenta,
          killerName: boss.name,
          attackName: 'CROWN BARRAGE',
          tip: boss.tip,
        });
      }
      spawnHazardZone(world, {
        kind: 'ring',
        x: player.x,
        y: player.y,
        radius: 84,
        chargeTime: 1.0,
        activeTime: 0.3,
        killerName: boss.name,
        attackName: 'KILN MORTAR RING',
        tip: boss.tip,
        ownerId: boss.id,
      });
      boss.fireTimer = Math.max(0.95, 1.5 - boss.phase * 0.15);
    }
  }
}

export function stepEnemies(world, dt) {
  const speedScale = 1 + Math.min(0.45, (world.wave - 1) * 0.035);
  for (let i = 0; i < world.enemies.length; i += 1) {
    const enemy = world.enemies[i];
    if (enemy.hitFlash > 0) enemy.hitFlash = Math.max(0, enemy.hitFlash - dt * 6);
    if (enemy.shake > 0) enemy.shake = Math.max(0, enemy.shake - dt * 28);
    if (enemy.isBoss) {
      stepBossEnemy(world, enemy, dt, speedScale);
    } else {
      stepStandardEnemy(world, enemy, dt, speedScale);
    }
  }

  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    b.life -= dt;
    if (b.grazedTimer > 0) b.grazedTimer = Math.max(0, b.grazedTimer - dt);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (
      b.life <= 0 ||
      b.x < ARENA.left - 30 ||
      b.x > ARENA.right + 30 ||
      b.y < ARENA.top - 30 ||
      b.y > ARENA.bottom + 30
    ) {
      world.enemyBullets.splice(i, 1);
    }
  }

  for (let i = world.hazards.length - 1; i >= 0; i -= 1) {
    const hz = world.hazards[i];
    hz.elapsed += dt;
    if (hz.elapsed >= hz.chargeTime + hz.activeTime) {
      world.hazards.splice(i, 1);
    }
  }
}
