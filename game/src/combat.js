// Core 10-second loop: movement, pulse cannon, Graze field, Snap-Dash shatter, and fair collisions.
import { ARENA, PALETTE, PLAYER_SPEC, RISK_RULES } from './config.js';
import {
  spawnDashRibbon,
  spawnGrazeArc,
  spawnHitMark,
  spawnScorePopup,
  spawnShatterBurst,
  spawnShockRing,
  triggerFlash,
  triggerHitstop,
  triggerShake,
} from './effects.js';
import {
  awardBulletCancel,
  awardGrazeScore,
  awardKillScore,
  awardShardPickup,
  penalizePlayerHit,
} from './scoring.js';
import { recordLethalHit } from './deathAudit.js';
import { spawnEnemy } from './enemies.js';

function distToSegmentSq(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const lenSq = vx * vx + vy * vy || 1;
  const t = Math.max(0, Math.min(1, ((px - x1) * vx + (py - y1) * vy) / lenSq));
  const cx = x1 + vx * t;
  const cy = y1 + vy * t;
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy;
}

export function spawnScoreShard(world, x, y, vx, vy) {
  world.shards.push({
    x,
    y,
    vx,
    vy,
    life: 6.5,
  });
}

function handleEnemyDeath(world, enemy, killKind) {
  const score = awardKillScore(world.scoring, enemy.isBoss ? 'boss' : killKind, enemy.scoreWeight);
  const big = enemy.isBoss || killKind === 'counter' || killKind === 'snap';
  spawnShatterBurst(world.fx, enemy.x, enemy.y, enemy.color, world.rng, enemy.isBoss ? 28 : big ? 18 : 12, big);
  world.audio.playShatter(score.chain, killKind === 'counter' || enemy.isBoss);

  if (killKind === 'counter' || enemy.isBoss) {
    triggerHitstop(world.fx, enemy.isBoss ? 0.11 : 0.065);
    triggerShake(world.fx, enemy.isBoss ? 14 : 9.5);
    triggerFlash(world.fx, PALETTE.dashOverdrive, enemy.isBoss ? 0.25 : 0.16);
  } else if (killKind === 'snap') {
    triggerHitstop(world.fx, 0.045);
    triggerShake(world.fx, 7);
  } else {
    triggerShake(world.fx, 3.2);
  }

  if (score.triggeredOverdrive) {
    world.audio.playOverdrive();
    triggerFlash(world.fx, PALETTE.dashOverdrive, 0.22);
    spawnScorePopup(world.fx, world.player.x, world.player.y - 36, 'SOLAR OVERDRIVE x2!', PALETTE.dashOverdrive, 22);
  }
  if (score.extraLife) {
    world.grantExtraLife();
  }

  const label = score.tag ? `${score.tag} +${score.gained.toLocaleString()}` : `+${score.gained.toLocaleString()}`;
  const popupColor =
    killKind === 'counter' ? PALETTE.dashOverdrive
      : killKind === 'snap' ? PALETTE.dashArc
        : killKind === 'close' ? PALETTE.shieldGreen
          : PALETTE.shardGold;
  spawnScorePopup(world.fx, enemy.x, enemy.y - 16, label, popupColor, score.tag ? 18 : 15);

  // Drop collectible score shards
  const shardCount = enemy.isBoss ? 14 : killKind === 'snap' || killKind === 'counter' ? 4 : 2;
  for (let i = 0; i < shardCount; i += 1) {
    const a = (Math.PI * 2 * i) / shardCount + world.rng.range(-0.3, 0.3);
    const spd = world.rng.range(70, 180);
    spawnScoreShard(world, enemy.x, enemy.y, Math.cos(a) * spd, Math.sin(a) * spd);
  }

  // Splitters fracture unless cleanly Snap-Shattered!
  if (enemy.kind === 'splitter' && killKind !== 'snap' && killKind !== 'counter') {
    for (const side of [-1, 1]) {
      spawnEnemy(world, 'shardling', enemy.x + side * 18, enemy.y - side * 12, 1);
    }
  }

  // Remove active hazards owned by a shattered relay/boss
  if (enemy.kind === 'relay' || enemy.isBoss) {
    for (let i = world.hazards.length - 1; i >= 0; i -= 1) {
      if (world.hazards[i].ownerId === enemy.id && world.hazards[i].elapsed < world.hazards[i].chargeTime) {
        world.hazards.splice(i, 1);
      }
    }
  }
}

