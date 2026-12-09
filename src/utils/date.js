/** 本地时区当天 00:00。 */
export function startOfDay(date = new Date()) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/**
 * 在一起天数：起始日算第 1 天。
 * @param {string} isoDate YYYY-MM-DD
 * @param {Date} now
 */
export function daysTogether(isoDate, now = new Date()) {
  if (!isoDate) return 0;
  const start = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(start.getTime())) return 0;
  const diff = startOfDay(now).getTime() - startOfDay(start).getTime();
  return Math.max(0, Math.floor(diff / 86400000) + 1);
}

/** YYYY-MM-DD → YYYY.MM.DD */
export function formatDotDate(isoDate) {
  if (!isoDate) return '';
  return isoDate.replaceAll('-', '.');
}

/** 本地日期键，用于每日寄语和打卡。 */
export function todayKey(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** 稳定字符串哈希，同一天得到同一个值。 */
export function hashString(input) {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
