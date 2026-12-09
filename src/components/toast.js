let hideTimer = null;

/**
 * 轻提示。只接收纯文本，避免把用户内容当 HTML 插入。
 * @param {string} message
 * @param {number} duration
 */
export function showToast(message, duration = 1800) {
  const host = document.getElementById('toast-host');
  if (!host) return;

  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  host.replaceChildren(el);

  requestAnimationFrame(() => el.classList.add('is-show'));

  clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    el.classList.remove('is-show');
    setTimeout(() => el.remove(), 220);
  }, duration);
}