export function executeSnapDash(world, dirX, dirY) {
  const player = world.player;
  const startX = player.x;
  const startY = player.y;
  const mag = Math.hypot(dirX, dirY);
  const nx = mag > 0.05 ? dirX / mag : Math.cos(player.aimAngle);
  const ny = mag > 0.05 ? dirY / mag : Math.sin(player.aimAngle);

  const dist = PLAYER_SPEC.dashDistance * (world.scoring.overdriveTimer > 0 ? 1.15 : 1);
  const endX = Math.max(ARENA.left + 22, Math.min(ARENA.right - 22, startX + nx * dist));
  const endY = Math.max(ARENA.top + 22, Math.min(ARENA.bottom - 22, startY + ny * dist));

  player.dashStartX = startX;
  player.dashStartY = startY;
  player.x = endX;
  player.y = endY;
  player.aimAngle = Math.atan2(ny, nx);
  player.dashActiveTimer = PLAYER_SPEC.dashDuration;
  player.dashCooldown = PLAYER_SPEC.dashCooldown;
  player.invulnTimer = Math.max(player.invulnTimer, PLAYER_SPEC.dashDuration + 0.14);
  player.squash = 1.48;

  const isOverdrive = world.scoring.overdriveTimer > 0;
  spawnDashRibbon(world.fx, startX, startY, endX, endY, isOverdrive);
  spawnShockRing(world.fx, endX, endY, 10, 56, isOverdrive ? PALETTE.dashOverdrive : PALETTE.dashArc, 3.5, 0.24);
  world.audio.playSnapDash(isOverdrive);

  // 1. Slice enemy bullets along the Snap-Dash path into gold score shards!
  let cancelled = 0;
  const cancelR = PLAYER_SPEC.dashCancelRadius;
  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    if (distToSegmentSq(b.x, b.y, startX, startY, endX, endY) <= (cancelR + b.radius) ** 2) {
      spawnScoreShard(world, b.x, b.y, (b.x - endX) * 0.8, (b.y - endY) * 0.8);
      spawnHitMark(world.fx, b.x, b.y, player.aimAngle, PALETTE.shardGold, 0.72);
      world.enemyBullets.splice(i, 1);
      const res = awardBulletCancel(world.scoring);
      if (res.extraLife) world.grantExtraLife();
      cancelled += 1;
    }
  }
  if (cancelled > 0) {
    world.audio.playBulletCancel();
    spawnScorePopup(world.fx, (startX + endX) * 0.5, (startY + endY) * 0.5 - 12, `CANCEL x${cancelled}!`, PALETTE.shardGold, 16);
  }

  // 2. Strike & shatter enemies along the Snap-Dash line
  let refunded = false;
  const hitR = PLAYER_SPEC.dashHitRadius;
  const dashDmg = PLAYER_SPEC.dashDamage * (isOverdrive ? 1.4 : 1);
  for (let i = world.enemies.length - 1; i >= 0; i -= 1) {
    const e = world.enemies[i];
    if (distToSegmentSq(e.x, e.y, startX, startY, endX, endY) <= (hitR + e.radius) ** 2) {
      const wasTelegraphing = e.state === 'telegraph';
      e.hp -= dashDmg * (wasTelegraphing ? 1.5 : 1);
      e.hitFlash = 1;
      e.shake = 10;
      spawnHitMark(world.fx, e.x, e.y, player.aimAngle, isOverdrive ? PALETTE.dashOverdrive : PALETTE.dashArc, 1.35);

      if (e.hp <= 0) {
        world.enemies.splice(i, 1);
        handleEnemyDeath(world, e, wasTelegraphing ? 'counter' : 'snap');
        refunded = true;
      } else {
        triggerHitstop(world.fx, 0.032);
        triggerShake(world.fx, 6);
        world.audio.playEnemyChip();
        if (e.isBoss) {
          // Grazing/slashing a boss partially refunds Snap-Dash for aggressive flow
          player.dashCooldown = Math.min(player.dashCooldown, PLAYER_SPEC.dashCooldown * 0.45);
        }
      }
    }
  }

  if (refunded) {
    player.dashCooldown = 0;
    spawnScorePopup(world.fx, endX, endY - 30, 'SNAP RESET!', PALETTE.dashArc, 15);
  }
}

