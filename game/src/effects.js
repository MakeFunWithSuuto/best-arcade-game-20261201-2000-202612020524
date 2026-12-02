// Game-feel visual effects engine: hitstop, directional shake, hit-marks, arcs, and popups.
import { ARENA, PALETTE } from './config.js';

export function createEffectsEngine() {
  return {
    hitstopTimer: 0,
    shakeMag: 0,
    shakeDecay: 28,
    shakeX: 0,
    shakeY: 0,
    flashAlpha: 0,
    flashColor: PALETTE.ivory,
    particles: [],
    rings: [],
    ribbons: [],
    hitMarks: [],
    grazeArcs: [],
    popups: [],
  };
}

export function resetEffects(fx) {
  fx.hitstopTimer = 0;
  fx.shakeMag = 0;
  fx.shakeX = 0;
  fx.shakeY = 0;
  fx.flashAlpha = 0;
  fx.particles.length = 0;
  fx.rings.length = 0;
  fx.ribbons.length = 0;
  fx.hitMarks.length = 0;
  fx.grazeArcs.length = 0;
  fx.popups.length = 0;
}

export function triggerHitstop(fx, seconds) {
  fx.hitstopTimer = Math.max(fx.hitstopTimer, seconds);
}

export function triggerShake(fx, magnitude, decay = 28) {
  if (magnitude > fx.shakeMag) {
    fx.shakeMag = magnitude;
    fx.shakeDecay = decay;
  }
}

export function triggerFlash(fx, color, alpha = 0.28) {
  fx.flashColor = color;
  fx.flashAlpha = Math.max(fx.flashAlpha, alpha);
}

export function spawnHitMark(fx, x, y, angle, color = PALETTE.dashArc, scale = 1) {
  fx.hitMarks.push({
    x,
    y,
    angle,
    color,
    scale: scale * 1.25,
    life: 0.24,
    maxLife: 0.24,
  });
}

export function spawnDashRibbon(fx, x1, y1, x2, y2, overdrive = false) {
  fx.ribbons.push({
    x1,
    y1,
    x2,
    y2,
    angle: Math.atan2(y2 - y1, x2 - x1),
    color: overdrive ? PALETTE.dashOverdrive : PALETTE.dashArc,
    life: 0.42,
    maxLife: 0.42,
  });
}

export function spawnGrazeArc(fx, x1, y1, x2, y2) {
  fx.grazeArcs.push({
    x1,
    y1,
    x2,
    y2,
    life: 0.14,
    maxLife: 0.14,
  });
}

export function spawnShockRing(fx, x, y, startRadius, endRadius, color, width = 4, duration = 0.3) {
  fx.rings.push({
    x,
    y,
    startRadius,
    endRadius,
    color,
    width,
    life: duration,
    maxLife: duration,
  });
}

export function spawnShatterBurst(fx, x, y, color, rng, count = 20, big = false) {
  spawnShockRing(fx, x, y, 10, big ? 132 : 80, PALETTE.ivory, big ? 6 : 4, big ? 0.42 : 0.3);
  spawnShockRing(fx, x, y, 16, big ? 106 : 64, color, big ? 4.5 : 3, big ? 0.48 : 0.34);

  const total = Math.min(count + 4, 32);
  for (let i = 0; i < total; i += 1) {
    const angle = (Math.PI * 2 * i) / total + (rng ? rng.range(-0.22, 0.22) : 0);
    const speed = (big ? 210 : 145) + (rng ? rng.range(70, big ? 340 : 230) : 110);
    const size = big ? (rng ? rng.range(6, 13) : 9.5) : (rng ? rng.range(4.5, 9) : 6.5);
    fx.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size,
      color: i % 4 === 0 ? PALETTE.ivory : i % 3 === 0 ? PALETTE.dashArc : color,
      shape: i % 2 === 0 ? 'diamond' : 'spark',
      angle,
      spin: rng ? rng.range(-10, 10) : 4,
      life: big ? 0.56 : 0.4,
      maxLife: big ? 0.56 : 0.4,
    });
  }
}

