// KILNWIRE boot module: fixed 60Hz loop, same-frame input dispatch, and deterministic ?shot= staging.
import { MAX_FRAME_DT, STEP } from './config.js';
import { createArcadeAudio } from './audio.js';
import { createArcadeInput } from './input.js';
import { createArcadeRenderer } from './render.js';
import { createGameWorld, stepWorldFrame } from './world.js';
import { stageArcadeShot } from './shots.js';

export function bootKilnwire() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');
  const params = new URLSearchParams(window.location.search);
  const shotName = params.get('shot');
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  const seed = Number.isInteger(seedParam) ? seedParam : 20261201;

  const audio = createArcadeAudio();
  const input = createArcadeInput(canvas);
  const renderer = createArcadeRenderer(canvas);
  const world = createGameWorld(audio, seed);

  let lastStatus = '';
  function syncStatus() {
    if (statusEl && world.statusText !== lastStatus) {
      lastStatus = world.statusText;
      statusEl.textContent = lastStatus;
    }
  }

  // Deterministic ?shot= mode renders a live-simulated frame and signals readiness
  if (shotName) {
    stageArcadeShot(shotName, world, seed);
    renderer.renderFrame(world);
    syncStatus();
    requestAnimationFrame(() => {
      renderer.renderFrame(world);
      window.__shotReady = true;
    });
    return;
  }

  let lastTimestamp = performance.now();
  let accumulator = 0;

  function frame(now) {
    const dt = Math.min(MAX_FRAME_DT, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    accumulator += dt;

    let stepped = false;
    while (accumulator >= STEP) {
      const snap = input.pollInputSnapshot(STEP);
      snap.consumeDash = input.consumeBufferedDash;
      stepWorldFrame(world, snap, STEP);
      accumulator -= STEP;
      stepped = true;
    }

    if (!stepped) {
      // Even on >60Hz monitors, keep instant button/restart responsiveness smooth
      const quickSnap = input.pollInputSnapshot(0);
      if (quickSnap.restart || quickSnap.pause || quickSnap.confirm || quickSnap.mute || quickSnap.modeDelta) {
        quickSnap.consumeDash = input.consumeBufferedDash;
        stepWorldFrame(world, quickSnap, 0);
      }
    }

    renderer.renderFrame(world);
    syncStatus();
    requestAnimationFrame(frame);
  }

  renderer.renderFrame(world);
  syncStatus();
  requestAnimationFrame(frame);
}

bootKilnwire();
