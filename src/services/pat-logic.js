/** 把 {name} 替换成联系人名字；没有占位符时原样返回。 */
export function renderPatText(template, contactName) {
  return String(template || '').replaceAll('{name}', String(contactName || 'TA'));
}

/**
 * 从拍一拍字卡中随机选一条，尽量避免和最近用过的重复。
 * @param {Array<{id:string, text:string, enabled?:boolean}>} cards
 */
export function pickPatCard(cards, { recentIds = [], random = Math.random } = {}) {
  const enabled = (Array.isArray(cards) ? cards : []).filter(
    (card) => card && card.enabled !== false && String(card.text || '').trim()
  );
  if (!enabled.length) return null;

  const recent = new Set(recentIds || []);
  let pool = enabled.filter((card) => !recent.has(card.id));
  if (!pool.length) pool = enabled;

  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index];
}
