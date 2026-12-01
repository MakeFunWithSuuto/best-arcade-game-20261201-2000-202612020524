// Handcrafted escalating wave schedule, Boss Rush, and Endless Loop director.
import { ARENA } from './config.js';
import { spawnBoss, spawnEnemy } from './enemies.js';
import { awardWaveClear } from './scoring.js';
import { spawnScorePopup } from './effects.js';

export const WAVE_SCHEDULE = Object.freeze([
  {
    name: 'IGNITION RING',
    subtitle: 'GRAZE BOLTS · SNAP-DASH TO SHATTER',
    spawns: ['drifter', 'drifter', 'drifter', 'lancer', 'drifter', 'lancer'],
    interval: 0.78,
  },
  {
    name: 'PINWHEEL KILN',
    subtitle: 'ORBIT SPIRALS FOR CHARGE · SLASH TO CANCEL',
    spawns: ['spinner', 'drifter', 'drifter', 'spinner', 'lancer', 'lancer', 'drifter'],
    interval: 0.72,
  },
  {
    name: 'IRON ANVIL',
    subtitle: 'SHATTER BASTIONS THROUGH THEIR SHIELDS',
    spawns: ['bastion', 'drifter', 'lancer', 'spinner', 'bastion', 'splitter', 'lancer', 'drifter'],
    interval: 0.68,
  },
  {
    name: 'VESPER BELLS',
    subtitle: 'READ THE COUNTDOWN RINGS · COUNTER LANCERS',
    spawns: ['mortar', 'lancer', 'splitter', 'spinner', 'mortar', 'bastion', 'relay', 'lancer', 'drifter'],
    interval: 0.64,
  },
  {
    name: 'ASTROLABE WARDEN',
    subtitle: 'BOSS WAVE · MERIDIAN BEAM PROTOCOL',
    boss: 'warden',
    spawns: ['drifter', 'lancer', 'spinner'],
    interval: 2.6,
  },
  {
    name: 'SOLSTICE GRID',
    subtitle: 'SNAP RELAYS MID-CHARGE FOR COUNTER BONUS',
    spawns: ['relay', 'relay', 'lancer', 'spinner', 'splitter', 'bastion', 'mortar', 'relay', 'lancer', 'splitter'],
    interval: 0.58,
  },
  {
    name: 'PRISM FOUNDRY',
    subtitle: 'SNAP-KILL SPLITTERS TO DENY FRACTURE',
    spawns: ['splitter', 'splitter', 'spinner', 'mortar', 'lancer', 'lancer', 'bastion', 'relay', 'splitter', 'drifter', 'lancer'],
    interval: 0.54,
  },
  {
    name: 'CRIMSON CRUCIBLE',
    subtitle: 'HIGH CHAIN TERRITORY · KEEP GRAZING',
    spawns: ['bastion', 'relay', 'mortar', 'lancer', 'spinner', 'splitter', 'bastion', 'relay', 'lancer', 'mortar', 'spinner', 'splitter'],
    interval: 0.5,
  },
  {
    name: 'MERIDIAN GAUNTLET',
    subtitle: 'ALL ARSENAL UNITS DEPLOYED',
    spawns: ['relay', 'lancer', 'bastion', 'mortar', 'splitter', 'spinner', 'relay', 'lancer', 'mortar', 'bastion', 'splitter', 'relay', 'lancer'],
    interval: 0.46,
  },
  {
    name: 'KILN SOVEREIGN',
    subtitle: 'FINAL BOSS · SOLAR CROWN OVERLOAD',
    boss: 'sovereign',
    spawns: ['lancer', 'relay', 'splitter', 'spinner'],
    interval: 2.4,
  },
]);

export function createWaveDirector() {
  return {
    queue: [],
    spawnTimer: 0.4,
    interval: 0.7,
    restTimer: 0,
    waveName: WAVE_SCHEDULE[0].name,
    bossSpawned: false,
  };
}

function edgeSpawnPoint(rng) {
  const side = rng.int(0, 3);
  const margin = 38;
  if (side === 0) return { x: rng.range(ARENA.left + 80, ARENA.right - 80), y: ARENA.top + margin };
  if (side === 1) return { x: rng.range(ARENA.left + 80, ARENA.right - 80), y: ARENA.bottom - margin };
  if (side === 2) return { x: ARENA.left + margin, y: rng.range(ARENA.top + 70, ARENA.bottom - 70) };
  return { x: ARENA.right - margin, y: rng.range(ARENA.top + 70, ARENA.bottom - 70) };
}

export function startWave(world, waveNumber) {
  world.wave = waveNumber;
  const director = world.waveDirector;
  const loop = Math.floor((waveNumber - 1) / WAVE_SCHEDULE.length);
  const loopScale = 1 + loop * 0.35;

  let template;
  if (world.mode === 'bossrush') {
    const bossKind = waveNumber % 2 === 1 ? 'warden' : 'sovereign';
    template = {
      name: bossKind === 'warden' ? `WARDEN MK.${waveNumber}` : `SOVEREIGN MK.${waveNumber}`,
      subtitle: 'BOSS RUSH · SHATTER FOR MAX CHAIN',
      boss: bossKind,
      spawns: ['lancer', 'spinner', 'relay'],
      interval: 2.2,
    };
  } else {
    template = WAVE_SCHEDULE[(waveNumber - 1) % WAVE_SCHEDULE.length];
  }

  director.waveName = loop > 0 ? `${template.name} · LOOP ${loop + 1}` : template.name;
  director.queue = template.spawns.slice();
  if (loop > 0 && !template.boss) {
    director.queue.push('lancer', 'relay');
  }
  director.interval = Math.max(0.32, template.interval * Math.pow(0.92, loop));
  director.spawnTimer = 0.35;
  director.restTimer = 0;
  director.bossSpawned = false;

  world.waveBanner = {
    title: `WAVE ${String(waveNumber).padStart(2, '0')} · ${director.waveName}`,
    subtitle: template.subtitle,
    timer: 2.35,
  };

  if (template.boss) {
    spawnBoss(world, template.boss, loopScale + (world.mode === 'bossrush' ? (waveNumber - 1) * 0.2 : 0));
    director.bossSpawned = true;
    world.audio.playBossAlarm();
  }
}

export function stepWaveDirector(world, dt) {
  const director = world.waveDirector;
  const loop = Math.floor((world.wave - 1) / WAVE_SCHEDULE.length);
  const loopScale = 1 + loop * 0.35;

  if (director.restTimer > 0) {
    director.restTimer -= dt;
    if (director.restTimer <= 0) {
      startWave(world, world.wave + 1);
    }
    return;
  }

  if (director.queue.length > 0) {
    director.spawnTimer -= dt;
    if (director.spawnTimer <= 0 && world.enemies.length < 13) {
      const kind = director.queue.shift();
      const pt = edgeSpawnPoint(world.rng);
      spawnEnemy(world, kind, pt.x, pt.y, loopScale);
      director.spawnTimer = director.interval;
    }
  }

  if (director.queue.length === 0 && world.enemies.length === 0) {
    const clear = awardWaveClear(world.scoring, world.wave);
    world.audio.playWaveClear();
    if (clear.extraLife) {
      world.grantExtraLife();
    }
    spawnScorePopup(
      world.fx,
      ARENA.cx,
      ARENA.cy - 40,
      clear.noHit ? `PERFECT WAVE! +${clear.gained.toLocaleString()}` : `WAVE CLEAR +${clear.gained.toLocaleString()}`,
      clear.noHit ? '#4ef29c' : '#ffd95a',
      22,
    );
    director.restTimer = 1.25;
  }
}
