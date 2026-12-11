export const TAROT_POSITIONS = ['过去', '现在', '未来'];

/**
 * 从牌组中无放回抽牌，并随机决定正逆位。
 * @param {Array<object>} deck
 * @param {number} count
 * @param {() => number} random
 */
export function drawTarot(deck, count = 1, random = Math.random) {
  const pool = Array.isArray(deck) ? [...deck] : [];
  const total = Math.min(Math.max(1, Math.floor(count)), pool.length);
  const picks = [];

  while (picks.length < total) {
    const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
    picks.push(pool.splice(index, 1)[0]);
  }

  return picks.map((card, index) => ({
    ...card,
    reversed: random() < 0.35,
    position: total === TAROT_POSITIONS.length
      ? TAROT_POSITIONS[index]
      : '此刻'
  }));
}

export function tarotCardMeaning(card) {
  if (!card) return '';
  return card.reversed ? card.reversedMeaning : card.upright;
}
