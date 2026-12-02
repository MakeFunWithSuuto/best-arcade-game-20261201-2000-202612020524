// Layered canvas compositor: hammered-slate foundry arena, effects, sprites, and HUD.
import { ARENA, CANVAS_SIZE, PALETTE } from './config.js';
import {
  drawBossSprite,
  drawEnemySprite,
  drawHazardProjectile,
  drawPlayerBullet,
  drawPlayerCraft,
  drawScoreShard,
  drawTelegraphZone,
} from './sprites.js';
import {
  drawArcadeHud,
  drawDeathReticle,
  drawGameOverOverlay,
  drawPausedOverlay,
  drawTitleOverlay,
} from './hud.js';

function drawArenaFloor(ctx, world) {
  const isOverdrive = world.scoring.overdriveTimer > 0;
  const hasBoss = world.enemies.some((e) => e.isBoss);

  // Outer bezel fill
  ctx.fillStyle = PALETTE.bezelBg;
  ctx.fillRect(0, 0, CANVAS_SIZE.width, CANVAS_SIZE.height);

  // Radial hammered-slate foundry playfield with subtle wave-responsive mood glow
  const grad = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 36, ARENA.cx, ARENA.cy, 720);
  grad.addColorStop(0, hasBoss ? '#221833' : isOverdrive ? '#1c2640' : '#182848');
  grad.addColorStop(0.55, hasBoss ? '#121326' : '#0f182e');
  grad.addColorStop(1, PALETTE.floorOuter);
  ctx.fillStyle = grad;
  ctx.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

  // Architectural foundry tile grid & engraved brass astrolabe floor inlay
  ctx.save();
  ctx.beginPath();
  ctx.rect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);
  ctx.clip();

  // Subtle recessed metallic panel bands
  ctx.fillStyle = 'rgba(255, 253, 244, 0.018)';
  for (let x = ARENA.left; x < ARENA.right; x += 128) {
    ctx.fillRect(x, ARENA.top, 64, ARENA.height);
  }

  ctx.strokeStyle = PALETTE.floorGrid;
  ctx.lineWidth = 1;
  const step = 64;
  ctx.beginPath();
  for (let x = ARENA.left; x <= ARENA.right; x += step) {
    ctx.moveTo(x, ARENA.top);
    ctx.lineTo(x, ARENA.bottom);
  }
  for (let y = ARENA.top; y <= ARENA.bottom; y += step) {
    ctx.moveTo(ARENA.left, y);
    ctx.lineTo(ARENA.right, y);
  }
  ctx.stroke();

  // Concentric engraved brass astrolabe rings with 15-degree compass ticks
  const ringAccent = isOverdrive
    ? 'rgba(255, 216, 89, 0.24)'
    : hasBoss
      ? 'rgba(255, 92, 118, 0.20)'
      : PALETTE.floorRing;
  ctx.strokeStyle = ringAccent;
  ctx.lineWidth = 1.6;
  for (const r of [110, 230, 355]) {
    ctx.beginPath();
    ctx.arc(ARENA.cx, ARENA.cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Slowly rotating astrolabe vernier ticks around the 230px ring
  ctx.save();
  ctx.translate(ARENA.cx, ARENA.cy);
  ctx.rotate(world.time * 0.08);
  ctx.strokeStyle = ringAccent;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 24; i += 1) {
    const a = (Math.PI * 2 * i) / 24;
    const inner = i % 3 === 0 ? 216 : 223;
    const outer = 236;
    ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
    ctx.lineTo(Math.cos(a) * outer, Math.sin(a) * outer);
  }
  ctx.stroke();

  // Cardinal brass diamond markers on the outer astrolabe ring
  ctx.fillStyle = ringAccent;
  for (let i = 0; i < 4; i += 1) {
    const a = (Math.PI * 0.5) * i;
    ctx.save();
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(355, -6);
    ctx.lineTo(364, 0);
    ctx.lineTo(355, 6);
    ctx.lineTo(346, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // Diagonal foundry meridian hairlines & 4 recessed furnace grates with subtle ambient glow
  ctx.beginPath();
  ctx.moveTo(ARENA.cx - 460, ARENA.cy);
  ctx.lineTo(ARENA.cx + 460, ARENA.cy);
  ctx.moveTo(ARENA.cx, ARENA.cy - 270);
  ctx.lineTo(ARENA.cx, ARENA.cy + 270);
  ctx.strokeStyle = 'rgba(214, 180, 110, 0.10)';
  ctx.stroke();

  const grates = [
    [ARENA.left + 145, ARENA.top + 115],
    [ARENA.right - 145, ARENA.top + 115],
    [ARENA.left + 145, ARENA.bottom - 115],
    [ARENA.right - 145, ARENA.bottom - 115],
  ];
  for (const [gx, gy] of grates) {
    const ventGrad = ctx.createRadialGradient(gx, gy, 4, gx, gy, 58);
    ventGrad.addColorStop(
      0,
      hasBoss ? 'rgba(255, 64, 96, 0.16)' : isOverdrive ? 'rgba(255, 214, 88, 0.16)' : 'rgba(50, 239, 227, 0.11)',
    );
    ventGrad.addColorStop(1, 'rgba(9, 15, 30, 0)');
    ctx.fillStyle = ventGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, 58, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(214, 180, 110, 0.13)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(gx, gy, 44, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(gx, gy, 18, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Crisp inner perimeter glow during Solar Overdrive or Boss encounter
  if (isOverdrive || hasBoss) {
    ctx.lineWidth = 8;
    ctx.strokeStyle = isOverdrive ? 'rgba(255, 216, 89, 0.24)' : 'rgba(255, 54, 88, 0.16)';
    ctx.strokeRect(ARENA.left + 4, ARENA.top + 4, ARENA.width - 8, ARENA.height - 8);
  }

  ctx.restore();

  // Burnished brass arena frame & machined corner gusset brackets
  ctx.lineWidth = 3;
  ctx.strokeStyle = isOverdrive ? PALETTE.dashOverdrive : PALETTE.brass;
  ctx.strokeRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

  const cornerLen = 28;
  ctx.lineWidth = 4;
  ctx.strokeStyle = PALETTE.brassBright;
  const corners = [
    [ARENA.left, ARENA.top, 1, 1],
    [ARENA.right, ARENA.top, -1, 1],
    [ARENA.left, ARENA.bottom, 1, -1],
    [ARENA.right, ARENA.bottom, -1, -1],
  ];
  for (const [cx, cy, sx, sy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx + sx * cornerLen, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + sy * cornerLen);
    ctx.stroke();
  }

  const rivets = [
    [ARENA.left + 12, ARENA.top + 12],
    [ARENA.right - 12, ARENA.top + 12],
    [ARENA.left + 12, ARENA.bottom - 12],
    [ARENA.right - 12, ARENA.bottom - 12],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 4, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.brassBright;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
  }
}

function drawEffectsLayer(ctx, fx) {
  // 1. Snap-Dash electric ribbons with ghost chevron afterimages & jagged lightning arc
  for (let i = 0; i < fx.ribbons.length; i += 1) {
    const r = fx.ribbons[i];
    const t = r.life / r.maxLife;
    const isGold = r.color === PALETTE.dashOverdrive;
    ctx.save();
    ctx.lineCap = 'round';

    // Outer luminous speed-blade wake
    ctx.beginPath();
    ctx.moveTo(r.x1, r.y1);
    ctx.lineTo(r.x2, r.y2);
    ctx.lineWidth = 34 * t;
    ctx.strokeStyle = isGold
      ? `rgba(255, 216, 89, ${0.26 * t})`
      : `rgba(50, 239, 227, ${0.28 * t})`;
    ctx.stroke();

    // Inner bright slash ribbon
    ctx.beginPath();
    ctx.moveTo(r.x1, r.y1);
    ctx.lineTo(r.x2, r.y2);
    ctx.lineWidth = 14 * t;
    ctx.strokeStyle = isGold
      ? `rgba(255, 216, 89, ${0.65 * t})`
      : `rgba(66, 255, 242, ${0.68 * t})`;
    ctx.stroke();

    // White-hot electric core zigzag
    const dx = r.x2 - r.x1;
    const dy = r.y2 - r.y1;
    const len = Math.hypot(dx, dy) || 1;
    const px = -dy / len;
    const py = dx / len;
    ctx.beginPath();
    ctx.moveTo(r.x1, r.y1);
    for (let s = 1; s <= 5; s += 1) {
      const f = s / 6;
      const offset = (s % 2 === 0 ? 1 : -1) * 9 * t;
      ctx.lineTo(r.x1 + dx * f + px * offset, r.y1 + dy * f + py * offset);
    }
    ctx.lineTo(r.x2, r.y2);
    ctx.lineWidth = 3.8 * t + 1;
    ctx.strokeStyle = `rgba(255, 253, 244, ${0.98 * t})`;
    ctx.stroke();

    // Three kinetic striker silhouette afterimages along the dash path
    const angle = r.angle ?? Math.atan2(dy, dx);
    for (const frac of [0.18, 0.48, 0.76]) {
      ctx.save();
      ctx.translate(r.x1 + dx * frac, r.y1 + dy * frac);
      ctx.rotate(angle);
      ctx.scale(1.22, 0.88);
      ctx.globalAlpha = t * (0.24 + frac * 0.42);
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(-4, -17);
      ctx.lineTo(-14, -10);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-14, 10);
      ctx.lineTo(-4, 17);
      ctx.closePath();
      ctx.fillStyle = isGold ? PALETTE.dashOverdrive : PALETTE.dashArc;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = PALETTE.ivory;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  // 2. Graze lightning tethers
  for (let i = 0; i < fx.grazeArcs.length; i += 1) {
    const g = fx.grazeArcs[i];
    const t = g.life / g.maxLife;
    const mx = (g.x1 + g.x2) * 0.5 + (g.y2 - g.y1) * 0.14;
    const my = (g.y1 + g.y2) * 0.5 - (g.x2 - g.x1) * 0.14;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(g.x1, g.y1);
    ctx.lineTo(mx, my);
    ctx.lineTo(g.x2, g.y2);
    ctx.lineWidth = 3 * t + 1;
    ctx.strokeStyle = `rgba(255, 217, 90, ${t})`;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Expanding shock rings
  for (let i = 0; i < fx.rings.length; i += 1) {
    const ring = fx.rings[i];
    const progress = 1 - ring.life / ring.maxLife;
    const radius = ring.startRadius + (ring.endRadius - ring.startRadius) * progress;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
    ctx.lineWidth = ring.width * (1 - progress * 0.6);
    ctx.strokeStyle = ring.color;
    ctx.stroke();
    ctx.restore();
  }

  // 4. Crisp geometric particles (dark + bright contrast mix)
  for (let i = 0; i < fx.particles.length; i += 1) {
    const p = fx.particles[i];
    const t = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.globalAlpha = t;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.fillStyle = p.color;
    if (p.shape === 'diamond') {
      const s = p.size * (0.4 + t * 0.7);
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.75, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.75, 0);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillRect(-p.size * 1.1, -p.size * 0.35, p.size * 2.2, p.size * 0.7);
    }
    ctx.restore();
  }

  // 5. Crisp Sakurai Hit-Marks (cross slash + bright core)
  for (let i = 0; i < fx.hitMarks.length; i += 1) {
    const h = fx.hitMarks[i];
    const t = Math.max(0, h.life / h.maxLife);
    const len = (20 + (1 - t) * 14) * h.scale;
    ctx.save();
    ctx.translate(h.x, h.y);
    ctx.rotate(h.angle);
    ctx.globalAlpha = t;
    ctx.lineWidth = 4.5 * t;
    ctx.strokeStyle = PALETTE.ink;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(len, 0);
    ctx.moveTo(0, -len * 0.55);
    ctx.lineTo(0, len * 0.55);
    ctx.stroke();

    ctx.lineWidth = 2.5 * t;
    ctx.strokeStyle = h.color;
    ctx.stroke();
    ctx.restore();
  }

  // 6. Floating Risk-Reward Score Popups (subtle opacity on secondary tags so bullets & player stay clear)
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < fx.popups.length; i += 1) {
    const pop = fx.popups[i];
    const baseAlpha = pop.secondary ? 0.84 : 0.96;
    const alpha = Math.min(baseAlpha, (pop.life / pop.maxLife) * 1.8 * baseAlpha);
    ctx.globalAlpha = alpha;
    ctx.font = `900 ${pop.size}px 'Trebuchet MS', system-ui, sans-serif`;
    ctx.lineWidth = 4;
    ctx.strokeStyle = PALETTE.ink;
    ctx.strokeText(pop.text, pop.x, pop.y);
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x, pop.y);
  }
  ctx.restore();
}

export function createArcadeRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(1, Math.round(rect.width || CANVAS_SIZE.width));
    const cssH = Math.max(1, Math.round(rect.height || CANVAS_SIZE.height));
    const targetW = Math.round(cssW * dpr);
    const targetH = Math.round(cssH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    return { cssW, cssH, dpr };
  }

  function renderFrame(world) {
    const { cssW, cssH, dpr } = resize();
    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = PALETTE.bezelBg;
    ctx.fillRect(0, 0, cssW, cssH);

    // Aspect-preserving letterbox transform to logical 1280x720
    const scale = Math.min(cssW / CANVAS_SIZE.width, cssH / CANVAS_SIZE.height);
    const offsetX = (cssW - CANVAS_SIZE.width * scale) * 0.5;
    const offsetY = (cssH - CANVAS_SIZE.height * scale) * 0.5;
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    // Arena background + subtle camera shake inside playfield
    drawArenaFloor(ctx, world);

    ctx.save();
    ctx.beginPath();
    ctx.rect(ARENA.left + 1, ARENA.top + 1, ARENA.width - 2, ARENA.height - 2);
    ctx.clip();
    ctx.translate(world.fx.shakeX, world.fx.shakeY);

    // 1. Telegraphs & beam/ring hazards (beneath actors for clear depth)
    for (let i = 0; i < world.hazards.length; i += 1) {
      drawTelegraphZone(ctx, world.hazards[i]);
    }

    // 2. Collectible gold score shards
    for (let i = 0; i < world.shards.length; i += 1) {
      drawScoreShard(ctx, world.shards[i], world.time);
    }

    // 3. Player bullets
    for (let i = 0; i < world.playerBullets.length; i += 1) {
      drawPlayerBullet(ctx, world.playerBullets[i]);
    }

    // 4. Enemies & Bosses
    for (let i = 0; i < world.enemies.length; i += 1) {
      const e = world.enemies[i];
      if (e.isBoss) drawBossSprite(ctx, e, world.time);
      else drawEnemySprite(ctx, e, world.time);
    }

    // 5. Player craft with nearest-threat indicator
    let nearestThreat = null;
    let nearestDistSq = Infinity;
    for (let i = 0; i < world.enemyBullets.length; i += 1) {
      const b = world.enemyBullets[i];
      const dSq = (b.x - world.player.x) ** 2 + (b.y - world.player.y) ** 2;
      if (dSq < nearestDistSq) {
        nearestDistSq = dSq;
        nearestThreat = b;
      }
    }
    if (!nearestThreat) {
      for (let i = 0; i < world.enemies.length; i += 1) {
        const e = world.enemies[i];
        const dSq = (e.x - world.player.x) ** 2 + (e.y - world.player.y) ** 2;
        if (dSq < nearestDistSq) {
          nearestDistSq = dSq;
          nearestThreat = e;
        }
      }
    }
    drawPlayerCraft(ctx, world.player, world.scoring, world.time, nearestThreat);

    // 6. Enemy projectiles (drawn above enemies so incoming threats are NEVER hidden!)
    for (let i = 0; i < world.enemyBullets.length; i += 1) {
      drawHazardProjectile(ctx, world.enemyBullets[i]);
    }

    // 7. Visual effects, hit-marks, ribbons, popups
    drawEffectsLayer(ctx, world.fx);

    // 8. Non-fatal death/hit callout reticle during live play
    if (world.screen === 'play') {
      drawDeathReticle(ctx, world.deathAudit, world.time);
    }

    // Crisp radial edge-pulse impact flash (never washes out the deep enameled playfield center!)
    const flashA = world.screen === 'gameover' ? Math.min(0.06, world.fx.flashAlpha) : Math.min(0.24, world.fx.flashAlpha);
    if (flashA > 0.01) {
      const edgeGrad = ctx.createRadialGradient(ARENA.cx, ARENA.cy, 220, ARENA.cx, ARENA.cy, 680);
      edgeGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      edgeGrad.addColorStop(0.68, 'rgba(0, 0, 0, 0)');
      edgeGrad.addColorStop(1, world.fx.flashColor);
      ctx.save();
      ctx.globalAlpha = flashA * 0.55;
      ctx.fillStyle = edgeGrad;
      ctx.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);
      ctx.restore();
    }

    ctx.restore();

    // Always-visible top HUD & bottom bezel strip
    drawArcadeHud(ctx, world);

    // Screen overlays
    if (world.screen === 'title') {
      drawTitleOverlay(ctx, world);
    } else if (world.screen === 'paused') {
      drawPausedOverlay(ctx);
    } else if (world.screen === 'gameover') {
      drawGameOverOverlay(ctx, world);
    }

    ctx.restore();
  }

  return {
    renderFrame,
    resize,
  };
}