export function stepPlayerMovement(world, input, dt) {
  const player = world.player;
  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.dashActiveTimer > 0) player.dashActiveTimer = Math.max(0, player.dashActiveTimer - dt);
  if (player.dashCooldown > 0) player.dashCooldown = Math.max(0, player.dashCooldown - dt);
  if (player.fireTimer > 0) player.fireTimer = Math.max(0, player.fireTimer - dt);
  player.squash += (1 - player.squash) * Math.min(1, dt * 16);

  // Move immediately in the same frame
  const spd = PLAYER_SPEC.moveSpeed * (world.scoring.overdriveTimer > 0 ? 1.12 : 1);
  player.vx = input.moveX * spd;
  player.vy = input.moveY * spd;
  player.x = Math.max(ARENA.left + 20, Math.min(ARENA.right - 20, player.x + player.vx * dt));
  player.y = Math.max(ARENA.top + 20, Math.min(ARENA.bottom - 20, player.y + player.vy * dt));

  // Aim toward mouse if active, else nearest enemy or movement vector
  if (input.pointerActive) {
    player.aimAngle = Math.atan2(input.aimY - player.y, input.aimX - player.x);
  } else if (world.enemies.length > 0) {
    let best = world.enemies[0];
    let bestD = Infinity;
    for (let i = 0; i < world.enemies.length; i += 1) {
      const e = world.enemies[i];
      const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    player.aimAngle = Math.atan2(best.y - player.y, best.x - player.x);
  } else if (Math.hypot(input.moveX, input.moveY) > 0.1) {
    player.aimAngle = Math.atan2(input.moveY, input.moveX);
  }

  // Snap-Dash with buffered input
  if (input.dashBuffered && player.dashCooldown <= 0) {
    const dirX = Math.hypot(input.moveX, input.moveY) > 0.15 ? input.moveX : Math.cos(player.aimAngle);
    const dirY = Math.hypot(input.moveX, input.moveY) > 0.15 ? input.moveY : Math.sin(player.aimAngle);
    executeSnapDash(world, dirX, dirY);
    if (input.consumeDash) input.consumeDash();
  }

  // Rapid pulse cannon
  if (input.firing && player.fireTimer <= 0) {
    const isOverdrive = world.scoring.overdriveTimer > 0;
    player.fireTimer = isOverdrive ? PLAYER_SPEC.fireInterval * 0.78 : PLAYER_SPEC.fireInterval;
    const angles = isOverdrive ? [-0.07, 0, 0.07] : [-0.035, 0.035];
    for (let i = 0; i < angles.length; i += 1) {
      const a = player.aimAngle + angles[i];
      world.playerBullets.push({
        x: player.x + Math.cos(a) * 18,
        y: player.y + Math.sin(a) * 18,
        vx: Math.cos(a) * PLAYER_SPEC.bulletSpeed,
        vy: Math.sin(a) * PLAYER_SPEC.bulletSpeed,
        damage: PLAYER_SPEC.bulletDamage,
        life: 1.2,
        overdrive: isOverdrive,
      });
    }
    world.audio.playShot();
  }

  // Step player bullets
  for (let i = world.playerBullets.length - 1; i >= 0; i -= 1) {
    const b = world.playerBullets[i];
    b.life -= dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (
      b.life <= 0 ||
      b.x < ARENA.left ||
      b.x > ARENA.right ||
      b.y < ARENA.top ||
      b.y > ARENA.bottom
    ) {
      world.playerBullets.splice(i, 1);
    }
  }
}

