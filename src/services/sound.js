import { getMeta } from '../store/repos.js';

let context = null;
let settingsCache = null;

async function getSoundSettings() {
  if (settingsCache) return settingsCache;
  try {
    const value = await getMeta('sound');
    settingsCache = {
      enabled: value?.enabled !== false,
      volume: Number.isFinite(value?.volume) ? value.volume : 0.7
    };
  } catch {
    settingsCache = { enabled: true, volume: 0.7 };
  }
  return settingsCache;
}

/** 必须在用户手势中调用一次，iOS 才允许后续播放。 */
export function unlockSound() {
  const ctx = ensureContext();
  if (ctx?.state === 'suspended') ctx.resume().catch(() => {});
}

function ensureContext() {
  if (typeof window === 'undefined') return null;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return null;

  if (!context) {
    try {
      context = new AudioContextClass();
    } catch {
      return null;
    }
  }
  return context;
}

function tone(ctx, { frequency, start, duration, type = 'sine', volume }) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();

  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

async function play(notes) {
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

  const settings = await getSoundSettings();
  if (!settings.enabled) return;

  const ctx = ensureContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    try {
      await ctx.resume();
    } catch {
      return;
    }
  }

  const volume = Math.max(0.05, Math.min(1, settings.volume)) * 0.05;
  const now = ctx.currentTime + 0.01;
  for (const note of notes) {
    tone(ctx, {
      frequency: note.frequency,
      start: now + note.offset,
      duration: note.duration,
      type: note.type,
      volume
    });
  }
}

/** 发送消息：短促上行。 */
export function playSend() {
  return play([
    { frequency: 640, offset: 0, duration: 0.07, type: 'sine' },
    { frequency: 880, offset: 0.055, duration: 0.08, type: 'sine' }
  ]);
}

/** 收到消息：轻柔双音。 */
export function playReceive() {
  return play([
    { frequency: 520, offset: 0, duration: 0.11, type: 'sine' },
    { frequency: 690, offset: 0.11, duration: 0.13, type: 'sine' }
  ]);
}

/** 设置页修改音效后清空缓存。 */
export function clearSoundCache() {
  settingsCache = null;
}
