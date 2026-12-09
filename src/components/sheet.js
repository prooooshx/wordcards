let active = null;

/**
 * 底部弹出面板。
 * body 只传入内部固定的 HTML，不接收用户输入内容。
 * @param {{title?: string, body?: string, actionLabel?: string, onAction?: () => void}} options
 */
export function showSheet({ title = '', body = '', actionLabel = '知道了', onAction } = {}) {
  if (active) active.close();

  const host = document.getElementById('sheet-host');
  if (!host) return null;

  const overlay = document.createElement('div');
  overlay.className = 'sheet-overlay';
  overlay.innerHTML = `
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-handle" aria-hidden="true"></div>
      <h2 class="sheet-title"></h2>
      <div class="sheet-body"></div>
      <button class="sheet-action" type="button"></button>
    </div>
  `;

  overlay.querySelector('.sheet-title').textContent = title;
  overlay.querySelector('.sheet-body').innerHTML = body;
  overlay.querySelector('.sheet-action').textContent = actionLabel;
  overlay.querySelector('.sheet').setAttribute('aria-label', title || '提示');

  host.replaceChildren(overlay);
  document.body.classList.add('sheet-open');

  const onKey = (event) => {
    if (event.key === 'Escape') close();
  };

  const close = () => {
    if (!overlay.isConnected) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('sheet-open');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => overlay.remove(), 260);
    if (active?.overlay === overlay) active = null;
  };

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) close();
  });

  overlay.querySelector('.sheet-action').addEventListener('click', () => {
    onAction?.();
    close();
  });

  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => overlay.classList.add('is-open'));

  active = { overlay, close };
  return active;
}

export function closeSheet() {
  active?.close();
}
