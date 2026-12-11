export const LETTER_MIN_CARDS = 10;
export const LETTER_MAX_CARDS = 30;
export const LETTER_DELAY_MIN_SECONDS = 10;
export const LETTER_DELAY_MAX_SECONDS = 45;

/** 按可用字卡数决定一封信使用多少张，尽量落在 10～30 张。 */
export function pickLetterCardCount(available, random = Math.random) {
  const max = Math.min(LETTER_MAX_CARDS, Math.max(0, Math.floor(available)));
  if (max <= 0) return 0;

  const min = Math.min(LETTER_MIN_CARDS, max);
  return Math.min(max, min + Math.floor(random() * (max - min + 1)));
}

/** 无放回抽取，保证一封信里字卡不重复。 */
export function pickLetterCards(cards, count, random = Math.random) {
  const pool = (Array.isArray(cards) ? cards : []).filter(
    (card) => card && card.enabled !== false && String(card.text || '').trim()
  );
  const remaining = [...pool];
  const picks = [];

  while (remaining.length && picks.length < count) {
    const index = Math.min(
      remaining.length - 1,
      Math.floor(random() * remaining.length)
    );
    picks.push(remaining.splice(index, 1)[0]);
  }

  return picks;
}

/** 用户寄信后，梦角回信前的等待时间（10～45 秒）。 */
export function computeLetterDelayMs(random = Math.random) {
  const seconds = LETTER_DELAY_MIN_SECONDS
    + random() * (LETTER_DELAY_MAX_SECONDS - LETTER_DELAY_MIN_SECONDS);
  return Math.round(seconds * 1000);
}

export function letterPreview(letter, maxLength = 80) {
  if (!letter) return '';
  const text = String(letter.text || '').trim();
  if (text) return text.replace(/\s+/g, ' ').slice(0, maxLength);

  const cards = Array.isArray(letter.cards) ? letter.cards : [];
  return cards
    .slice(0, 2)
    .map((card) => String(card.text || '').trim())
    .filter(Boolean)
    .join(' · ')
    .slice(0, maxLength);
}

export function letterCardTexts(letter) {
  const cards = Array.isArray(letter?.cards) ? letter.cards : [];
  return cards.map((card) => String(card.text || '').trim()).filter(Boolean);
}