export function spawnScorePopup(fx, x, y, text, color = PALETTE.shardGold, size = 18) {
  const isSecondary = /^(GRAZE|CANCEL|SNAP RESET)/i.test(text);
  const drawSize = isSecondary ? Math.min(size, 14) : Math.min(size, 20);
  const halfW = Math.min(185, Math.max(58, text.length * drawSize * 0.34));
  const px = Math.max(ARENA.left + halfW + 14, Math.min(ARENA.right - halfW - 14, x));
  const minY = ARENA.top + 86;
  const maxY = ARENA.bottom - 34;
  // Offset slightly above the target so popups stay clear of the actor/player silhouette
  const baseY = Math.max(minY, Math.min(maxY, y - 42));

  // Deduplicate rapid identical or secondary callouts so the playfield stays uncluttered
  for (let i = fx.popups.length - 1; i >= 0; i -= 1) {
    const other = fx.popups[i];
    if (other.text === text || (isSecondary && other.secondary && Math.abs(other.x - px) < 260)) {
      other.text = text;
      other.color = color;
      other.life = other.maxLife;
      return;
    }
  }

  // Systematic vertical slot search (no oscillation) so stacked popups NEVER overlap
  const rowStep = 36;
  const offsets = [0, -1, 1, -2, 2, -3, 3, -4, 4];
  let chosenY = baseY;
  for (let k = 0; k < offsets.length; k += 1) {
    const candY = baseY + offsets[k] * rowStep;
    if (candY < minY || candY > maxY) continue;
    let collides = false;
    for (let i = 0; i < fx.popups.length; i += 1) {
      const other = fx.popups[i];
      const horizGap = (other.halfW || 84) + halfW + 18;
      if (Math.abs(other.x - px) < horizGap && Math.abs(other.y - candY) < 34) {
        collides = true;
        break;
      }
    }
    if (!collides) {
      chosenY = candY;
      break;
    }
  }

  fx.popups.push({
    x: px,
    y: chosenY,
    halfW,
    text,
    color,
    size: drawSize,
    secondary: isSecondary,
    vy: -32,
    life: isSecondary ? 0.62 : 0.82,
    maxLife: isSecondary ? 0.62 : 0.82,
  });
  if (fx.popups.length > 4) {
    fx.popups.shift();
  }
}

export function stepEffects(fx, dt, rng) {
  if (fx.hitstopTimer > 0) {
    fx.hitstopTimer = Math.max(0, fx.hitstopTimer - dt);
  }

  if (fx.shakeMag > 0.1) {
    const a = rng ? rng.range(0, Math.PI * 2) : Math.random() * Math.PI * 2;
    fx.shakeX = Math.cos(a) * fx.shakeMag;
    fx.shakeY = Math.sin(a) * fx.shakeMag;
    fx.shakeMag = Math.max(0, fx.shakeMag - fx.shakeDecay * dt);
  } else {
    fx.shakeMag = 0;
    fx.shakeX = 0;
    fx.shakeY = 0;
  }

  if (fx.flashAlpha > 0) {
    fx.flashAlpha = Math.max(0, fx.flashAlpha - dt * 1.8);
  }

  // Hit-marks and graze arcs animate even during hitstop for Sakurai impact punch.
  for (let i = fx.hitMarks.length - 1; i >= 0; i -= 1) {
    fx.hitMarks[i].life -= dt;
    if (fx.hitMarks[i].life <= 0) fx.hitMarks.splice(i, 1);
  }

  for (let i = fx.grazeArcs.length - 1; i >= 0; i -= 1) {
    fx.grazeArcs[i].life -= dt;
    if (fx.grazeArcs[i].life <= 0) fx.grazeArcs.splice(i, 1);
  }

  for (let i = fx.ribbons.length - 1; i >= 0; i -= 1) {
    fx.ribbons[i].life -= dt;
    if (fx.ribbons[i].life <= 0) fx.ribbons.splice(i, 1);
  }

  for (let i = fx.rings.length - 1; i >= 0; i -= 1) {
    fx.rings[i].life -= dt;
    if (fx.rings[i].life <= 0) fx.rings.splice(i, 1);
  }

  for (let i = fx.particles.length - 1; i >= 0; i -= 1) {
    const p = fx.particles[i];
    p.life -= dt;
    if (p.life <= 0) {
      fx.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.92;
    p.vy *= 0.92;
    p.angle += p.spin * dt;
  }

  const minPopupY = ARENA.top + 82;
  const maxPopupY = ARENA.bottom - 28;
  for (let i = fx.popups.length - 1; i >= 0; i -= 1) {
    const pop = fx.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      fx.popups.splice(i, 1);
      continue;
    }
    pop.y = Math.max(minPopupY, pop.y + pop.vy * dt);
    pop.vy *= 0.93;
  }

  // Keep rising popups cleanly separated so they never pile up at the top edge
  for (let pass = 0; pass < 3; pass += 1) {
    for (let i = 0; i < fx.popups.length; i += 1) {
      const a = fx.popups[i];
      for (let j = i + 1; j < fx.popups.length; j += 1) {
        const b = fx.popups[j];
        const horizGap = (a.halfW || 90) + (b.halfW || 90) + 12;
        if (Math.abs(a.x - b.x) < horizGap) {
          const dy = b.y - a.y;
          if (Math.abs(dy) < 30) {
            const push = (30 - Math.abs(dy)) * 0.55;
            if (dy >= 0) {
              a.y = Math.max(minPopupY, a.y - push * 0.3);
              b.y = Math.min(maxPopupY, Math.max(a.y + 30, b.y + push));
            } else {
              b.y = Math.max(minPopupY, b.y - push * 0.3);
              a.y = Math.min(maxPopupY, Math.max(b.y + 30, a.y + push));
            }
          }
        }
      }
    }
  }
}
