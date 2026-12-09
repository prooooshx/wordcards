import { getMeta, setMeta } from './repos.js';
import { todayKey } from '../utils/date.js';

const KEY = 'checkins';

export async function getCheckins() {
  const value = await getMeta(KEY);
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

export async function getCheckinState(date = todayKey()) {
  const dates = await getCheckins();
  return {
    checked: dates.includes(date),
    count: dates.length,
    dates
  };
}

/** 切换今天（或指定日期）的打卡，返回最新状态。 */
export async function toggleCheckin(date = todayKey()) {
  const dates = await getCheckins();
  const checked = dates.includes(date);
  const next = checked
    ? dates.filter((item) => item !== date)
    : [...dates, date].sort();

  await setMeta(KEY, next);

  return {
    checked: !checked,
    count: next.length,
    dates: next
  };
}
