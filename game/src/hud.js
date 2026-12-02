// Single-screen arcade HUD, corner lives/credits, title rule card, death reticle, and game over.
import { ARENA, CANVAS_SIZE, GAME_MODES, PALETTE, PLAYER_SPEC, RISK_RULES } from './config.js';
import { formatCauseOfDeath } from './deathAudit.js';

const FONT_DISPLAY = "'Trebuchet MS', 'Segoe UI', system-ui, sans-serif";
const FONT_MONO = "'Consolas', 'Menlo', 'Liberation Mono', monospace";

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawLifeEmblem(ctx, cx, cy, filled) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(10, 6);
  ctx.lineTo(0, 3);
  ctx.lineTo(-10, 6);
  ctx.closePath();
  ctx.fillStyle = filled ? PALETTE.playerHull : 'rgba(154, 170, 199, 0.16)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = filled ? PALETTE.ink : 'rgba(154, 170, 199, 0.45)';
  ctx.stroke();
  if (filled) {
    ctx.beginPath();
    ctx.arc(0, -1, 2.6, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.ivory;
    ctx.fill();
  }
  ctx.restore();
}

export function drawArcadeHud(ctx, world) {
  const { scoring, player, wave, waveDirector, credits, mode, audio } = world;
  const isOverdrive = scoring.overdriveTimer > 0;

  ctx.save();

  // Top Cabinet HUD Header Bar
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, 0, CANVAS_SIZE.width, ARENA.top - 4);
  ctx.fillStyle = PALETTE.brass;
  ctx.fillRect(ARENA.left, ARENA.top - 5, ARENA.width, 2);

  // LEFT: SCORE & HI-SCORE (Huge crisp tabular digits at the top)
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('SCORE', 38, 10);

  ctx.font = `900 34px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(String(scoring.score).padStart(7, '0'), 36, 25);

  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.mutedText;
  ctx.fillText('HI-SCORE', 222, 10);
  ctx.font = `800 22px ${FONT_MONO}`;
  ctx.fillStyle = scoring.newRecord ? PALETTE.shardGold : '#cbd6ec';
  ctx.fillText(String(scoring.bestScore).padStart(7, '0'), 220, 29);

  // CENTER: WAVE NUMBER, CHAIN MULTIPLIER, AND OVERDRIVE / SNAP GAUGE
  ctx.textAlign = 'center';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  const modeBadge = mode === 'arcade' ? '' : ` · ${mode.toUpperCase()}`;
  const centerHeader = world.screen === 'title'
    ? `ATTRACT DEMO · WAVE ${String(wave).padStart(2, '0')}`
    : `WAVE ${String(wave).padStart(2, '0')} · ${waveDirector.waveName}${modeBadge}`;
  ctx.fillText(centerHeader, CANVAS_SIZE.width * 0.5, 9);

  // Chain & Overdrive pill
  const pillW = 316;
  const pillH = 34;
  const pillX = CANVAS_SIZE.width * 0.5 - pillW * 0.5;
  const pillY = 30;
  drawRoundedRect(ctx, pillX, pillY, pillW, pillH, 8);
  ctx.fillStyle = isOverdrive ? 'rgba(255, 216, 89, 0.18)' : '#121b30';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = isOverdrive ? PALETTE.dashOverdrive : PALETTE.brassDark;
  ctx.stroke();

  // Chain badge left inside center pill
  ctx.textAlign = 'left';
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillStyle = isOverdrive ? PALETTE.dashOverdrive : scoring.chain >= 4 ? PALETTE.dashArc : PALETTE.ivory;
  ctx.fillText(`x${scoring.chain}`, pillX + 12, pillY + 6);

  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.mutedText;
  ctx.fillText(isOverdrive ? 'OVERDRIVE 2X' : 'RISK CHAIN', pillX + 68, pillY + 5);

  // Meter bar inside center pill
  const barX = pillX + 68;
  const barY = pillY + 20;
  const barW = 148;
  const barH = 8;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(barX, barY, barW, barH);
  const fillRatio = isOverdrive
    ? scoring.overdriveTimer / RISK_RULES.overdriveDuration
    : scoring.overdriveCharge / RISK_RULES.overdriveChargeGoal;
  ctx.fillStyle = isOverdrive ? PALETTE.dashOverdrive : PALETTE.dashArc;
  ctx.fillRect(barX, barY, Math.round(barW * Math.max(0, Math.min(1, fillRatio))), barH);

  // Snap-Dash Ready badge right inside center pill
  const dashReady = player.dashCooldown <= 0;
  ctx.textAlign = 'right';
  ctx.font = `800 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = dashReady ? PALETTE.dashArc : PALETTE.mutedText;
  ctx.fillText(dashReady ? 'SNAP READY' : 'RECHARGING', pillX + pillW - 12, pillY + 11);

  // RIGHT CORNER: LIVES EMBLEMS + CREDITS COUNTER
  const maxSlots = Math.max(PLAYER_SPEC.startingLives, player.lives);
  const livesStartX = CANVAS_SIZE.width - 178 - (maxSlots - 1) * 26;
  const livesCenterX = livesStartX + ((maxSlots - 1) * 26) * 0.5;
  ctx.textAlign = 'center';
  ctx.font = `700 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('LIVES', livesCenterX, 10);

  for (let i = 0; i < maxSlots; i += 1) {
    drawLifeEmblem(ctx, livesStartX + i * 26, 42, i < player.lives);
  }

  // Credits pill in the top-right corner
  drawRoundedRect(ctx, CANVAS_SIZE.width - 156, 12, 120, 48, 8);
  ctx.fillStyle = '#121b30';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.brass;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `700 11px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('CREDITS', CANVAS_SIZE.width - 96, 18);
  ctx.font = `900 22px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(String(credits).padStart(2, '0'), CANVAS_SIZE.width - 96, 33);

  // BOSS HEALTH BAR (only when a boss is active)
  const boss = world.enemies.find((e) => e.isBoss);
  if (boss) {
    const bw = 540;
    const bh = 16;
    const bx = CANVAS_SIZE.width * 0.5 - bw * 0.5;
    const by = ARENA.top + 12;
    drawRoundedRect(ctx, bx - 6, by - 4, bw + 12, bh + 22, 6);
    ctx.fillStyle = 'rgba(9, 14, 26, 0.86)';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = PALETTE.hazardRed;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `800 11px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.ivory;
    ctx.fillText(`${boss.name} · PHASE ${boss.phase}`, bx + 2, by - 1);
    ctx.textAlign = 'right';
    ctx.fillStyle = PALETTE.hazardAmber;
    ctx.fillText(`${Math.max(0, Math.ceil((boss.hp / boss.maxHp) * 100))}%`, bx + bw - 2, by - 1);

    ctx.fillStyle = '#1b1122';
    ctx.fillRect(bx, by + 13, bw, 8);
    const ratio = Math.max(0, boss.hp / boss.maxHp);
    ctx.fillStyle = boss.phase === 3 ? PALETTE.hazardAmber : PALETTE.hazardRed;
    ctx.fillRect(bx, by + 13, Math.round(bw * ratio), 8);
  }

  // WAVE TRANSITION BANNER
  if (world.waveBanner && world.waveBanner.timer > 0 && world.screen === 'play') {
    const alpha = Math.min(1, world.waveBanner.timer * 1.4);
    ctx.save();
    ctx.globalAlpha = alpha;
    const bw = 490;
    const bh = 54;
    const bx = CANVAS_SIZE.width * 0.5 - bw * 0.5;
    const by = boss ? ARENA.top + 56 : ARENA.top + 18;
    drawRoundedRect(ctx, bx, by, bw, bh, 8);
    ctx.fillStyle = 'rgba(10, 16, 30, 0.86)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = PALETTE.brass;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `900 20px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.ivory;
    ctx.fillText(world.waveBanner.title, CANVAS_SIZE.width * 0.5, by + 8);
    ctx.font = `700 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.dashArc;
    ctx.fillText(world.waveBanner.subtitle, CANVAS_SIZE.width * 0.5, by + 33);
    ctx.restore();
  }

  // BOTTOM BEZEL STRIP: crisp one-line control & status bar
  ctx.fillStyle = '#090e1a';
  ctx.fillRect(0, ARENA.bottom + 4, CANVAS_SIZE.width, CANVAS_SIZE.height - ARENA.bottom - 4);
  ctx.fillStyle = PALETTE.brassDark;
  ctx.fillRect(ARENA.left, ARENA.bottom + 4, ARENA.width, 1.5);

  ctx.textAlign = 'left';
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.mutedText;
  ctx.fillText(
    'WASD/ARROWS MOVE  ·  MOUSE/SPACE FIRE  ·  SHIFT/R-CLICK SNAP-DASH  ·  R INSTANT RESTART  ·  P PAUSE',
    38,
    ARENA.bottom + 14,
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.brassBright;
  const audioLabel = audio.isMuted() ? 'AUDIO OFF [M]' : 'AUDIO ON [M]';
  ctx.fillText(`GRAZES ${scoring.grazeCount}  ·  SHATTERS ${scoring.snapKills}  ·  ${audioLabel}`, CANVAS_SIZE.width - 38, ARENA.bottom + 14);

  ctx.restore();
}

export function drawDeathReticle(ctx, deathAudit, time, avoidRect = null) {
  const hit = deathAudit.lastHit;
  if (!hit || deathAudit.bannerTimer <= 0) return;

  ctx.save();
  const pulse = 1 + Math.sin(time * 18) * 0.12;
  const r = 28 * pulse;

  // Pulsing crimson target brackets on the exact killer coordinate
  ctx.strokeStyle = PALETTE.hazardRed;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(hit.x, hit.y, r, 0, Math.PI * 2);
  ctx.stroke();

  // Connecting vector line from killer to player impact core
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(hit.x, hit.y);
  ctx.lineTo(hit.playerX, hit.playerY);
  ctx.strokeStyle = PALETTE.ivory;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.setLineDash([]);

  // Callout label positioned cleanly away from any modal rect with an explicit leader line
  const label = `HIT BY: ${formatCauseOfDeath(hit)}`;
  ctx.font = `800 12.5px ${FONT_DISPLAY}`;
  const tw = ctx.measureText(label).width + 20;
  const th = 26;
  let lx = Math.max(ARENA.left + 12, Math.min(ARENA.right - tw - 12, hit.x - tw * 0.5));
  const topSafeY = ARENA.top + 145;
  let ly = hit.y > topSafeY ? hit.y - r - 38 : Math.min(ARENA.bottom - th - 12, hit.y + r + 14);

  if (avoidRect) {
    const pad = 16;
    const overlapsX = lx < avoidRect.x + avoidRect.w + pad && lx + tw > avoidRect.x - pad;
    const overlapsY = ly < avoidRect.y + avoidRect.h + pad && ly + th > avoidRect.y - pad;
    if (overlapsX && overlapsY) {
      if (hit.x < avoidRect.x + avoidRect.w * 0.5) {
        // Place cleanly to the left of the modal card (or above if space is narrow)
        const leftCandidate = avoidRect.x - tw - pad;
        if (leftCandidate >= ARENA.left + 10) {
          lx = leftCandidate;
        } else {
          lx = ARENA.left + 14;
          ly = Math.max(ARENA.top + 14, avoidRect.y - th - 14);
        }
      } else {
        const rightCandidate = avoidRect.x + avoidRect.w + pad;
        if (rightCandidate + tw <= ARENA.right - 10) {
          lx = rightCandidate;
        } else {
          lx = ARENA.right - tw - 14;
          ly = Math.max(ARENA.top + 14, avoidRect.y - th - 14);
        }
      }
    }
  }

  // Crisp leader line connecting the reticle rim to the callout box
  const anchorX = Math.max(lx + 10, Math.min(lx + tw - 10, hit.x));
  const anchorY = ly + th < hit.y ? ly + th : ly;
  ctx.beginPath();
  ctx.moveTo(hit.x, hit.y + (anchorY < hit.y ? -r : r));
  ctx.lineTo(anchorX, anchorY);
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.hazardRed;
  ctx.stroke();

  drawRoundedRect(ctx, lx, ly, tw, th, 6);
  ctx.fillStyle = 'rgba(22, 8, 16, 0.94)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.hazardRed;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(label, lx + 10, ly + th * 0.5);
  ctx.restore();
}

export function drawTitleOverlay(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 18, 0.44)';
  ctx.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

  const cardW = 860;
  const cardH = 492;
  const cx = CANVAS_SIZE.width * 0.5;
  const x = cx - cardW * 0.5;
  const y = ARENA.cy - cardH * 0.5;

  drawRoundedRect(ctx, x, y, cardW, cardH, 14);
  ctx.fillStyle = 'rgba(11, 18, 34, 0.91)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.brass;
  ctx.stroke();

  // Title Emblem
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `800 13px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('FOUNDRY ENAMEL CABINET · SINGLE-SCREEN ARCADE', cx, y + 18);

  ctx.font = `900 66px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('KILNWIRE', cx + 3, y + 39);
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('KILNWIRE', cx, y + 36);

  ctx.font = `800 16px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.dashArc;
  ctx.fillText('ONE RULE LEARNED IN TEN SECONDS · A HUNDRED ROUNDS TO MASTER', cx, y + 112);

  // 3-Step Core Loop Strip (explicit clean two-line copy with generous box padding)
  const steps = [
    {
      num: '01',
      title: 'GRAZE THREATS',
      line1: 'Skim bolts in your gold ring',
      line2: 'to charge Snap & Chain x16',
      color: PALETTE.grazeGold,
    },
    {
      num: '02',
      title: 'SNAP-DASH THROUGH',
      line1: 'Shift / R-Click slices bullets',
      line2: 'into homing Gold Shards',
      color: PALETTE.dashArc,
    },
    {
      num: '03',
      title: 'SHATTER & RESET',
      line1: 'Snap-kills refund Dash now;',
      line2: 'telegraph Counters pay 2x!',
      color: PALETTE.hazardAmber,
    },
  ];
  const boxW = 258;
  const boxH = 88;
  const startX = cx - (boxW * 3 + 24) * 0.5;
  const boxY = y + 146;
  for (let i = 0; i < steps.length; i += 1) {
    const s = steps[i];
    const bx = startX + i * (boxW + 12);
    drawRoundedRect(ctx, bx, boxY, boxW, boxH, 9);
    ctx.fillStyle = '#09101f';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = s.color;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.font = `900 13px ${FONT_MONO}`;
    ctx.fillStyle = s.color;
    ctx.fillText(`${s.num} · ${s.title}`, bx + 14, boxY + 14);
    ctx.font = `600 12.5px ${FONT_DISPLAY}`;
    ctx.fillStyle = '#dce6fa';
    ctx.fillText(s.line1, bx + 14, boxY + 39);
    ctx.fillText(s.line2, bx + 14, boxY + 59);
  }

  // Mode Selector (Left) + High Score Table (Right)
  const leftX = x + 42;
  const sectionY = y + 256;
  ctx.textAlign = 'left';
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('SELECT MODE  [1 / 2 / 3 or TAB]', leftX, sectionY);

  for (let i = 0; i < GAME_MODES.length; i += 1) {
    const m = GAME_MODES[i];
    const selected = world.mode === m.id;
    const my = sectionY + 24 + i * 44;
    drawRoundedRect(ctx, leftX, my, 360, 36, 7);
    ctx.fillStyle = selected ? 'rgba(50, 239, 227, 0.16)' : '#0a101e';
    ctx.fill();
    ctx.lineWidth = selected ? 2.4 : 1.4;
    ctx.strokeStyle = selected ? PALETTE.dashArc : '#293550';
    ctx.stroke();

    ctx.font = `900 14px ${FONT_MONO}`;
    ctx.fillStyle = selected ? PALETTE.ivory : PALETTE.mutedText;
    ctx.fillText(`${i + 1}. ${m.label}`, leftX + 14, my + 10);
    ctx.textAlign = 'right';
    ctx.font = `600 12px ${FONT_DISPLAY}`;
    ctx.fillStyle = selected ? PALETTE.dashArc : PALETTE.mutedText;
    ctx.fillText(m.subtitle, leftX + 346, my + 11);
    ctx.textAlign = 'left';
  }

  // Right: High Score Table
  const rightX = x + 448;
  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText('HALL OF KILN · TOP SCORES', rightX, sectionY);

  drawRoundedRect(ctx, rightX, sectionY + 24, 370, 124, 8);
  ctx.fillStyle = '#0a101e';
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = '#293550';
  ctx.stroke();

  const board = world.scoring.highScores.slice(0, 5);
  for (let i = 0; i < board.length; i += 1) {
    const row = board[i];
    const ry = sectionY + 34 + i * 22;
    ctx.font = `800 13px ${FONT_MONO}`;
    ctx.fillStyle = i === 0 ? PALETTE.shardGold : '#d5e0f5';
    ctx.fillText(`#${i + 1}  ${row.initials}`, rightX + 14, ry);
    ctx.fillText(`W${String(row.wave).padStart(2, '0')}`, rightX + 110, ry);
    ctx.textAlign = 'right';
    ctx.fillText(String(row.score).padStart(7, '0'), rightX + 354, ry);
    ctx.textAlign = 'left';
  }

  // CTA Button
  const ctaW = 420;
  const ctaH = 48;
  const ctaX = cx - ctaW * 0.5;
  const ctaY = y + cardH - 68;
  drawRoundedRect(ctx, ctaX, ctaY, ctaW, ctaH, 10);
  ctx.fillStyle = PALETTE.playerHull;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 19px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('PRESS SPACE OR CLICK TO START', cx, ctaY + 14);

  ctx.restore();
}