export function evaluateGrazeField(world) {
  const player = world.player;
  let grazedNow = false;
  const grazeR = PLAYER_SPEC.grazeRadius;

  for (let i = 0; i < world.enemyBullets.length; i += 1) {
    const b = world.enemyBullets[i];
    if (b.grazedTimer > 0) continue;
    const d = Math.hypot(b.x - player.x, b.y - player.y);
    if (d <= grazeR + b.radius && d > PLAYER_SPEC.coreHitRadius + b.radius) {
      b.grazedTimer = RISK_RULES.grazeCooldownPerBullet;
      player.dashCooldown = Math.max(0, player.dashCooldown - RISK_RULES.dashChargeRefundPerGraze);
      spawnGrazeArc(world.fx, b.x, b.y, player.x, player.y);
      const res = awardGrazeScore(world.scoring);
      world.audio.playGrazeTick(world.scoring.chain);
      if (res.triggeredOverdrive) {
        world.audio.playOverdrive();
        triggerFlash(world.fx, PALETTE.dashOverdrive, 0.22);
        spawnScorePopup(world.fx, player.x, player.y - 36, 'SOLAR OVERDRIVE x2!', PALETTE.dashOverdrive, 22);
      }
      if (res.extraLife) world.grantExtraLife();
      if (world.scoring.grazeCount % 3 === 1) {
        spawnScorePopup(world.fx, (b.x + player.x) * 0.5, (b.y + player.y) * 0.5 - 10, `GRAZE +${res.gained}`, PALETTE.grazeGold, 13);
      }
      grazedNow = true;
    }
  }
  player.grazeGlow = grazedNow ? 1 : Math.max(0, player.grazeGlow - 0.07);
}

function applyPlayerHit(world, hazardInfo) {
  const player = world.player;
  if (player.invulnTimer > 0) return;

  player.lives -= 1;
  const fatal = player.lives <= 0;
  recordLethalHit(world.deathAudit, {
    killerName: hazardInfo.killerName,
    attackName: hazardInfo.attackName,
    tip: hazardInfo.tip,
    x: hazardInfo.x,
    y: hazardInfo.y,
    playerX: player.x,
    playerY: player.y,
    wave: world.wave,
    fatal,
    time: world.time,
  });

  penalizePlayerHit(world.scoring);
  triggerHitstop(world.fx, fatal ? 0.16 : 0.1);
  triggerShake(world.fx, fatal ? 16 : 12);
  triggerFlash(world.fx, PALETTE.hazardRed, fatal ? 0.36 : 0.28);
  spawnShockRing(world.fx, player.x, player.y, 12, 195, PALETTE.shieldGreen, 5, 0.42);
  spawnShatterBurst(world.fx, player.x, player.y, PALETTE.hazardRed, world.rng, 18, true);

  if (fatal) {
    world.audio.playGameOver();
    world.onGameOver();
  } else {
    world.audio.playPlayerHit();
    player.invulnTimer = PLAYER_SPEC.invulnAfterHit;
    player.dashCooldown = 0;
    // Clear nearby enemy bullets on non-fatal hit so the player never chain-dies unfairly
    for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
      const b = world.enemyBullets[i];
      if (Math.hypot(b.x - player.x, b.y - player.y) < 220) {
        world.enemyBullets.splice(i, 1);
      }
    }
  }
}

