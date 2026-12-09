import { CARD_MODULES } from '../data/card-modules.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';

export function renderCards() {
  const el = document.createElement('section');
  el.className = 'view-page cards-page';

  el.innerHTML = `
    <header class="page-head">
      <h1>字卡库</h1>
      <p class="page-sub">不同功能使用独立的字卡库，梦角会从对应模块里随机选择。</p>
    </header>

    <section class="info-card">
      <span class="info-icon" aria-hidden="true">${icon('cards', { size: 21 })}</span>
      <div class="info-copy">
        <strong>系统字卡 + 自定义字卡</strong>
        <p>系统字卡可停用，自定义字卡可自由增删改；梦角使用时不分来源。</p>
      </div>
    </section>

    <div class="module-list" role="list">
      ${CARD_MODULES.map((module) => `
        <button class="module-row ${module.enabled ? '' : 'is-muted'}" type="button"
          role="listitem" data-module="${module.id}" data-enabled="${module.enabled}">
          <span class="module-icon" aria-hidden="true">${icon(module.icon, { size: 21 })}</span>
          <span class="module-copy">
            <span class="module-name">${module.name}</span>
            <span class="module-desc">${module.desc}</span>
          </span>
          ${module.enabled
            ? '<span class="module-count">0 张</span>'
            : '<span class="pill">预留</span>'}
          <span class="chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
        </button>
      `).join('')}
    </div>
  `;

  el.querySelectorAll('[data-module]').forEach((row) => {
    row.addEventListener('click', () => {
      if (row.dataset.enabled === 'true') {
        showToast('字卡管理将在下一阶段接入');
      } else {
        showToast('该模块将在后续版本启用');
      }
    });
  });

  return el;
}