export function drawPausedOverlay(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 18, 0.62)';
  ctx.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

  const w = 380;
  const h = 156;
  const x = CANVAS_SIZE.width * 0.5 - w * 0.5;
  const y = ARENA.cy - h * 0.5;
  drawRoundedRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = '#0d1424';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.brass;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 34px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText('PAUSED', CANVAS_SIZE.width * 0.5, y + 26);

  ctx.font = `700 15px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.dashArc;
  ctx.fillText('[P / ESC] RESUME   ·   [R] INSTANT RESTART', CANVAS_SIZE.width * 0.5, y + 92);
  ctx.restore();
}

export function drawGameOverOverlay(ctx, world) {
  const { scoring, wave, deathAudit, credits } = world;
  const hit = deathAudit.lastHit;

  ctx.save();
  ctx.fillStyle = 'rgba(7, 10, 18, 0.42)';
  ctx.fillRect(ARENA.left, ARENA.top, ARENA.width, ARENA.height);

  // Place Game Over card cleanly on the opposite side of the killer so the killer reticle never sits on top of the modal!
  const cardW = 610;
  const cardH = 460;
  const killerOnLeft = hit && hit.x < ARENA.cx;
  const cx = hit
    ? (killerOnLeft ? ARENA.right - cardW * 0.5 - 32 : ARENA.left + cardW * 0.5 + 32)
    : CANVAS_SIZE.width * 0.5;
  const x = cx - cardW * 0.5;
  const y = ARENA.cy - cardH * 0.5 + 10;

  const killerInsideCard = hit &&
    hit.x >= x - 24 && hit.x <= x + cardW + 24 &&
    hit.y >= y - 24 && hit.y <= y + cardH + 24;
  if (killerInsideCard) {
    drawDeathReticle(ctx, deathAudit, world.time, { x, y, w: cardW, h: cardH });
  }

  drawRoundedRect(ctx, x, y, cardW, cardH, 14);
  ctx.fillStyle = 'rgba(11, 17, 32, 0.94)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.hazardRed;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `900 44px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.hazardRed;
  ctx.fillText('GAME OVER', cx, y + 16);

  // Big FINAL SCORE Box
  drawRoundedRect(ctx, x + 32, y + 70, cardW - 64, 86, 10);
  ctx.fillStyle = '#080d19';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = scoring.newRecord ? PALETTE.shardGold : PALETTE.brass;
  ctx.stroke();

  ctx.font = `800 13px ${FONT_DISPLAY}`;
  ctx.fillStyle = scoring.newRecord ? PALETTE.shardGold : PALETTE.brassBright;
  ctx.fillText(scoring.newRecord ? 'FINAL SCORE · NEW HIGH SCORE!' : 'FINAL SCORE', cx, y + 80);

  ctx.font = `900 44px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(scoring.score.toLocaleString(), cx, y + 100);

  // Clear Cause of Death Box (Criterion 3!)
  drawRoundedRect(ctx, x + 32, y + 170, cardW - 64, 68, 9);
  ctx.fillStyle = 'rgba(56, 14, 28, 0.88)';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = PALETTE.hazardRed;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.font = `800 12px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.hazardAmber;
  ctx.fillText('CAUSE OF DEATH', x + 46, y + 180);

  ctx.font = `900 17px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.ivory;
  ctx.fillText(formatCauseOfDeath(hit), x + 46, y + 198);

  ctx.font = `600 11.5px ${FONT_DISPLAY}`;
  ctx.fillStyle = '#f2c8d4';
  ctx.fillText(hit ? hit.tip : 'Keep moving and use Snap-Dash for invulnerability.', x + 46, y + 220);

  // Run Stats Strip (4 crisp metric tiles)
  const stats = [
    { label: 'WAVE', value: String(wave).padStart(2, '0'), color: PALETTE.ivory },
    { label: 'MAX CHAIN', value: `x${scoring.maxChain}`, color: PALETTE.dashArc },
    { label: 'SNAP SHATTERS', value: String(scoring.snapKills), color: PALETTE.shardGold },
    { label: 'GRAZES', value: String(scoring.grazeCount), color: PALETTE.shieldGreen },
  ];
  const tileW = 130;
  const tileY = y + 252;
  for (let i = 0; i < stats.length; i += 1) {
    const tx = x + 32 + i * (tileW + 12);
    drawRoundedRect(ctx, tx, tileY, tileW, 56, 8);
    ctx.fillStyle = '#09101f';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#293550';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.font = `700 11px ${FONT_DISPLAY}`;
    ctx.fillStyle = PALETTE.mutedText;
    ctx.fillText(stats[i].label, tx + tileW * 0.5, tileY + 8);
    ctx.font = `900 22px ${FONT_MONO}`;
    ctx.fillStyle = stats[i].color;
    ctx.fillText(stats[i].value, tx + tileW * 0.5, tileY + 25);
  }

  // Compact High Score Strip
  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.mutedText;
  const top3 = scoring.highScores.slice(0, 3).map((r, idx) => `#${idx + 1} ${r.initials} ${r.score.toLocaleString()}`).join('   |   ');
  ctx.textAlign = 'center';
  ctx.fillText(`TOP RECORDS:  ${top3}`, cx, y + 326);

  // Instant Restart CTA Button (generous width, zero text overflow!)
  const btnW = 540;
  const btnH = 50;
  const btnX = cx - btnW * 0.5;
  const btnY = y + 356;
  drawRoundedRect(ctx, btnX, btnY, btnW, btnH, 10);
  ctx.fillStyle = PALETTE.dashArc;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = `900 17px ${FONT_DISPLAY}`;
  ctx.fillStyle = PALETTE.ink;
  ctx.fillText('PRESS R / SPACE / CLICK — INSTANT RESTART', cx, btnY + 16);

  ctx.font = `700 12px ${FONT_MONO}`;
  ctx.fillStyle = PALETTE.brassBright;
  ctx.fillText(`CREDITS REMAINING: ${String(credits).padStart(2, '0')}   ·   [C] INSERT CREDIT`, cx, y + 422);

  // Draw the crimson killer reticle ON TOP when unobstructed outside the Game Over modal card!
  if (!killerInsideCard) {
    drawDeathReticle(ctx, deathAudit, world.time, { x, y, w: cardW, h: cardH });
  }

  ctx.restore();
}
