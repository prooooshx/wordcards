import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { addEntry, deleteEntry, getEntries } from '../store/entries.js';
import { getActiveContact, applyContactActivity } from '../store/contacts.js';
import { addMessage } from '../store/messages.js';
import { getCardsByModule } from '../store/repos.js';
import { todayKey } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];

function dateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDate(iso) {
  const [year, month, day] = String(iso || '').split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function startOfDay(date) {
  const value = new Date(date);
  value.setHours(0, 0, 0, 0);
  return value;
}

function addDays(date, days) {
  const value = startOfDay(date);
  value.setDate(value.getDate() + days);
  return value;
}

function dayDiff(from, to) {
  return Math.round((startOfDay(to) - startOfDay(from)) / 86400000);
}

function anniversariesOn(date, anniversaries) {
  const key = dateKey(date);
  const monthDay = key.slice(5);
  return anniversaries.filter((item) => (
    item.repeat === 'yearly' ? item.date.slice(5) === monthDay : item.date === key
  ));
}

function cycleStats(periodStarts) {
  const dates = [...new Set(periodStarts.map((item) => item.date))].sort();
  if (!dates.length) return null;

  const intervals = [];
  for (let index = 1; index < dates.length; index += 1) {
    const diff = dayDiff(parseDate(dates[index - 1]), parseDate(dates[index]));
    if (diff >= 21 && diff <= 45) intervals.push(diff);
  }

  const cycleLength = intervals.length
    ? Math.round(intervals.reduce((sum, value) => sum + value, 0) / intervals.length)
    : 28;

  const latest = dates[dates.length - 1];
  const next = addDays(parseDate(latest), cycleLength);
  return { dates, latest, next, cycleLength };
}

function isInPredictedWindow(date, stats) {
  if (!stats) return false;
  const diff = dayDiff(stats.next, date);
  return diff >= 0 && diff <= 4;
}

export function renderCalendar() {
  const el = document.createElement('section');
  el.className = 'view-page calendar-page';
  el.innerHTML = subpageHeader({ title: '日历', subtitle: '加载中…', back: '#/home' });

  bindBack(el, '#/home');

  const now = new Date();
  let viewYear = now.getFullYear();
  let viewMonth = now.getMonth();
  let anniversaries = [];
  let periodStarts = [];
  let stats = null;

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;

    if (event.target.closest('[data-prev]')) {
      shiftMonth(-1);
      return;
    }
    if (event.target.closest('[data-next]')) {
      shiftMonth(1);
      return;
    }
    if (event.target.closest('[data-add]')) {
      openAnniversaryForm(todayKey());
      return;
    }
    if (event.target.closest('[data-today]')) {
      viewYear = now.getFullYear();
      viewMonth = now.getMonth();
      render();
      return;
    }
    if (event.target.closest('[data-period-care]')) {
      sendPeriodCare();
      return;
    }
    if (event.target.closest('[data-go-anniv]')) {
      location.hash = '#/anniversary';
      return;
    }

    const day = event.target.closest('[data-date]');
    if (day) openDay(day.dataset.date);
  });

  function shiftMonth(delta) {
    const next = new Date(viewYear, viewMonth + delta, 1);
    viewYear = next.getFullYear();
    viewMonth = next.getMonth();
    render();
  }

  function monthLabel() {
    return `${viewYear} 年 ${viewMonth + 1} 月`;
  }

  function render() {
    const today = todayKey();
    const first = new Date(viewYear, viewMonth, 1);
    const gridStart = addDays(first, -first.getDay());
    const cells = Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
    const periodSet = new Set(periodStarts.map((item) => item.date));

    const cellsHtml = cells.map((date) => {
      const key = dateKey(date);
      const otherMonth = date.getMonth() !== viewMonth;
      const isToday = key === today;
      const dayAnnivs = anniversariesOn(date, anniversaries);
      const isPeriod = periodSet.has(key);
      const predicted = isInPredictedWindow(date, stats);

      return `
        <button class="calendar-day ${otherMonth ? 'is-other' : ''} ${isToday ? 'is-today' : ''} ${isPeriod ? 'is-period' : ''} ${predicted ? 'is-predicted' : ''}"
          type="button" data-date="${key}" aria-label="${key}">
          <span>${date.getDate()}</span>
          <span class="calendar-dots">
            ${dayAnnivs.length ? '<i class="calendar-dot is-anniv"></i>' : ''}
            ${isPeriod ? '<i class="calendar-dot is-period"></i>' : ''}
          </span>
        </button>
      `;
    }).join('');

    const monthAnnivs = anniversaries
      .filter((item) => (
        item.repeat === 'yearly'
          ? Number(item.date.slice(5, 7)) === viewMonth + 1
          : item.date.startsWith(`${viewYear}-${String(viewMonth + 1).padStart(2, '0')}`)
      ))
      .sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5)));

    const periodLabel = stats
      ? `周期约 ${stats.cycleLength} 天 · 下次预计 ${stats.next.getFullYear()}.${String(stats.next.getMonth() + 1).padStart(2, '0')}.${String(stats.next.getDate()).padStart(2, '0')}`
      : '还没有记录经期';

    el.innerHTML = `
      ${subpageHeader({
        title: '日历',
        subtitle: periodLabel,
        back: '#/home',
        action: `<button class="icon-btn is-accent" type="button" data-add aria-label="添加纪念日">${icon('plus', { size: 22 })}</button>`
      })}

      <div class="calendar-bar">
        <button class="calendar-nav" type="button" data-prev aria-label="上个月">${icon('chevronLeft', { size: 18 })}</button>
        <button class="calendar-month" type="button" data-today aria-label="回到本月">${monthLabel()}</button>
        <button class="calendar-nav" type="button" data-next aria-label="下个月">${icon('chevronRight', { size: 18 })}</button>
      </div>

      <div class="calendar-weekdays">
        ${WEEKDAYS.map((day) => `<span>${day}</span>`).join('')}
      </div>

      <div class="calendar-grid">${cellsHtml}</div>

      <div class="calendar-legend">
        <span><i class="calendar-dot is-anniv"></i> 纪念日</span>
        <span><i class="calendar-dot is-period"></i> 经期开始</span>
        <span><i class="calendar-dot is-predicted"></i> 预计经期</span>
      </div>

      <section class="calendar-section">
        <div class="calendar-section-head">
          <span>本月纪念日</span>
          <button class="calendar-link" type="button" data-go-anniv>全部纪念日</button>
        </div>
        ${monthAnnivs.length
          ? `<div class="calendar-anniv-list">${monthAnnivs.map((item) => `
              <div class="calendar-anniv-row">
                <span>${escapeHtml(item.date.slice(5).replace('-', '/'))}</span>
                <strong>${escapeHtml(item.title)}</strong>
              </div>
            `).join('')}</div>`
          : '<p class="calendar-empty">这个月还没有纪念日，点右上角 + 添加。</p>'}
      </section>

      <section class="calendar-care">
        <div class="calendar-care-copy">
          <strong>经期关心</strong>
          <span>${stats ? '从「经期关心」字卡里挑一句发给当前联系人。' : '先点任意日期，标记经期开始。'}</span>
        </div>
        <button class="calendar-care-btn" type="button" data-period-care>发一句关心</button>
      </section>
    `;
  }

  function openDay(key) {
    const date = parseDate(key);
    const dayAnnivs = anniversariesOn(date, anniversaries);
    const isPeriod = periodStarts.some((item) => item.date === key);
    const label = `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日`;

    const sheet = showSheet({
      title: label,
      body: `
        ${dayAnnivs.length
          ? `<div class="calendar-anniv-list">${dayAnnivs.map((item) => `
              <div class="calendar-anniv-row">
                <span>${item.repeat === 'yearly' ? '每年' : '一次'}</span>
                <strong>${escapeHtml(item.title)}</strong>
              </div>
            `).join('')}</div>`
          : '<p class="sheet-note">这一天还没有记录。</p>'}
        <div class="sheet-day-actions">
          <button class="sheet-day-action" type="button" data-add-anniv>添加纪念日</button>
          <button class="sheet-day-action ${isPeriod ? 'is-danger' : ''}" type="button" data-toggle-period>
            ${isPeriod ? '取消经期开始标记' : '标记为经期开始'}
          </button>
        </div>
      `,
      actionLabel: '关闭'
    });

    if (!sheet) return;

    sheet.overlay.querySelector('[data-add-anniv]')?.addEventListener('click', () => {
      sheet.close();
      openAnniversaryForm(key);
    });

    sheet.overlay.querySelector('[data-toggle-period]')?.addEventListener('click', async () => {
      sheet.close();
      try {
        if (isPeriod) {
          const entry = periodStarts.find((item) => item.date === key);
          if (entry) await deleteEntry(entry.id);
          showToast('已取消经期标记');
        } else {
          await addEntry('period', { date: key });
          showToast('已标记经期开始');
        }
        await load();
      } catch (error) {
        console.error(error);
        showToast(error.message || '操作失败');
      }
    });
  }

  function openAnniversaryForm(defaultDate) {
    const sheet = showSheet({
      title: '添加纪念日',
      body: `
        <div class="sheet-form">
          <label class="field">
            <span class="field-label">名称</span>
            <input class="field-input" data-field="title" maxlength="30" placeholder="例如：第一次见面">
          </label>
          <label class="field">
            <span class="field-label">日期</span>
            <input class="field-input" type="date" data-field="date" value="${defaultDate}">
          </label>
          <div class="field-row">
            <span class="field-label">每年重复</span>
            <button class="switch is-on" type="button" role="switch" data-repeat-toggle
              aria-checked="true"></button>
          </div>
          <p class="form-error" data-error hidden></p>
        </div>
      `,
      actionLabel: '保存',
      cancelLabel: '取消',
      onAction: async ({ sheet: sheetEl }) => {
        const title = sheetEl.querySelector('[data-field="title"]').value.trim();
        const date = sheetEl.querySelector('[data-field="date"]').value;
        const errorEl = sheetEl.querySelector('[data-error]');
        const toggle = sheetEl.querySelector('[data-repeat-toggle]');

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

        try {
          await addEntry('anniversary', {
            title,
            date,
            repeat: toggle.classList.contains('is-on') ? 'yearly' : 'once'
          });
          await load();
          showToast('纪念日已添加');
          return true;
        } catch (error) {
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
  }

  async function sendPeriodCare() {
    const contact = await getActiveContact();
    if (!contact) {
      showToast('先创建一个联系人');
      location.hash = '#/settings/contact/new';
      return;
    }

    try {
      const cards = (await getCardsByModule('period')).filter((card) => card.enabled && card.text);
      if (!cards.length) {
        showToast('「经期关心」字卡库还没有可用内容');
        return;
      }
      const card = cards[Math.floor(Math.random() * cards.length)];
      const nowTs = Date.now();
      await addMessage(contact.id, {
        sender: 'contact',
        type: 'card',
        text: card.text,
        cardId: card.id,
        module: card.module,
        status: 'sent'
      });
      await applyContactActivity(contact.id, {
        lastMessageAt: nowTs,
        unreadDelta: 1
      });
      showToast(`已把经期关心发给 ${contact.name}`);
    } catch (error) {
      console.error(error);
      showToast(error.message || '发送失败');
    }
  }

  async function load() {
    try {
      const [annivs, periods] = await Promise.all([
        getEntries('anniversary'),
        getEntries('period')
      ]);
      anniversaries = annivs;
      periodStarts = periods;
      stats = cycleStats(periodStarts);
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '日历', back: '#/home' })}${emptyBlock({
        iconName: 'database',
        title: '日历加载失败',
        desc: error.message || '请稍后重试',
        actionLabel: '重试',
        action: 'retry'
      })}`;
      el.querySelector('[data-retry]')?.addEventListener('click', load);
    }
  }

  load();
  return el;
}

export { cycleStats, isInPredictedWindow };
