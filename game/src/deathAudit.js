// Exact cause-of-death attribution, killer reticle tracking, and tactical advice.

export function createDeathAudit() {
  return {
    lastHit: null,
    history: [],
    bannerTimer: 0,
  };
}

export function clearDeathAudit(audit) {
  audit.lastHit = null;
  audit.history = [];
  audit.bannerTimer = 0;
}

export function recordLethalHit(audit, details) {
  const entry = {
    killerName: details.killerName || 'UNKNOWN HAZARD',
    attackName: details.attackName || 'DIRECT IMPACT',
    tip: details.tip || 'Snap-Dash through telegraphs for invulnerability.',
    x: details.x,
    y: details.y,
    playerX: details.playerX,
    playerY: details.playerY,
    wave: details.wave,
    fatal: Boolean(details.fatal),
    time: details.time || 0,
  };
  audit.lastHit = entry;
  audit.history.push(entry);
  audit.bannerTimer = details.fatal ? 999 : 2.6;
  return entry;
}

export function stepDeathAudit(audit, dt) {
  if (audit.bannerTimer > 0 && audit.bannerTimer < 900) {
    audit.bannerTimer = Math.max(0, audit.bannerTimer - dt);
  }
}

export function formatCauseOfDeath(entry) {
  if (!entry) return 'NO HIT RECORDED';
  return `${entry.killerName} — ${entry.attackName}`;
}
