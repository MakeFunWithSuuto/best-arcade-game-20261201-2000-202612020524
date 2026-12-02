// Procedural vector sprite renderer: player craft, 8 enemies, 2 bosses, bullets, and telegraphs.
import { PALETTE, PLAYER_SPEC } from './config.js';

function drawPolygon(ctx, cx, cy, radius, sides, rotation = 0) {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = rotation + (Math.PI * 2 * i) / sides;
    const x = cx + Math.cos(a) * radius;
    const y = cy + Math.sin(a) * radius;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

export function drawPlayerCraft(ctx, player, scoring, time, nearestThreat = null) {
  const isOverdrive = scoring.overdriveTimer > 0;
  const invulnBlink = player.invulnTimer > 0 && player.dashActiveTimer <= 0 && Math.floor(time * 20) % 2 === 0;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Soft dark contact shadow for depth
  ctx.beginPath();
  ctx.arc(0, 6, 22, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4, 7, 14, 0.45)';
  ctx.fill();

  // 1. Graze Field Ring (always subtly visible so the 10-second rule is visually intuitive)
  const grazeAlpha = 0.28 + player.grazeGlow * 0.65 + (isOverdrive ? 0.22 : 0);
  ctx.save();
  ctx.rotate(time * 0.7);
  ctx.beginPath();
  ctx.arc(0, 0, PLAYER_SPEC.grazeRadius, 0, Math.PI * 2);
  ctx.setLineDash([8, 7]);
  ctx.lineWidth = player.grazeGlow > 0.2 || isOverdrive ? 2.8 : 1.7;
  ctx.strokeStyle = isOverdrive
    ? `rgba(255, 216, 89, ${Math.min(1, grazeAlpha)})`
    : `rgba(255, 211, 92, ${Math.min(0.95, grazeAlpha)})`;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // Nearest-threat directional warning chevron on Graze Ring rim
  if (nearestThreat) {
    const ta = Math.atan2(nearestThreat.y - player.y, nearestThreat.x - player.x);
    ctx.save();
    ctx.rotate(ta);
    ctx.beginPath();
    ctx.moveTo(PLAYER_SPEC.grazeRadius + 9, 0);
    ctx.lineTo(PLAYER_SPEC.grazeRadius + 1, -5.5);
    ctx.lineTo(PLAYER_SPEC.grazeRadius + 1, 5.5);
    ctx.closePath();
    ctx.fillStyle = PALETTE.hazardRed;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PALETTE.ivory;
    ctx.stroke();
    ctx.restore();
  }

  // 2. Compact Snap-Dash charge arc right around the ship
  const dashRatio = 1 - Math.min(1, player.dashCooldown / PLAYER_SPEC.dashCooldown);
  ctx.beginPath();
  ctx.arc(0, 0, 29, Math.PI * 0.2, Math.PI * 0.2 + Math.PI * 1.6 * dashRatio);
  ctx.lineWidth = dashRatio >= 0.99 ? 3.5 : 2.3;
  ctx.strokeStyle = dashRatio >= 0.99
    ? (isOverdrive ? PALETTE.dashOverdrive : PALETTE.dashArc)
    : 'rgba(126, 252, 242, 0.45)';
  ctx.stroke();

  if (invulnBlink) {
    ctx.globalAlpha = 0.45;
  }

  // 3. Sculpted Brass & Cobalt Striker Silhouette (keeps iconic cyan even in Overdrive, gains molten gold halo!)
  ctx.rotate(player.aimAngle);
  const stretch = player.squash || 1;
  ctx.scale(stretch, 1 / Math.sqrt(stretch));

  if (isOverdrive) {
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 216, 89, 0.2)';
    ctx.fill();
  }

  // Engine thruster glow
  const flame = 12 + Math.sin(time * 42) * 4;
  ctx.beginPath();
  ctx.moveTo(-12, -6);
  ctx.lineTo(-12 - flame, 0);
  ctx.lineTo(-12, 6);
  ctx.closePath();
  ctx.fillStyle = isOverdrive ? PALETTE.dashOverdrive : PALETTE.playerShot;
  ctx.fill();

  // Outer wings with thick dark ink outline
  ctx.beginPath();
  ctx.moveTo(24, 0);
  ctx.lineTo(-4, -19);
  ctx.lineTo(-15, -11);
  ctx.lineTo(-8, 0);
  ctx.lineTo(-15, 11);
  ctx.lineTo(-4, 19);
  ctx.closePath();
  ctx.fillStyle = PALETTE.playerHull;
  ctx.fill();
  ctx.lineWidth = 3.2;
  ctx.strokeStyle = isOverdrive ? PALETTE.dashOverdrive : PALETTE.ink;
  ctx.stroke();

  // Inner enamel bevel plates
  ctx.beginPath();
  ctx.moveTo(16, 0);
  ctx.lineTo(-2, -11);
  ctx.lineTo(-7, 0);
  ctx.lineTo(-2, 11);
  ctx.closePath();
  ctx.fillStyle = PALETTE.playerTrim;
  ctx.fill();

  // Brass nose chevron accent
  ctx.beginPath();
  ctx.moveTo(23, 0);
  ctx.lineTo(8, -5.5);
  ctx.lineTo(11, 0);
  ctx.lineTo(8, 5.5);
  ctx.closePath();
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fill();

  // 4. Crystal-clear 5.5px Core Hurtbox Diamond (always bright & unmistakable)
  ctx.beginPath();
  ctx.moveTo(6.5, 0);
  ctx.lineTo(0, -6.5);
  ctx.lineTo(-6.5, 0);
  ctx.lineTo(0, 6.5);
  ctx.closePath();
  ctx.fillStyle = PALETTE.playerCore;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  ctx.restore();
}

