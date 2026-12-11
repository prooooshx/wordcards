import { icon } from './icons.js';
import { escapeHtml } from '../utils/html.js';

export function goBack(fallback = '#/home') {
  if (history.length > 1) history.back();
  else location.hash = fallback;
}

export function subpageHeader({ title, subtitle = '', back = '#/home', action = '' }) {
  return `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back data-fallback="${escapeHtml(back)}" aria-label="返回">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="subpage-title">
        <h1>${escapeHtml(title)}</h1>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
      </div>
      ${action || '<span class="icon-btn is-ghost" aria-hidden="true"></span>'}
    </header>
  `;
}

export function emptyBlock({
  iconName = 'sparkles',
  title,
  desc,
  actionLabel = '',
  action = ''
}) {
  return `
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon(iconName, { size: 26 })}</span>
      <p class="empty-title">${escapeHtml(title)}</p>
      <p class="empty-desc">${escapeHtml(desc)}</p>
      ${actionLabel && action
        ? `<button class="empty-action" type="button" data-${escapeHtml(action)}>${escapeHtml(actionLabel)}</button>`
        : ''}
    </div>
  `;
}

export function bindBack(el, fallback = '#/home') {
  el.addEventListener('click', (event) => {
    const button = event.target.closest('[data-back]');
    if (!button) return;
    goBack(button.dataset.fallback || fallback);
  });
}
