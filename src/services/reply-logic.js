/**
 * 回复引擎的纯逻辑：不碰 DOM / IndexedDB，方便用 node:test 验证。
 */

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function randomInt(min, max, random = Math.random) {
  const low = Math.ceil(Math.min(min, max));
  const high = Math.floor(Math.max(min, max));
  return low + Math.floor(random() * (high - low + 1));
}

/** 延迟范围（秒）换算成毫秒，最大 300 秒。 */
export function computeDelayMs(reply = {}, random = Math.random) {
  const min = clamp(Number(reply.delayMin) || 0, 0, 300);
  const max = clamp(Number(reply.delayMax) || min, min, 300);
  return Math.round((min + random() * (max - min)) * 1000);
}

export function pickBurstCount(reply = {}, random = Math.random) {
  const min = clamp(Math.round(Number(reply.burstMin) || 1), 1, 9);
  const max = clamp(Math.round(Number(reply.burstMax) || min), min, 9);
  return randomInt(min, max, random);
}

export function shouldReadNoReply(reply = {}, random = Math.random) {
  const chance = clamp(Number(reply.readNoReplyChance) || 0, 0, 1);
  return random() < chance;
}

/**
 * 挑选回复字卡：优先避开最近用过的卡，再按偏好标签过滤。
 * @param {Array<{id:string, enabled:boolean, text:string, tags?:string[]}>} cards
 */
export function pickReplyCards(cards, {
  count = 1,
  recentIds = [],
  preferTag = null,
  random = Math.random
} = {}) {
  const enabled = (Array.isArray(cards) ? cards : []).filter(
    (card) => card && card.enabled !== false && String(card.text || '').trim()
  );

  if (!enabled.length || count <= 0) return [];

  const recent = new Set(recentIds || []);
  let pool = enabled.filter((card) => !recent.has(card.id));
  if (!pool.length) pool = enabled;

  if (preferTag) {
    const tagged = pool.filter((card) => card.tags?.includes(preferTag));
    if (tagged.length) pool = tagged;
  }

  const remaining = [...pool];
  const picks = [];
  while (remaining.length && picks.length < count) {
    const index = Math.floor(random() * remaining.length);
    picks.push(remaining.splice(index, 1)[0]);
  }
  return picks;
}

/**
 * 把 count 条补收消息分散到 [from, to] 内，返回升序时间戳。
 * 至少相隔 1 秒，避免同一毫秒排序不稳定。
 */
export function distributeTimes(count, from, to, random = Math.random) {
  const total = Math.max(1, Math.floor(count));
  let start = Number(from) || Date.now();
  let end = Number(to) || Date.now();
  if (end <= start) end = start + total * 1000;

  const span = end - start;
  const slot = span / (total + 1);
  const times = [];

  for (let index = 0; index < total; index += 1) {
    const base = start + slot * (index + 1);
    const jitter = (random() - 0.5) * slot * 0.5;
    times.push(Math.round(base + jitter));
  }

  times.sort((a, b) => a - b);
  for (let index = 1; index < times.length; index += 1) {
    if (times[index] <= times[index - 1]) times[index] = times[index - 1] + 1000;
  }

  return times.map((time) => clamp(time, start, end));
}

/** 离开超过 24 小时时只补 1～3 条，避免刷屏。 */
export function isLongAbsence(now, since, dueAt) {
  const reference = Math.min(Number(since) || now, Number(dueAt) || now);
  return now - reference > 24 * 60 * 60 * 1000;
}
