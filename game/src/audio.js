// Procedural Web Audio API arcade sound synthesizer with attack-heavy priority mix.
import { STORAGE_KEYS } from './config.js';

export function createArcadeAudio() {
  let ctx = null;
  let unlocked = false;
  let muted = false;
  try {
    muted = window.localStorage.getItem(STORAGE_KEYS.muted) === '1';
  } catch {
    muted = false;
  }

  let lastGrazeTime = 0;
  let lastShotTime = 0;

  function ensureContext() {
    if (muted || !unlocked) return null;
    if (!ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(type, startFreq, endFreq, duration, gainPeak, startOffset = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const now = audio.currentTime + startOffset;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(audio.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  function noiseBurst(duration, gainPeak, filterFreq = 1600, startOffset = 0) {
    const audio = ensureContext();
    if (!audio) return;
    const sampleCount = Math.max(64, Math.floor(audio.sampleRate * duration));
    const buffer = audio.createBuffer(1, sampleCount, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp((-i / sampleCount) * 4.5);
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.2;
    const gain = audio.createGain();
    const now = audio.currentTime + startOffset;
    gain.gain.setValueAtTime(gainPeak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(audio.destination);
    source.start(now);
  }

  return {
    unlock() {
      unlocked = true;
      ensureContext();
    },
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      try {
        window.localStorage.setItem(STORAGE_KEYS.muted, muted ? '1' : '0');
      } catch {
        // Ignore storage unavailability in sandboxed iframes.
      }
      return muted;
    },
    playShot() {
      const audio = ensureContext();
      if (!audio || audio.currentTime - lastShotTime < 0.045) return;
      lastShotTime = audio.currentTime;
      tone('triangle', 740, 290, 0.055, 0.055);
      tone('square', 1180, 620, 0.03, 0.025);
    },
    playGrazeTick(chain = 1) {
      const audio = ensureContext();
      if (!audio || audio.currentTime - lastGrazeTime < 0.055) return;
      lastGrazeTime = audio.currentTime;
      const pitch = 680 * Math.pow(1.045, Math.min(chain, 16));
      tone('sine', pitch, pitch * 1.25, 0.06, 0.065);
    },
    playSnapDash(overdrive = false) {
      tone('sawtooth', overdrive ? 460 : 340, overdrive ? 1480 : 1120, 0.12, 0.11);
      noiseBurst(0.11, 0.11, overdrive ? 2800 : 1900);
    },
    playShatter(chain = 1, isCounter = false) {
      const root = 260 * Math.pow(1.06, Math.min(chain, 14));
      tone('sawtooth', root, root * 0.52, 0.14, 0.12);
      tone('triangle', root * 1.5, root * 2.25, 0.16, 0.095, 0.015);
      if (isCounter) {
        tone('square', root * 2, root * 3, 0.19, 0.085, 0.03);
      }
      noiseBurst(0.14, 0.13, 1250);
    },
    playEnemyChip() {
      tone('square', 420, 220, 0.04, 0.045);
    },
    playBulletCancel() {
      tone('sine', 1040, 1560, 0.07, 0.055);
    },
    playTelegraphWarn() {
      tone('square', 880, 660, 0.08, 0.04);
    },
    playOverdrive() {
      tone('sawtooth', 330, 660, 0.16, 0.09, 0);
      tone('triangle', 495, 990, 0.22, 0.09, 0.06);
      tone('sine', 660, 1320, 0.28, 0.09, 0.12);
    },
    playExtraLife() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => tone('triangle', freq, freq, 0.11, 0.095, i * 0.07));
    },
    playWaveClear() {
      const notes = [440, 554.37, 659.25, 880];
      notes.forEach((freq, i) => tone('triangle', freq, freq * 1.02, 0.13, 0.08, i * 0.065));
    },
    playBossAlarm() {
      tone('sawtooth', 220, 195, 0.22, 0.11, 0);
      tone('sawtooth', 220, 195, 0.22, 0.11, 0.28);
    },
    playPlayerHit() {
      tone('sawtooth', 210, 58, 0.32, 0.18);
      noiseBurst(0.28, 0.18, 620);
    },
    playGameOver() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((freq, i) => tone('sawtooth', freq, freq * 0.92, 0.24, 0.11, i * 0.14));
    },
  };
}
