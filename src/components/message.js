import { icon } from './icons.js';
import { CARD_MODULES } from '../data/card-modules.js';
import { getSticker } from '../data/stickers.js';
import { escapeHtml } from '../utils/html.js';
import { formatClock } from '../utils/date.js';

const MODULE_NAMES = Object.fromEntries(
  CARD_MODULES.map((module) => [module.id, module.name])
);

function renderMeta(message, statusText) {
  return `
    <div class="msg-meta">
      <span>${formatClock(message.createdAt)}</span>
      ${statusText ? `<span class="msg-status">${escapeHtml(statusText)}</span>` : ''}
    </div>
  `;
}

function renderCard(message) {
  const label = message.meta?.tags?.[0] || MODULE_NAMES[message.module] || '字卡';
  return `
    <div class="msg-bubble is-card">
      <p class="msg-text">${escapeHtml(message.text)}</p>
      <div class="msg-card-foot">
        <span class="msg-card-heart" aria-hidden="true">${icon('heartFilled', { size: 13 })}</span>
        <span class="msg-module">${escapeHtml(label)}</span>
      </div>
    </div>
  `;
}

function renderImage(message) {
  return `
    <div class="msg-bubble is-media">
      <button class="msg-image" type="button" data-image="${escapeHtml(message.mediaId)}"
        aria-label="查看图片">
        <img class="msg-image-el" data-thumb="${escapeHtml(message.mediaId)}" alt="聊天图片">
      </button>
    </div>
  `;
}

function renderSticker(message) {
  return `
    <div class="msg-sticker" role="img" aria-label="表情包">
      ${getSticker(message.meta?.stickerId)}
    </div>
  `;
}

function renderRedpacket(message) {
  const amount = Number(message.meta?.amount);
  const note = message.meta?.note || message.text || '恭喜发财';
  return `
    <div class="msg-bubble is-special is-redpacket">
      <span class="msg-special-icon" aria-hidden="true">${icon('redpacket', { size: 22 })}</span>
      <span class="msg-special-copy">
        <strong>${escapeHtml(note)}</strong>
        <span>${Number.isFinite(amount) ? `¥${amount.toFixed(2)}` : '红包'}</span>
      </span>
    </div>
  `;
}

function renderGift(message) {
  const name = message.meta?.giftName || message.text || '礼物';
  return `
    <div class="msg-bubble is-special is-gift">
      <span class="msg-special-icon" aria-hidden="true">${icon('gift', { size: 22 })}</span>
      <span class="msg-special-copy">
        <strong>${escapeHtml(name)}</strong>
        <span>送给你</span>
      </span>
    </div>
  `;
}

function renderCenter(message, statusText) {
  const isPat = message.type === 'pat';
  const isReadNoReply = message.type === 'notice' && message.meta?.kind === 'readNoReply';
  const iconName = isPat ? 'hand' : isReadNoReply ? 'check' : '';

  return `
    <div class="msg-center-wrap">
      <div class="msg-center ${isReadNoReply ? 'is-status' : ''}">
        ${iconName
          ? `<span class="msg-center-icon" aria-hidden="true">${icon(iconName, { size: 14 })}</span>`
          : ''}
        <span>${escapeHtml(message.text || (isPat ? '拍了拍你' : ''))}</span>
      </div>
      ${statusText ? `<span class="msg-center-status">${escapeHtml(statusText)}</span>` : ''}
    </div>
  `;
}

/**
 * 渲染一条消息。
 * @param {object} message
 * @param {{contactAvatar?: string, statusText?: string}} options
 */
export function renderMessage(message, { contactAvatar = '', statusText = '' } = {}) {
  if (message.type === 'pat' || message.type === 'notice' || message.sender === 'system') {
    return renderCenter(message, statusText);
  }

  const isUser = message.sender === 'user';
  const senderClass = isUser ? 'is-user' : 'is-contact';

  let body = '';
  if (message.type === 'card') body = renderCard(message);
  else if (message.type === 'image') body = renderImage(message);
  else if (message.type === 'sticker') body = renderSticker(message);
  else if (message.type === 'redpacket') body = renderRedpacket(message);
  else if (message.type === 'gift') body = renderGift(message);
  else body = `<div class="msg-bubble"><p class="msg-text">${escapeHtml(message.text)}</p></div>`;

  return `
    <div class="msg-row ${senderClass}" data-msg-id="${escapeHtml(message.id)}">
      ${isUser ? '' : `<span class="msg-avatar">${contactAvatar}</span>`}
      <div class="msg-body">
        ${body}
        ${renderMeta(message, statusText)}
      </div>
    </div>
  `;
}
