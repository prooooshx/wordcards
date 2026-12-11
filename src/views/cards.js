import { CARD_MODULES } from '../data/card-modules.js';
import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { ensureSeed } from '../store/seed.js';
import { getFavoriteCardIds, toggleFavoriteCard } from '../store/favorites.js';
import {
  MAX_TEXT_LENGTH,
  createCustomCard,
  deleteCustomCard,
  getCardStats,
  getCardsByModule,
  setCardEnabled,
  updateCustomCard
} from '../store/repos.js';
import { escapeHtml } from '../utils/html.js';

const FILTERS = [
  { id: 'all', label: '全部' },
  { id: 'system', label: '系统' },
  { id: 'custom', label: '自定义' },
  { id: 'disabled', label: '已停用' }
];

export function renderCards({ segments = [] } = {}) {
  const el = document.createElement('section');
  el.className = 'view-page cards-page';
  const moduleId = segments[1] || null;

  if (moduleId) {
    const module = CARD_MODULES.find((item) => item.id === moduleId);
    if (!module) {
      renderNotFound(el);
    } else {
      renderModuleDetail(el, module);
    }
  } else {
    renderModuleList(el);
  }

  return el;
}

/* ------------------------------------------------------------------ */
/* Module list                                                         */
/* ------------------------------------------------------------------ */

function renderModuleList(el) {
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
          role="listitem" data-module="${module.id}">
          <span class="module-icon" aria-hidden="true">${icon(module.icon, { size: 21 })}</span>
          <span class="module-copy">
            <span class="module-name">${module.name}</span>
            <span class="module-desc">${module.desc}</span>
          </span>
          <span class="module-meta">
            ${module.enabled ? '' : '<span class="pill">预留</span>'}
            <span class="module-count" data-count="${module.id}">…</span>
          </span>
          <span class="chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
        </button>
      `).join('')}
    </div>
  `;

  el.querySelectorAll('[data-module]').forEach((row) => {
    row.addEventListener('click', () => {
      location.hash = `#/cards/${encodeURIComponent(row.dataset.module)}`;
    });
  });

  (async () => {
    try {
      await ensureSeed();
      const stats = await getCardStats();
      if (!el.isConnected) return;

      el.querySelectorAll('[data-count]').forEach((node) => {
        const stat = stats[node.dataset.count];
        node.textContent = `${stat?.total ?? 0} 张`;
      });
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.querySelectorAll('[data-count]').forEach((node) => {
        node.textContent = '—';
      });
      showToast('字卡库加载失败');
    }
  })();
}

/* ------------------------------------------------------------------ */
/* Module detail                                                       */
/* ------------------------------------------------------------------ */

