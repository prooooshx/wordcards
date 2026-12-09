let active = null;

/**
 * 底部弹出面板。
 * body 只传入内部固定的 HTML，不接收用户输入内容。
 * onAction 返回 false 时保持面板打开（例如表单校验失败）。
 *
 * @param {{
 *   title?: string,
 *   body?: string,
 *   actionLabel?: string,
 *   cancelLabel?: string,
 *   danger?: boolean,
 *   onAction?: (ctx: { sheet: HTMLElement, close: () => void }) => unknown | Promise<unknown>,
 *   onCancel?: () => void
 * }} options
 */
export function showSheet({
  title = '',
  body = '',
  actionLabel = '知道了',
  cancelLabel = '',
  danger = false,
  onAction,
  onCancel
} = {}) {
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
      <div class="sheet-actions">
        <button class="sheet-cancel" type="button"></button>
        <button class="sheet-action" type="button"></button>
      </div>
    </div>
  `;

  const sheet = overlay.querySelector('.sheet');
  const bodyEl = overlay.querySelector('.sheet-body');
  const actionButton = overlay.querySelector('.sheet-action');
  const cancelButton = overlay.querySelector('.sheet-cancel');

  overlay.querySelector('.sheet-title').textContent = title;
  bodyEl.innerHTML = body;
  actionButton.textContent = actionLabel;
  actionButton.classList.toggle('is-danger', Boolean(danger));
  sheet.setAttribute('aria-label', title || '提示');

  if (cancelLabel) {
    cancelButton.textContent = cancelLabel;
  } else {
    cancelButton.remove();
  }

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

  cancelButton?.addEventListener('click', () => {
    onCancel?.();
    close();
  });

  actionButton.addEventListener('click', async () => {
    if (actionButton.disabled) return;
    actionButton.disabled = true;
    try {
      const result = await onAction?.({ sheet, close });
      if (result !== false) close();
    } catch (error) {
      console.error(error);
    } finally {
      if (actionButton.isConnected) actionButton.disabled = false;
    }
  });

  document.addEventListener('keydown', onKey);
  requestAnimationFrame(() => overlay.classList.add('is-open'));

  active = { overlay, close };
  return active;
}

export function closeSheet() {
  active?.close();
}
