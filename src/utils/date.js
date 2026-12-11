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

/** 时间戳/日期 → 本地日期键。 */
export function dayKey(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return todayKey(date);
}

/** HH:mm */
export function formatClock(timestamp) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 聊天日期分隔：今天 / 昨天 / 8月17日 / 2025年12月1日。 */
export function formatChatDate(timestamp, now = new Date()) {
  const date = new Date(timestamp);
  const key = dayKey(date);

  if (key === todayKey(now)) return '今天';

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === todayKey(yesterday)) return '昨天';

  const sameYear = date.getFullYear() === now.getFullYear();
  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`;
  return sameYear ? monthDay : `${date.getFullYear()}年${monthDay}`;
}

/** 联系人列表的最后消息时间。 */
export function formatRelativeTime(timestamp, now = new Date()) {
  const date = new Date(timestamp);
  const key = dayKey(date);

  if (key === todayKey(now)) return formatClock(timestamp);

  const yesterday = new Date(now);
  yesterday.setDate(yesterday.getDate() - 1);
  if (key === todayKey(yesterday)) return '昨天';

  const monthDay = `${date.getMonth() + 1}月${date.getDate()}日`;
  return date.getFullYear() === now.getFullYear()
    ? monthDay
    : `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()}`;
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
