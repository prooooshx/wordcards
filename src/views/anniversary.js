import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { addEntry, deleteEntry, getEntries, updateEntry } from '../store/entries.js';
import { todayKey } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

function parseDate(iso) {
  const [year, month, day] = String(iso || '').split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function startOfDay(date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function nextOccurrence(item, now = new Date()) {
  const base = parseDate(item.date);
  if (item.repeat === 'yearly') {
    const today = startOfDay(now);
    let next = new Date(today.getFullYear(), base.getMonth(), base.getDate());
    if (next < today) {
      next = new Date(today.getFullYear() + 1, base.getMonth(), base.getDate());
    }
    return next;
  }
  return base;
}

function dayDiff(from, to) {
  return Math.round((startOfDay(to) - startOfDay(from)) / 86400000);
}

function daysLabel(item, now = new Date()) {
  const next = nextOccurrence(item, now);
  const diff = dayDiff(now, next);
  if (diff === 0) return '就是今天';
  if (diff > 0) return `还有 ${diff} 天`;
  return `已过去 ${Math.abs(diff)} 天`;
}

function row(item, now) {
  return `
    <button class="anniv-row" type="button" data-anniv="${escapeHtml(item.id)}">
      <span class="anniv-date">
        <strong>${escapeHtml(item.date.slice(5).replace('-', '/'))}</strong>
        <span>${escapeHtml(item.date.slice(0, 4))}</span>
      </span>
      <span class="anniv-copy">
        <span class="anniv-title-row">
          <span class="anniv-title">${escapeHtml(item.title)}</span>
          <span class="anniv-days ${dayDiff(now, nextOccurrence(item, now)) === 0 ? 'is-today' : ''}">
            ${escapeHtml(daysLabel(item, now))}
          </span>
        </span>
        <span class="anniv-sub">
          ${item.repeat === 'yearly' ? '每年重复' : '仅此一次'}${item.note ? ` · ${escapeHtml(item.note)}` : ''}
        </span>
      </span>
      <span class="row-chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
    </button>
  `;
}

export function renderAnniversary() {
  const el = document.createElement('section');
  el.className = 'view-page anniv-page';
  el.innerHTML = subpageHeader({ title: '纪念日', subtitle: '加载中…', back: '#/home' });

  bindBack(el, '#/home');
  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-add]')) {
      openEditor(null);
      return;
    }
    const target = event.target.closest('[data-anniv]');
    if (target) {
      const id = target.dataset.anniv;
      if (id) openEditor(items.find((item) => item.id === id) || null);
    }
  });

  let items = [];

  function render() {
    const now = new Date();
    const sorted = [...items].sort(
      (a, b) => nextOccurrence(a, now) - nextOccurrence(b, now)
    );

    el.innerHTML = `
      ${subpageHeader({
        title: '纪念日',
        subtitle: `${items.length} 个纪念日`,
        back: '#/home',
        action: `<button class="icon-btn is-accent" type="button" data-add aria-label="添加纪念日">${icon('plus', { size: 22 })}</button>`
      })}
      ${sorted.length
        ? `<div class="anniv-list">${sorted.map((item) => row(item, now)).join('')}</div>`
        : emptyBlock({
          iconName: 'heart',
          title: '还没有纪念日',
          desc: '记下在一起的开始、第一次见面，或者任何一个想记住的日子。',
          actionLabel: '添加第一个纪念日',
          action: 'add'
        })}
    `;
  }

  async function load() {
    try {
      items = await getEntries('anniversary');
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '纪念日', back: '#/home' })}${emptyBlock({
        iconName: 'database',
        title: '纪念日加载失败',
        desc: error.message || '请稍后重试',
        actionLabel: '重试',
        action: 'retry'
      })}`;
      bindBack(el, '#/home');
      el.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  function openEditor(item) {
    const editing = Boolean(item);
    const body = `
      <div class="sheet-form">
        <label class="field">
          <span class="field-label">名称</span>
          <input class="field-input" data-field="title" maxlength="30"
            placeholder="例如：在一起的第一天" value="${editing ? escapeHtml(item.title) : ''}">
        </label>
        <label class="field">
          <span class="field-label">日期</span>
          <input class="field-input" type="date" data-field="date"
            value="${editing ? escapeHtml(item.date) : todayKey()}">
        </label>
        <div class="field-row">
          <span class="field-label">每年重复</span>
          <button class="switch ${!editing || item.repeat === 'yearly' ? 'is-on' : ''}"
            type="button" role="switch" data-repeat-toggle
            aria-checked="${!editing || item.repeat === 'yearly'}"></button>
        </div>
        <label class="field">
          <span class="field-label">备注（可选）</span>
          <textarea class="field-textarea" data-field="note" rows="3" maxlength="200"
            placeholder="想记住的细节…">${editing ? escapeHtml(item.note || '') : ''}</textarea>
        </label>
        ${editing ? '<button class="sheet-delete-link" type="button" data-delete>删除这个纪念日</button>' : ''}
        <p class="form-error" data-error hidden></p>
      </div>
    `;

    const sheet = showSheet({
      title: editing ? '编辑纪念日' : '添加纪念日',
      body,
      actionLabel: '保存',
      cancelLabel: '取消',
      onAction: async ({ sheet: sheetEl }) => {
        const title = sheetEl.querySelector('[data-field="title"]').value.trim();
        const date = sheetEl.querySelector('[data-field="date"]').value;
        const note = sheetEl.querySelector('[data-field="note"]').value.trim();
        const toggle = sheetEl.querySelector('[data-repeat-toggle]');
        const errorEl = sheetEl.querySelector('[data-error]');

        if (!title) {
          errorEl.hidden = false;
          errorEl.textContent = '请填写纪念日名称';
          return false;
        }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
          errorEl.hidden = false;
          errorEl.textContent = '请选择日期';
          return false;
        }

        const payload = {
          title,
          date,
          note,
          repeat: toggle.classList.contains('is-on') ? 'yearly' : 'once'
        };

        try {
          if (editing) await updateEntry(item.id, payload);
          else await addEntry('anniversary', payload);
          await load();
          showToast(editing ? '已保存' : '纪念日已添加');
          return true;
        } catch (error) {
          console.error(error);
          errorEl.hidden = false;
          errorEl.textContent = error.message || '保存失败';
          return false;
        }
      }
    });

    if (!sheet) return;

    const toggle = sheet.overlay.querySelector('[data-repeat-toggle]');
    toggle?.addEventListener('click', () => {
      const on = toggle.classList.toggle('is-on');
      toggle.setAttribute('aria-checked', String(on));
    });

    sheet.overlay.querySelector('[data-delete]')?.addEventListener('click', () => {
      sheet.close();
      showSheet({
        title: '删除这个纪念日？',
        body: `<p class="confirm-text">${escapeHtml(item.title)}</p><p class="sheet-note">删除后无法恢复。</p>`,
        actionLabel: '删除',
        cancelLabel: '取消',
        danger: true,
        onAction: async () => {
          try {
            await deleteEntry(item.id);
            await load();
            showToast('已删除');
            return true;
          } catch (error) {
            showToast(error.message || '删除失败');
            return false;
          }
        }
      });
    });
  }

  load();
  return el;
}

export { daysLabel, nextOccurrence };
