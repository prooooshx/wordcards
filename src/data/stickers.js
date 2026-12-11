/**
 * 内置表情包。使用内联 SVG，避免外部图片与版权问题。
 * 每个表情包都是静态字符串，不接收用户输入。
 */
const EYES = '<circle cx="46" cy="56" r="4.2" fill="#202027"/><circle cx="74" cy="56" r="4.2" fill="#202027"/>';
const CHEEKS = '<circle cx="37" cy="68" r="6" fill="#ff9fb0" opacity=".55"/><circle cx="83" cy="68" r="6" fill="#ff9fb0" opacity=".55"/>';

const STICKER_LIST = [
  {
    id: 'heart',
    label: '爱心',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="爱心">
        <path d="M60 101C33 82 17 65 17 46a24 24 0 0 1 43-14 24 24 0 0 1 43 14c0 19-16 36-43 55z" fill="#ff8fa3"/>
        <path d="M38 38c-5 2-8 7-8 12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".55"/>
      </svg>`
  },
  {
    id: 'star',
    label: '星星',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="星星">
        <path d="M60 14l13.6 28.6 31.4 4.3-23 21.9 5.7 31.2L60 85.4 32.3 100l5.7-31.2-23-21.9 31.4-4.3z" fill="#ffd166"/>
        ${EYES}${CHEEKS}
        <path d="M53 68c4 4 10 4 14 0" fill="none" stroke="#202027" stroke-width="4" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'moon',
    label: '月亮',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="月亮">
        <path d="M80 18a46 46 0 1 0 22 62A38 38 0 0 1 80 18z" fill="#ffe8a3"/>
        ${EYES}
        <path d="M52 70c5 3 11 3 16 0" fill="none" stroke="#202027" stroke-width="4" stroke-linecap="round"/>
        <circle cx="96" cy="28" r="4" fill="#ffe8a3"/><circle cx="104" cy="44" r="2.6" fill="#ffe8a3"/>
      </svg>`
  },
  {
    id: 'cloud',
    label: '云朵',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="云朵">
        <path d="M33 82a20 20 0 0 1-1-40 27 27 0 0 1 51-8 21 21 0 0 1 5 41z" fill="#9fd3ff"/>
        ${EYES}${CHEEKS}
        <path d="M53 68c4 3 10 3 14 0" fill="none" stroke="#202027" stroke-width="4" stroke-linecap="round"/>
        <path d="M42 96l-3 7M62 96l-3 7M82 96l-3 7" stroke="#9fd3ff" stroke-width="5" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'cat',
    label: '小猫',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="小猫">
        <path d="M25 50L30 20l24 14M95 50L90 20 66 34" fill="#f2b880" stroke="#f2b880" stroke-width="8" stroke-linejoin="round"/>
        <circle cx="60" cy="65" r="37" fill="#f6c998"/>
        ${EYES}${CHEEKS}
        <path d="M60 68l-4 5h8z" fill="#d97a7a"/>
        <path d="M52 79c4 4 12 4 16 0" fill="none" stroke="#202027" stroke-width="3.6" stroke-linecap="round"/>
        <path d="M27 66h14M79 66h14" stroke="#202027" stroke-width="3" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'bear',
    label: '小熊',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="小熊">
        <circle cx="32" cy="34" r="15" fill="#b98a63"/><circle cx="88" cy="34" r="15" fill="#b98a63"/>
        <circle cx="32" cy="34" r="8" fill="#e4b98f"/><circle cx="88" cy="34" r="8" fill="#e4b98f"/>
        <circle cx="60" cy="64" r="38" fill="#c99a70"/>
        <ellipse cx="60" cy="75" rx="20" ry="16" fill="#efcfae"/>
        ${EYES}
        <ellipse cx="60" cy="70" rx="5" ry="3.6" fill="#202027"/>
        <path d="M60 74v4M54 82c3 2 9 2 12 0" fill="none" stroke="#202027" stroke-width="3.4" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'flower',
    label: '小花',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="小花">
        <g fill="#ff9fb0">
          <circle cx="60" cy="28" r="15"/><circle cx="88" cy="47" r="15"/><circle cx="82" cy="80" r="15"/>
          <circle cx="38" cy="80" r="15"/><circle cx="32" cy="47" r="15"/>
        </g>
        <circle cx="60" cy="60" r="18" fill="#ffe08a"/>
        ${EYES}
        <path d="M54 66c3 3 9 3 12 0" fill="none" stroke="#202027" stroke-width="3.6" stroke-linecap="round"/>
      </svg>`
  },
  {
    id: 'sparkle',
    label: '闪亮',
    svg: `
      <svg viewBox="0 0 120 120" role="img" aria-label="闪亮">
        <path d="M60 16l9 25 25 9-25 9-9 25-9-25-25-9 25-9z" fill="#c9a7ff"/>
        <path d="M95 68l4.5 12 12 4.5-12 4.5L95 101l-4.5-12-12-4.5 12-4.5z" fill="#ffe08a"/>
        <path d="M28 74l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="#9fd3ff"/>
        <circle cx="53" cy="58" r="2.8" fill="#202027"/><circle cx="67" cy="58" r="2.8" fill="#202027"/>
        <path d="M55 66c3 2 7 2 10 0" fill="none" stroke="#202027" stroke-width="3.2" stroke-linecap="round"/>
      </svg>`
  }
];

export const STICKERS = STICKER_LIST;

const STICKER_MAP = new Map(STICKER_LIST.map((item) => [item.id, item]));

export function getSticker(id) {
  return STICKER_MAP.get(id)?.svg || STICKER_LIST[0].svg;
}

export function getStickerLabel(id) {
  return STICKER_MAP.get(id)?.label || '表情包';
}