function renderModuleDetail(el, module) {
  el.innerHTML = `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back aria-label="返回字卡库">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="subpage-title">
        <h1>${module.name}</h1>
        <p data-summary>加载中…</p>
      </div>
      <button class="icon-btn is-accent" type="button" data-add aria-label="添加字卡">
        ${icon('plus', { size: 22 })}
      </button>
    </header>

    ${module.enabled ? '' : '<p class="module-hint">该模块将在后续版本启用；现在录入的字卡会先保存在本地。</p>'}
    ${module.id === 'pat'
      ? '<p class="module-hint">每条内容是一句完整的拍一拍消息，用 {name} 代表对方名字。聊天中点「拍一拍」会随机选一条。</p>'
      : ''}

    <div class="search-bar">
      ${icon('search', { size: 18 })}
      <input type="search" data-search placeholder="搜索字卡或标签"
        autocomplete="off" autocapitalize="off" spellcheck="false">
    </div>

    <div class="filter-chips" role="group" aria-label="筛选字卡">
      ${FILTERS.map((filter) => `
        <button class="chip ${filter.id === 'all' ? 'is-active' : ''}" type="button"
          data-filter="${filter.id}" aria-pressed="${filter.id === 'all'}">${filter.label}</button>
      `).join('')}
    </div>

    <div class="card-list" data-list aria-live="polite">
      ${skeletonCards()}
    </div>
  `;

  const listEl = el.querySelector('[data-list]');
  const summaryEl = el.querySelector('[data-summary]');
  const searchEl = el.querySelector('[data-search]');

  let cards = [];
  let favoriteIds = new Set();
  let query = '';
  let filter = 'all';
  let loading = true;
  let loadError = null;

  const back = () => {
    location.hash = '#/cards';
  };

  el.querySelector('[data-back]').addEventListener('click', back);
  el.querySelector('[data-add]').addEventListener('click', () => openEditor(null));

  searchEl.addEventListener('input', () => {
    query = searchEl.value.trim().toLowerCase();
    renderList();
  });

  function setFilter(next) {
    filter = next;
    el.querySelectorAll('[data-filter]').forEach((item) => {
      const active = item.dataset.filter === filter;
      item.classList.toggle('is-active', active);
      item.setAttribute('aria-pressed', String(active));
    });
  }

  el.querySelectorAll('[data-filter]').forEach((chip) => {
    chip.addEventListener('click', () => {
      setFilter(chip.dataset.filter);
      renderList();
    });
  });

  listEl.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-edit], [data-delete], [data-toggle], [data-favorite], [data-add], [data-clear], [data-retry]');
    if (!target) return;

    if (target.dataset.retry !== undefined) {
      load();
      return;
    }

    if (target.dataset.add !== undefined) {
      openEditor(null);
      return;
    }

    if (target.dataset.clear !== undefined) {
      query = '';
      searchEl.value = '';
      setFilter('all');
      renderList();
      return;
    }

    const id = target.dataset.edit
      || target.dataset.delete
      || target.dataset.toggle
      || target.dataset.favorite;
    const card = cards.find((item) => item.id === id);
    if (!card) return;

    if (target.dataset.favorite) {
      target.disabled = true;
      try {
        const favored = await toggleFavoriteCard(card);
        if (favored) favoriteIds.add(card.id);
        else favoriteIds.delete(card.id);
        renderList();
        showToast(favored ? '已收藏' : '已取消收藏');
      } catch (error) {
        console.error(error);
        showToast(error.message || '操作失败');
        target.disabled = false;
      }
      return;
    }

    if (target.dataset.edit) {
      openEditor(card);
      return;
    }

    if (target.dataset.delete) {
      confirmDelete(card);
      return;
    }

    if (target.dataset.toggle) {
      target.disabled = true;
      try {
        const updated = await setCardEnabled(card.id, !card.enabled);
        cards = cards.map((item) => (item.id === updated.id ? updated : item));
        updateSummary();
        renderList();
        showToast(updated.enabled ? '已启用' : '已停用');
      } catch (error) {
        showToast(error.message || '操作失败');
        target.disabled = false;
      }
    }
  });

  function updateSummary() {
    const enabled = cards.filter((card) => card.enabled).length;
    summaryEl.textContent = `${cards.length} 张 · ${enabled} 张启用`;
  }

  function visibleCards() {
    return cards.filter((card) => {
      if (filter === 'system' && card.source !== 'system') return false;
      if (filter === 'custom' && card.source !== 'custom') return false;
      if (filter === 'disabled' && card.enabled) return false;
      if (!query) return true;
      const haystack = `${card.text} ${card.tags.join(' ')}`.toLowerCase();
      return haystack.includes(query);
    });
  }

  function renderList() {
    if (loading) return;

    if (loadError) {
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
          <p class="empty-title">字卡库加载失败</p>
          <p class="empty-desc">${escapeHtml(loadError.message || '请稍后重试')}</p>
          <button class="empty-action" type="button" data-retry>重试</button>
        </div>
      `;
      return;
    }

    if (!cards.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">${icon('cards', { size: 26 })}</span>
          <p class="empty-title">还没有字卡</p>
          <p class="empty-desc">先写一句 TA 可能会说的话。</p>
          <button class="empty-action" type="button" data-add>添加第一张</button>
        </div>
      `;
      return;
    }

    const filtered = visibleCards();
    if (!filtered.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">${icon('search', { size: 26 })}</span>
          <p class="empty-title">没有匹配的字卡</p>
          <p class="empty-desc">换个关键词，或清除筛选条件。</p>
          <button class="empty-action" type="button" data-clear>清除筛选</button>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map((card) => `
      <article class="word-card ${card.enabled ? '' : 'is-off'}" data-id="${card.id}">
        <p class="word-card-text">${escapeHtml(card.text)}</p>
        ${card.tags.length
          ? `<div class="word-card-tags">${card.tags.map((tag) => `<span class="tag">${escapeHtml(tag)}</span>`).join('')}</div>`
          : ''}
        <div class="word-card-foot">
          <span class="source-pill ${card.source}">
            ${card.source === 'system' ? `${icon('lock', { size: 12 })} 系统` : '自定义'}
          </span>
          <span class="spacer"></span>
          <button class="icon-btn-sm favorite-btn ${favoriteIds.has(card.id) ? 'is-fav' : ''}"
            type="button" data-favorite="${card.id}"
            aria-label="${favoriteIds.has(card.id) ? '取消收藏' : '收藏字卡'}">
            ${icon(favoriteIds.has(card.id) ? 'bookmarkFilled' : 'bookmark', { size: 16 })}
          </button>
          ${card.source === 'custom'
            ? `<button class="icon-btn-sm" type="button" data-edit="${card.id}" aria-label="编辑字卡">${icon('edit', { size: 16 })}</button>
               <button class="icon-btn-sm is-danger" type="button" data-delete="${card.id}" aria-label="删除字卡">${icon('trash', { size: 16 })}</button>`
            : ''}
          <button class="switch ${card.enabled ? 'is-on' : ''}" type="button" role="switch"
            aria-checked="${card.enabled}" data-toggle="${card.id}"
            aria-label="${card.enabled ? '停用字卡' : '启用字卡'}"></button>
        </div>
      </article>
    `).join('');
  }

  async function load() {
    loading = true;
    loadError = null;
    listEl.innerHTML = skeletonCards();

    try {
      await ensureSeed();
      [cards, favoriteIds] = await Promise.all([
        getCardsByModule(module.id),
        getFavoriteCardIds()
      ]);
      if (!el.isConnected) return;
      loading = false;
      updateSummary();
      renderList();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      loading = false;
      loadError = error;
      summaryEl.textContent = '加载失败';
      renderList();
    }
  }

  function openEditor(card) {
    const isEdit = Boolean(card);
    const body = `
      <div class="sheet-form">
        <label class="field">
          <span class="field-label">字卡内容</span>
          <textarea class="field-textarea" data-field="text" rows="4" maxlength="${MAX_TEXT_LENGTH}"
            placeholder="${module.id === 'pat' ? '例如：你轻轻拍了拍 {name} 的头' : '写一句 TA 会说的话…'}">${isEdit ? escapeHtml(card.text) : ''}</textarea>
        </label>
        <div class="field-row">
          <span class="field-label">标签</span>
          <span class="field-hint">用逗号分隔，最多 8 个</span>
        </div>
        <input class="field-input" data-field="tags" maxlength="80"
          placeholder="日常, 关心" value="${isEdit ? escapeHtml(card.tags.join(', ')) : ''}">
        <p class="form-error" data-error hidden></p>
      </div>
    `;

    showSheet({
      title: isEdit ? '编辑字卡' : '添加字卡',
      body,
      actionLabel: '保存',
      cancelLabel: '取消',
      onAction: async ({ sheet }) => {
        const textEl = sheet.querySelector('[data-field="text"]');
        const tagsEl = sheet.querySelector('[data-field="tags"]');
        const errorEl = sheet.querySelector('[data-error]');
        const text = textEl.value.trim();

        try {
          if (!text) throw new Error('字卡内容不能为空');
          if (text.length > MAX_TEXT_LENGTH) {
            throw new Error(`字卡内容最多 ${MAX_TEXT_LENGTH} 字`);
          }

          if (isEdit) {
            await updateCustomCard(card.id, { text, tags: tagsEl.value });
          } else {
            await createCustomCard({ module: module.id, text, tags: tagsEl.value });
            query = '';
            searchEl.value = '';
            setFilter('all');
          }

          await load();
          showToast(isEdit ? '已保存' : '已添加');
          return true;
        } catch (error) {
          errorEl.hidden = false;
          errorEl.textContent = error.message || '保存失败';
          textEl.focus();
          return false;
        }
      }
    });
  }

  function confirmDelete(card) {
    showSheet({
      title: '删除这张字卡？',
      body: `
        <p class="confirm-text">${escapeHtml(card.text)}</p>
        <p class="sheet-note">删除后无法恢复。</p>
      `,
      actionLabel: '删除',
      cancelLabel: '取消',
      danger: true,
      onAction: async () => {
        try {
          await deleteCustomCard(card.id);
          cards = cards.filter((item) => item.id !== card.id);
          updateSummary();
          renderList();
          showToast('已删除');
          return true;
        } catch (error) {
          showToast(error.message || '删除失败');
          return false;
        }
      }
    });
  }

  load();
}

function skeletonCards() {
  return Array.from({ length: 3 }, () => `
    <div class="skeleton-card" aria-hidden="true">
      <span class="skeleton-line w-80"></span>
      <span class="skeleton-line w-55"></span>
      <span class="skeleton-line w-30"></span>
    </div>
  `).join('');
}

function renderNotFound(el) {
  el.innerHTML = `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back aria-label="返回字卡库">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="subpage-title"><h1>字卡库</h1></div>
      <span class="icon-btn is-ghost" aria-hidden="true"></span>
    </header>
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('cards', { size: 26 })}</span>
      <p class="empty-title">找不到这个字卡模块</p>
      <p class="empty-desc">它可能已经被移除。</p>
      <button class="empty-action" type="button" data-back>返回字卡库</button>
    </div>
  `;

  el.querySelectorAll('[data-back]').forEach((button) => {
    button.addEventListener('click', () => {
      location.hash = '#/cards';
    });
  });
}
