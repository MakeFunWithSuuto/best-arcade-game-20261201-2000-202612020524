// Same-frame keyboard and mouse controller with 6-frame Snap-Dash input buffering.
import { ARENA, CANVAS_SIZE, PLAYER_SPEC } from './config.js';

export function createArcadeInput(canvas) {
  const keysDown = new Set();
  const pointer = {
    x: ARENA.cx + 120,
    y: ARENA.cy,
    active: false,
    leftDown: false,
    rightDown: false,
  };

  let dashBufferTimer = 0;
  let firePressedThisFrame = false;
  let confirmPressed = false;
  let restartPressed = false;
  let pausePressed = false;
  let mutePressed = false;
  let modeDelta = 0;
  let creditPressed = false;

  function toCanvasCoords(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: ARENA.cx, y: ARENA.cy };
    const scale = Math.min(rect.width / CANVAS_SIZE.width, rect.height / CANVAS_SIZE.height);
    const offsetX = (rect.width - CANVAS_SIZE.width * scale) * 0.5;
    const offsetY = (rect.height - CANVAS_SIZE.height * scale) * 0.5;
    const x = (clientX - rect.left - offsetX) / scale;
    const y = (clientY - rect.top - offsetY) / scale;
    return {
      x: Math.max(0, Math.min(CANVAS_SIZE.width, x)),
      y: Math.max(0, Math.min(CANVAS_SIZE.height, y)),
    };
  }

  function onKeyDown(event) {
    const code = event.code;
    if (
      code === 'ArrowUp' || code === 'ArrowDown' ||
      code === 'ArrowLeft' || code === 'ArrowRight' ||
      code === 'Space'
    ) {
      event.preventDefault();
    }

    const firstPress = !keysDown.has(code);
    keysDown.add(code);

    if (!firstPress) return;

    if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyK' || code === 'KeyE') {
      dashBufferTimer = PLAYER_SPEC.dashBufferSeconds;
    }
    if (code === 'Space') {
      confirmPressed = true;
      firePressedThisFrame = true;
      dashBufferTimer = Math.max(dashBufferTimer, PLAYER_SPEC.dashBufferSeconds * 0.85);
    }
    if (code === 'Enter') confirmPressed = true;
    if (code === 'KeyR') restartPressed = true;
    if (code === 'KeyP' || code === 'Escape') pausePressed = true;
    if (code === 'KeyM') mutePressed = true;
    if (code === 'KeyC' || code === 'Digit5') creditPressed = true;
    if (code === 'Tab' || code === 'KeyQ') {
      event.preventDefault();
      modeDelta += 1;
    }
    if (code === 'Digit1') modeDelta = -101;
    if (code === 'Digit2') modeDelta = -102;
    if (code === 'Digit3') modeDelta = -103;
  }

  function onKeyUp(event) {
    keysDown.delete(event.code);
  }

  function onBlur() {
    keysDown.clear();
    pointer.leftDown = false;
    pointer.rightDown = false;
  }

  function onPointerMove(event) {
    const pos = toCanvasCoords(event.clientX, event.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
  }

  function onPointerDown(event) {
    const pos = toCanvasCoords(event.clientX, event.clientY);
    pointer.x = pos.x;
    pointer.y = pos.y;
    pointer.active = true;
    if (event.button === 0) {
      pointer.leftDown = true;
      firePressedThisFrame = true;
      confirmPressed = true;
    } else if (event.button === 2) {
      pointer.rightDown = true;
      dashBufferTimer = PLAYER_SPEC.dashBufferSeconds;
    }
  }

  function onPointerUp(event) {
    if (event.button === 0) pointer.leftDown = false;
    if (event.button === 2) pointer.rightDown = false;
  }

  function onContextMenu(event) {
    event.preventDefault();
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  function pollInputSnapshot(dt) {
    let moveX = 0;
    let moveY = 0;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveX -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveX += 1;
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveY -= 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveY += 1;
    if (moveX !== 0 && moveY !== 0) {
      const inv = 1 / Math.SQRT2;
      moveX *= inv;
      moveY *= inv;
    }

    const firing =
      pointer.leftDown ||
      firePressedThisFrame ||
      keysDown.has('KeyJ') ||
      keysDown.has('KeyZ') ||
      keysDown.has('Space');

    const snapshot = {
      moveX,
      moveY,
      aimX: pointer.x,
      aimY: pointer.y,
      pointerActive: pointer.active,
      firing,
      dashBuffered: dashBufferTimer > 0,
      confirm: confirmPressed,
      restart: restartPressed,
      pause: pausePressed,
      mute: mutePressed,
      credit: creditPressed,
      modeDelta,
    };

    dashBufferTimer = Math.max(0, dashBufferTimer - dt);
    firePressedThisFrame = false;
    confirmPressed = false;
    restartPressed = false;
    pausePressed = false;
    mutePressed = false;
    creditPressed = false;
    modeDelta = 0;
    return snapshot;
  }

  function consumeBufferedDash() {
    dashBufferTimer = 0;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
    canvas.removeEventListener('pointermove', onPointerMove);
    canvas.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    canvas.removeEventListener('contextmenu', onContextMenu);
  }

  return {
    pollInputSnapshot,
    consumeBufferedDash,
    destroy,
  };
}