export function resolveCombatCollisions(world, dt) {
  const player = world.player;

  // 1. Player bullets vs enemies
  for (let i = world.playerBullets.length - 1; i >= 0; i -= 1) {
    const b = world.playerBullets[i];
    let hit = false;
    for (let j = world.enemies.length - 1; j >= 0; j -= 1) {
      const e = world.enemies[j];
      const dx = b.x - e.x;
      const dy = b.y - e.y;
      if (dx * dx + dy * dy <= (e.radius + 7) ** 2) {
        // Bastion deflects frontal pulse shots (forces flanking or Snap-Dash!)
        if (e.kind === 'bastion') {
          const hitAngle = Math.atan2(dy, dx);
          let diff = hitAngle - e.angle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          if (Math.abs(diff) < 1.05) {
            spawnHitMark(world.fx, b.x, b.y, hitAngle, PALETTE.brassBright, 0.75);
            world.audio.playEnemyChip();
            hit = true;
            break;
          }
        }
        e.hp -= b.damage;
        e.hitFlash = 0.75;
        e.shake = 3.5;
        spawnHitMark(world.fx, b.x, b.y, Math.atan2(b.vy, b.vx), PALETTE.playerShot, 0.65);
        hit = true;
        if (e.hp <= 0) {
          world.enemies.splice(j, 1);
          const d = Math.hypot(e.x - player.x, e.y - player.y);
          const killKind = d <= PLAYER_SPEC.closeKillRadius ? 'close' : 'normal';
          handleEnemyDeath(world, e, killKind);
        }
        break;
      }
    }
    if (hit) world.playerBullets.splice(i, 1);
  }

  // 2. Score shard magnetism & collection
  for (let i = world.shards.length - 1; i >= 0; i -= 1) {
    const s = world.shards[i];
    s.life -= dt;
    if (s.life <= 0) {
      world.shards.splice(i, 1);
      continue;
    }
    const dx = player.x - s.x;
    const dy = player.y - s.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d < PLAYER_SPEC.magnetRadius * (world.scoring.overdriveTimer > 0 ? 1.45 : 1)) {
      const pull = 560;
      s.vx += (dx / d) * pull * dt * 6;
      s.vy += (dy / d) * pull * dt * 6;
    }
    s.vx *= 0.92;
    s.vy *= 0.92;
    s.x = Math.max(ARENA.left + 12, Math.min(ARENA.right - 12, s.x + s.vx * dt));
    s.y = Math.max(ARENA.top + 12, Math.min(ARENA.bottom - 12, s.y + s.vy * dt));

    if (d <= PLAYER_SPEC.hullRadius + 10) {
      const res = awardShardPickup(world.scoring);
      if (res.extraLife) world.grantExtraLife();
      world.shards.splice(i, 1);
    }
  }

  // 3. Graze check
  evaluateGrazeField(world);

  // 4. Lethal collisions against player's crystal-clear 5.5px core hurtbox
  if (player.invulnTimer > 0) return;

  for (let i = world.enemyBullets.length - 1; i >= 0; i -= 1) {
    const b = world.enemyBullets[i];
    const d = Math.hypot(b.x - player.x, b.y - player.y);
    if (d <= PLAYER_SPEC.coreHitRadius + b.radius * 0.78) {
      applyPlayerHit(world, {
        killerName: b.killerName,
        attackName: b.attackName,
        tip: b.tip,
        x: b.x,
        y: b.y,
      });
      return;
    }
  }

  for (let i = 0; i < world.enemies.length; i += 1) {
    const e = world.enemies[i];
    const d = Math.hypot(e.x - player.x, e.y - player.y);
    if (d <= PLAYER_SPEC.coreHitRadius + e.radius * 0.82) {
      applyPlayerHit(world, {
        killerName: e.name,
        attackName: e.state === 'lunge' ? e.attackName : 'HULL COLLISION',
        tip: e.tip,
        x: e.x,
        y: e.y,
      });
      return;
    }
  }

  for (let i = 0; i < world.hazards.length; i += 1) {
    const hz = world.hazards[i];
    if (hz.elapsed < hz.chargeTime) continue;
    if (hz.kind === 'ring') {
      const d = Math.hypot(hz.x - player.x, hz.y - player.y);
      if (d <= hz.radius - 4) {
        applyPlayerHit(world, {
          killerName: hz.killerName,
          attackName: hz.attackName,
          tip: hz.tip,
          x: hz.x,
          y: hz.y,
        });
        return;
      }
    } else if (hz.kind === 'beam') {
      const distSq = distToSegmentSq(player.x, player.y, hz.x, hz.y, hz.x2, hz.y2);
      const halfW = hz.width * 0.45 + PLAYER_SPEC.coreHitRadius;
      if (distSq <= halfW * halfW) {
        applyPlayerHit(world, {
          killerName: hz.killerName,
          attackName: hz.attackName,
          tip: hz.tip,
          x: player.x,
          y: player.y,
        });
        return;
      }
    }
  }
}
