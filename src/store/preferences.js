import { getMeta, setMeta } from './repos.js';

const DEFAULT_SOUND = {
  enabled: true,
  volume: 0.7
};

export function normalizeSoundSettings(value) {
  return {
    enabled: value?.enabled !== false,
    volume: Number.isFinite(Number(value?.volume))
      ? Math.min(1, Math.max(0, Number(value.volume)))
      : DEFAULT_SOUND.volume
  };
}

export async function getSoundSettings() {
  return normalizeSoundSettings(await getMeta('sound'));
}

export async function saveSoundSettings(value) {
  const settings = normalizeSoundSettings(value);
  await setMeta('sound', settings);
  return settings;
}

export async function getLastExportAt() {
  const value = Number(await getMeta('lastExportAt'));
  return Number.isFinite(value) && value > 0 ? value : null;
}

export async function setLastExportAt(timestamp = Date.now()) {
  await setMeta('lastExportAt', timestamp);
  return timestamp;
}

export { DEFAULT_SOUND };
