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
  const halfEst = Math.min(185, Math.max(76, text.length * size * 0.35));
  const px = Math.max(ARENA.left + halfEst, Math.min(ARENA.right - halfEst, x));
  const minY = ARENA.top + 74;
  let py = Math.max(minY, Math.min(ARENA.bottom - 26, y));

  for (let pass = 0; pass < 6; pass += 1) {
    let collided = false;
    for (let i = 0; i < fx.popups.length; i += 1) {
      const other = fx.popups[i];
      if (Math.abs(other.x - px) < 165 && Math.abs(other.y - py) < 28) {
        py = py - 28 >= minY ? py - 28 : py + 28;
        collided = true;
        break;
      }
    }
    if (!collided) break;
  }

  fx.popups.push({
    x: px,
    y: Math.max(minY, Math.min(ARENA.bottom - 26, py)),
    text,
    color,
    size,
    vy: -42,
    life: 0.92,
    maxLife: 0.92,
  });
  if (fx.popups.length > 18) {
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

  for (let i = fx.popups.length - 1; i >= 0; i -= 1) {
    const pop = fx.popups[i];
    pop.life -= dt;
    if (pop.life <= 0) {
      fx.popups.splice(i, 1);
      continue;
    }
    pop.y = Math.max(ARENA.top + 68, pop.y + pop.vy * dt);
    pop.vy *= 0.94;
  }
}