export function drawPlayerBullet(ctx, bullet) {
  const angle = Math.atan2(bullet.vy, bullet.vx);
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(12, 0);
  ctx.lineTo(-7, -3.5);
  ctx.lineTo(-4, 0);
  ctx.lineTo(-7, 3.5);
  ctx.closePath();
  ctx.fillStyle = bullet.overdrive ? PALETTE.dashOverdrive : PALETTE.playerShot;
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  ctx.restore();
}

export function drawEnemySprite(ctx, enemy, time) {
  const shakeX = enemy.shake > 0 ? Math.sin(time * 95) * enemy.shake * 0.45 : 0;
  const shakeY = enemy.shake > 0 ? Math.cos(time * 88) * enemy.shake * 0.45 : 0;

  // Draw Lancer aim-lock telegraph before body
  if (enemy.telegraph && enemy.telegraph.kind === 'line') {
    const t = enemy.telegraph;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(t.x1, t.y1);
    ctx.lineTo(t.x2, t.y2);
    ctx.setLineDash([10, 8]);
    ctx.lineWidth = 2.5 + t.progress * 3;
    ctx.strokeStyle = `rgba(255, 54, 88, ${0.4 + t.progress * 0.55})`;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(enemy.x + shakeX, enemy.y + shakeY);

  // Subtle dark contact shadow for crisp figure-ground pop on the foundry floor
  ctx.beginPath();
  ctx.arc(0, 6, enemy.radius * 0.92, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(4, 7, 14, 0.44)';
  ctx.fill();

  const flash = enemy.hitFlash > 0.2;
  const fillMain = flash ? PALETTE.ivory : enemy.color;

  if (enemy.kind === 'drifter') {
    ctx.rotate(enemy.angle);
    drawPolygon(ctx, 0, 0, enemy.radius, 6, Math.PI / 6);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    drawPolygon(ctx, 0, 0, enemy.radius * 0.52, 6, 0);
    ctx.fillStyle = '#24141c';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(4, 0, 4.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hazardCore;
    ctx.fill();
  } else if (enemy.kind === 'lancer') {
    ctx.rotate(enemy.angle);
    ctx.beginPath();
    ctx.moveTo(24, 0);
    ctx.lineTo(-14, -16);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-14, 16);
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(15, 0);
    ctx.lineTo(-4, -7);
    ctx.lineTo(-1, 0);
    ctx.lineTo(-4, 7);
    ctx.closePath();
    ctx.fillStyle = enemy.state === 'telegraph' ? PALETTE.ivory : PALETTE.brassBright;
    ctx.fill();
  } else if (enemy.kind === 'spinner') {
    ctx.rotate(enemy.spinAngle);
    for (let i = 0; i < 4; i += 1) {
      ctx.save();
      ctx.rotate((Math.PI * 0.5) * i);
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(23, -8);
      ctx.lineTo(19, 6);
      ctx.lineTo(4, 5);
      ctx.closePath();
      ctx.fillStyle = fillMain;
      ctx.fill();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = PALETTE.ink;
      ctx.stroke();
      ctx.restore();
    }
    ctx.beginPath();
    ctx.arc(0, 0, 10, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
  } else if (enemy.kind === 'bastion') {
    ctx.rotate(enemy.angle);
    drawPolygon(ctx, 0, 0, enemy.radius - 2, 8, Math.PI / 8);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    // Gleaming brass frontal deflect shield arc
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 5, -1.05, 1.05);
    ctx.lineWidth = 6;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = PALETTE.brassBright;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hazardCore;
    ctx.fill();
  } else if (enemy.kind === 'mortar') {
    ctx.rotate(enemy.spinAngle);
    drawPolygon(ctx, 0, 0, enemy.radius, 5, -Math.PI / 2);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
    ctx.fillStyle = '#1b102c';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, 5 + Math.sin(time * 9) * 1.4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ivory;
    ctx.fill();
  } else if (enemy.kind === 'splitter' || enemy.kind === 'shardling') {
    ctx.rotate(enemy.spinAngle);
    const r = enemy.radius;
    ctx.beginPath();
    ctx.moveTo(0, -r - 3);
    ctx.lineTo(r * 0.78, 0);
    ctx.lineTo(0, r + 3);
    ctx.lineTo(-r * 0.78, 0);
    ctx.closePath();
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    if (enemy.kind === 'splitter') {
      ctx.beginPath();
      ctx.moveTo(0, -r + 4);
      ctx.lineTo(0, r - 4);
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = PALETTE.ivory;
      ctx.stroke();
    }
  } else if (enemy.kind === 'relay') {
    ctx.rotate(enemy.spinAngle);
    drawPolygon(ctx, 0, 0, enemy.radius + 2, 3, -Math.PI / 2);
    ctx.fillStyle = fillMain;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fillStyle = enemy.state === 'telegraph' ? PALETTE.ivory : PALETTE.brassBright;
    ctx.fill();
  }

  // Subtle HP arc on damaged multi-hit enemies
  if (!enemy.isBoss && enemy.hp < enemy.maxHp) {
    const ratio = Math.max(0, enemy.hp / enemy.maxHp);
    ctx.rotate(0);
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius + 7, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * ratio);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = PALETTE.ivory;
    ctx.stroke();
  }

  ctx.restore();
}

export function drawBossSprite(ctx, boss, time) {
  const shakeX = boss.shake > 0 ? Math.sin(time * 90) * boss.shake * 0.45 : 0;
  const shakeY = boss.shake > 0 ? Math.cos(time * 82) * boss.shake * 0.45 : 0;

  ctx.save();
  ctx.translate(boss.x + shakeX, boss.y + shakeY);

  const flash = boss.hitFlash > 0.25;
  const isSovereign = boss.kind === 'sovereign';

  // Radiant furnace aura behind boss hull for unmistakable boss presence
  const aura = ctx.createRadialGradient(0, 0, boss.radius * 0.4, 0, 0, boss.radius + 42);
  aura.addColorStop(0, isSovereign ? 'rgba(255, 184, 56, 0.30)' : 'rgba(255, 54, 88, 0.28)');
  aura.addColorStop(1, 'rgba(9, 15, 30, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, boss.radius + 42, 0, Math.PI * 2);
  ctx.fill();

  // Outer counter-rotating brass astrolabe ring with vernier degree ticks
  ctx.save();
  ctx.rotate(-boss.spinAngle * 0.65);
  ctx.beginPath();
  ctx.arc(0, 0, boss.radius + 18, 0, Math.PI * 2);
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.strokeStyle = isSovereign ? PALETTE.hazardAmber : PALETTE.brassBright;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(245, 217, 142, 0.55)';
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const a = (Math.PI * 2 * i) / 12;
    ctx.moveTo(Math.cos(a) * (boss.radius + 11), Math.sin(a) * (boss.radius + 11));
    ctx.lineTo(Math.cos(a) * (boss.radius + 23), Math.sin(a) * (boss.radius + 23));
  }
  ctx.stroke();
  ctx.restore();

  // Articulated emitter prongs with molten tips
  ctx.save();
  ctx.rotate(boss.spinAngle);
  const prongs = isSovereign ? 6 : 4;
  for (let i = 0; i < prongs; i += 1) {
    ctx.save();
    ctx.rotate((Math.PI * 2 * i) / prongs);
    ctx.beginPath();
    ctx.moveTo(boss.radius - 10, -10);
    ctx.lineTo(boss.radius + 15, -5);
    ctx.lineTo(boss.radius + 15, 5);
    ctx.lineTo(boss.radius - 10, 10);
    ctx.closePath();
    ctx.fillStyle = flash ? PALETTE.ivory : PALETTE.brass;
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(boss.radius + 12, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = isSovereign ? PALETTE.ivory : PALETTE.hazardAmber;
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Main armored octagon hull
  drawPolygon(ctx, 0, 0, boss.radius, isSovereign ? 10 : 8, boss.spinAngle * 0.35);
  ctx.fillStyle = flash ? PALETTE.ivory : '#211529';
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  // Enamel inner mantle
  drawPolygon(ctx, 0, 0, boss.radius * 0.72, isSovereign ? 10 : 8, -boss.spinAngle * 0.5);
  ctx.fillStyle = flash ? PALETTE.ivory : boss.color;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  // Glowing reactor eye tracking the player
  const eyeX = Math.cos(boss.angle) * 8;
  const eyeY = Math.sin(boss.angle) * 8;
  ctx.beginPath();
  ctx.arc(0, 0, 18, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ink;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 10 + Math.sin(time * 12) * 1.6, 0, Math.PI * 2);
  ctx.fillStyle = boss.phase === 3 ? PALETTE.ivory : PALETTE.hazardAmber;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(eyeX, eyeY, 5, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fill();

  ctx.restore();
}

export function drawHazardProjectile(ctx, bullet) {
  ctx.save();
  ctx.translate(bullet.x, bullet.y);
  const r = bullet.radius;

  // Luminous outer halo + crisp dark ink rim keeps bullets unmistakable against any floor
  ctx.beginPath();
  ctx.arc(0, 0, r + 5.2, 0, Math.PI * 2);
  ctx.fillStyle = bullet.color;
  ctx.globalAlpha = 0.22;
  ctx.fill();
  ctx.globalAlpha = 1;

  if (bullet.shape === 'diamond') {
    const a = Math.atan2(bullet.vy, bullet.vx);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(r * 1.45, 0);
    ctx.lineTo(0, -r * 0.95);
    ctx.lineTo(-r * 1.2, 0);
    ctx.lineTo(0, r * 0.95);
    ctx.closePath();
    ctx.fillStyle = bullet.color;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(1, 0, r * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hazardCore;
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, 0, r + 1.8, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ink;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = bullet.color;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.hazardCore;
    ctx.fill();
  }

  ctx.restore();
}

export function drawTelegraphZone(ctx, hz) {
  const charging = hz.elapsed < hz.chargeTime;
  const chargeRatio = Math.min(1, hz.elapsed / hz.chargeTime);
  const activeRatio = charging ? 0 : Math.min(1, (hz.elapsed - hz.chargeTime) / hz.activeTime);

  ctx.save();
  if (hz.kind === 'ring') {
    if (charging) {
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 54, 88, 0.12)';
      ctx.fill();
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = PALETTE.telegraphStroke;
      ctx.stroke();
      ctx.setLineDash([]);

      // Filling inner countdown circle
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius * chargeRatio, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 130, 46, 0.24)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.hazardAmber;
      ctx.stroke();
    } else {
      const fade = 1 - activeRatio;
      ctx.beginPath();
      ctx.arc(hz.x, hz.y, hz.radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(255, 54, 88, ${0.58 * fade})`;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = `rgba(255, 253, 244, ${0.95 * fade})`;
      ctx.stroke();
    }
  } else if (hz.kind === 'beam') {
    if (charging) {
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x2, hz.y2);
      ctx.lineWidth = hz.width;
      ctx.strokeStyle = `rgba(255, 54, 88, ${0.12 + chargeRatio * 0.16})`;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x2, hz.y2);
      ctx.setLineDash([12, 10]);
      ctx.lineWidth = 2 + chargeRatio * 3.5;
      ctx.strokeStyle = chargeRatio > 0.78 ? PALETTE.ivory : PALETTE.telegraphStroke;
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      const fade = 1 - activeRatio;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x2, hz.y2);
      ctx.lineWidth = hz.width * (1.2 - activeRatio * 0.4);
      ctx.strokeStyle = `rgba(255, 54, 88, ${0.88 * fade})`;
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x2, hz.y2);
      ctx.lineWidth = hz.width * 0.45 * (1.1 - activeRatio * 0.4);
      ctx.strokeStyle = `rgba(255, 253, 244, ${0.98 * fade})`;
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawScoreShard(ctx, shard, time) {
  ctx.save();
  ctx.translate(shard.x, shard.y);
  ctx.rotate(time * 4.5 + shard.x * 0.02);
  ctx.beginPath();
  ctx.moveTo(0, -8);
  ctx.lineTo(6.5, 0);
  ctx.lineTo(0, 8);
  ctx.lineTo(-6.5, 0);
  ctx.closePath();
  ctx.fillStyle = PALETTE.shardGold;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fill();
  ctx.restore();
}
