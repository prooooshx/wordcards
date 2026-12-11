import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { avatarContent } from '../components/avatar.js';
import {
  applyLetterActivity,
  getActiveContact,
  getContact,
  getContacts
} from '../store/contacts.js';
import {
  addLetter,
  getAllLetters,
  getLetter,
  letterPreview,
  markLetterRead
} from '../store/letters.js';
import { scheduleLetterReply, subscribeLetterEvents } from '../services/letter-engine.js';
import { letterCardTexts } from '../services/letter-logic.js';
import { escapeHtml } from '../utils/html.js';
import { formatChatDate, formatClock, formatRelativeTime } from '../utils/date.js';

function goBack(fallback = '#/mail') {
  if (history.length > 1) history.back();
  else location.hash = fallback;
}

function header({ title, subtitle = '', back = '#/home', action = '' }) {
  return `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back data-fallback="${back}" aria-label="返回">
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

function loadingPage(title, subtitle = '') {
  return `
    ${header({ title, subtitle, back: '#/home' })}
    <div class="skeleton-card">
      <span class="skeleton-line w-55"></span>
      <span class="skeleton-line w-80"></span>
      <span class="skeleton-line w-30"></span>
    </div>
  `;
}

function emptyState({ title, desc, actionLabel, action }) {
  return `
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('mail', { size: 26 })}</span>
      <p class="empty-title">${escapeHtml(title)}</p>
      <p class="empty-desc">${escapeHtml(desc)}</p>
      ${actionLabel ? `<button class="empty-action" type="button" data-${action}>${escapeHtml(actionLabel)}</button>` : ''}
    </div>
  `;
}

export function renderMail({ segments = [] } = {}) {
  const sub = segments[1] || '';

  if (sub === 'compose') return renderCompose(segments[2]);
  if (sub === 'view') return renderLetterDetail(segments[2]);
  return renderMailbox();
}

/* ------------------------------------------------------------------ */
/* Mailbox                                                             */
/* ------------------------------------------------------------------ */

function renderMailbox() {
  const el = document.createElement('section');
  el.className = 'view-page mail-page';
  el.innerHTML = loadingPage('信箱', '加载中…');

  let activeTab = 'in';
  let letters = [];
  let contacts = [];
  let avatars = new Map();
  let loaded = false;
  let unsubscribe = null;

  el.__cleanup = () => unsubscribe?.();

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) {
      goBack('#/home');
      return;
    }

    const tab = event.target.closest('[data-mail-tab]');
    if (tab) {
      activeTab = tab.dataset.mailTab;
      renderList();
      return;
    }

    if (event.target.closest('[data-compose]')) {
      openCompose();
      return;
    }

    const row = event.target.closest('[data-letter]');
    if (row) {
      location.hash = `#/mail/view/${encodeURIComponent(row.dataset.letter)}`;
    }
  });

  async function openCompose() {
    const contact = await getActiveContact();
    if (!contact) {
      showToast('先创建一个联系人');
      location.hash = '#/settings/contact/new';
      return;
    }
    location.hash = `#/mail/compose/${encodeURIComponent(contact.id)}`;
  }

  function unreadCount() {
    return letters.filter((letter) => letter.direction === 'in' && !letter.readAt).length;
  }

  function renderFrame() {
    const incoming = letters.filter((letter) => letter.direction === 'in').length;
    const unread = unreadCount();

    el.innerHTML = `
      ${header({
        title: '信箱',
        subtitle: `${incoming} 封来信 · ${unread} 未读`,
        back: '#/home',
        action: `<button class="icon-btn is-accent" type="button" data-compose aria-label="写一封信">${icon('edit', { size: 20 })}</button>`
      })}

      <div class="mail-tabs" role="tablist" aria-label="信箱分类">
        <button class="mail-tab ${activeTab === 'in' ? 'is-active' : ''}" type="button"
          role="tab" aria-selected="${activeTab === 'in'}" data-mail-tab="in">
          收件 ${unread ? `<span class="mail-count">${unread}</span>` : ''}
        </button>
        <button class="mail-tab ${activeTab === 'out' ? 'is-active' : ''}" type="button"
          role="tab" aria-selected="${activeTab === 'out'}" data-mail-tab="out">
          寄件
        </button>
      </div>

      <div class="mail-list" data-mail-list></div>
    `;

    renderList();
  }

  function renderList() {
    const listEl = el.querySelector('[data-mail-list]');
    if (!listEl || !loaded) return;

    const filtered = letters.filter((letter) => letter.direction === activeTab);
    if (!filtered.length) {
      const incoming = activeTab === 'in';
      listEl.innerHTML = emptyState({
        title: incoming ? '还没有来信' : '还没有寄出的信',
        desc: incoming
          ? '写一封信寄给 TA，TA 会从「信件」字卡里挑一些话回给你。'
          : '写下的信会保存在这里，也能收到 TA 的回信。',
        actionLabel: '写一封信',
        action: 'compose'
      });
      return;
    }

    listEl.innerHTML = filtered.map((letter) => {
      const contact = contacts.find((item) => item.id === letter.contactId);
      const name = contact?.name || '联系人';
      const unread = letter.direction === 'in' && !letter.readAt;
      const count = letter.cards?.length || 0;

      return `
        <button class="mail-row ${unread ? 'is-unread' : ''}" type="button"
          data-letter="${escapeHtml(letter.id)}">
          <span class="mail-avatar avatar avatar-sm">${avatars.get(letter.contactId) || ''}</span>
          <span class="mail-copy">
            <span class="mail-title-row">
              <span class="mail-name">${escapeHtml(name)}</span>
              <span class="mail-time">${escapeHtml(formatRelativeTime(letter.createdAt))}</span>
            </span>
            <span class="mail-preview">
              ${unread ? '<span class="mail-dot" aria-label="未读"></span>' : ''}
              <span class="mail-preview-text">${escapeHtml(letterPreview(letter))}</span>
            </span>
            <span class="mail-meta">
              ${letter.direction === 'in' ? '来信' : '寄出'}${count ? ` · ${count} 张字卡` : ''}
            </span>
          </span>
          <span class="row-chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
        </button>
      `;
    }).join('');
  }

  async function load({ silent = false } = {}) {
    if (!silent && !loaded) el.innerHTML = loadingPage('信箱', '加载中…');
    try {
      const [allLetters, allContacts] = await Promise.all([
        getAllLetters(),
        getContacts()
      ]);
      const avatarPairs = await Promise.all(
        allContacts.map(async (contact) => [
          contact.id,
          await avatarContent(contact.avatarMediaId, { alt: contact.name })
        ])
      );
      if (!el.isConnected) return;

      letters = allLetters;
      contacts = allContacts;
      avatars = new Map(avatarPairs);
      loaded = true;
      renderFrame();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `
        ${header({ title: '信箱', back: '#/home' })}
        ${emptyState({
          title: '信箱加载失败',
          desc: error.message || '请稍后重试',
          actionLabel: '重试',
          action: 'retry'
        })}
      `;
      el.querySelector('[data-retry]')?.addEventListener('click', () => load());
    }
  }

  unsubscribe = subscribeLetterEvents((event) => {
    if (event.type === 'letter') load({ silent: true });
  });

  load();
  return el;
}

/* ------------------------------------------------------------------ */
/* Letter detail                                                       */
/* ------------------------------------------------------------------ */

function renderLetterDetail(letterId) {
  const el = document.createElement('section');
  el.className = 'view-page mail-page';
  el.innerHTML = loadingPage('信件', '加载中…');

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) {
      location.hash = '#/mail';
      return;
    }
    const reply = event.target.closest('[data-reply]');
    if (reply) {
      location.hash = `#/mail/compose/${encodeURIComponent(reply.dataset.reply)}`;
    }
  });

  (async () => {
    try {
      if (!letterId) throw new Error('找不到这封信');
      const letter = await getLetter(letterId);
      if (!letter) throw new Error('找不到这封信');

      const contact = await getContact(letter.contactId);
      if (!contact) throw new Error('联系人已删除');

      const avatar = await avatarContent(contact.avatarMediaId, { alt: contact.name });
      if (!el.isConnected) return;

      const incoming = letter.direction === 'in';
      const wasUnread = incoming && !letter.readAt;
      const cards = letterCardTexts(letter);
      const paragraphs = String(letter.text || '')
        .split(/\n+/)
        .map((line) => line.trim())
        .filter(Boolean);

      el.innerHTML = `
        ${header({
          title: incoming ? '来信' : '寄出的信',
          subtitle: `${formatChatDate(letter.createdAt)} ${formatClock(letter.createdAt)}`,
          back: '#/mail',
          action: incoming
            ? `<button class="icon-btn" type="button" data-reply="${escapeHtml(contact.id)}" aria-label="回信">${icon('edit', { size: 20 })}</button>`
            : '<span class="icon-btn is-ghost" aria-hidden="true"></span>'
        })}

        <article class="letter-paper">
          <header class="letter-head">
            <span class="avatar avatar-sm">${avatar}</span>
            <div class="letter-head-copy">
              <strong>${escapeHtml(incoming ? contact.name : `寄给 ${contact.name}`)}</strong>
              <span>${cards.length ? `${cards.length} 张字卡组成` : incoming ? '手写的信' : '你写的信'}</span>
            </div>
          </header>

          <div class="letter-body">
            ${cards.length
              ? cards.map((text) => `<p class="letter-line">${escapeHtml(text)}</p>`).join('')
              : paragraphs.map((line) => `<p class="letter-line">${escapeHtml(line)}</p>`).join('')
                || '<p class="letter-line is-muted">这封信没有内容。</p>'}
          </div>

          <footer class="letter-sign">
            <span>${escapeHtml(incoming ? contact.name : '我')}</span>
            <span>${escapeHtml(formatChatDate(letter.createdAt))}</span>
          </footer>
        </article>

        ${incoming ? `
          <button class="primary-btn" type="button" data-reply="${escapeHtml(contact.id)}">回一封信</button>
        ` : ''}
      `;

      if (wasUnread) {
        await markLetterRead(letter.id).catch(() => {});
        await applyLetterActivity(contact.id, { unreadDelta: -1 }).catch(() => {});
      }
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `
        ${header({ title: '信件', back: '#/mail' })}
        ${emptyState({
          title: '这封信打不开了',
          desc: error.message || '它可能已经被删除。',
          actionLabel: '返回信箱',
          action: 'back-mail'
        })}
      `;
      el.querySelector('[data-back-mail]')?.addEventListener('click', () => {
        location.hash = '#/mail';
      });
    }
  })();

  return el;
}

/* ------------------------------------------------------------------ */
/* Compose                                                             */
/* ------------------------------------------------------------------ */

function renderCompose(contactId) {
  const el = document.createElement('section');
  el.className = 'view-page mail-page';
  el.innerHTML = loadingPage('写一封信', '加载中…');

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) {
      goBack('#/mail');
    }
  });

  (async () => {
    try {
      const contact = contactId ? await getContact(contactId) : await getActiveContact();
      if (!contact) {
        if (!el.isConnected) return;
        el.innerHTML = `
          ${header({ title: '写一封信', back: '#/mail' })}
          ${emptyState({
            title: '还没有收信人',
            desc: '先创建一个联系人，才能把信寄给 TA。',
            actionLabel: '创建联系人',
            action: 'new-contact'
          })}
        `;
        el.querySelector('[data-new-contact]')?.addEventListener('click', () => {
          location.hash = '#/settings/contact/new';
        });
        return;
      }

      const avatar = await avatarContent(contact.avatarMediaId, { alt: contact.name });
      if (!el.isConnected) return;

      el.innerHTML = `
        ${header({
          title: '写一封信',
          subtitle: `寄给 ${contact.name}`,
          back: '#/mail'
        })}

        <div class="letter-compose-head">
          <span class="avatar avatar-sm">${avatar}</span>
          <div>
            <strong>${escapeHtml(contact.name)}</strong>
            <span>TA 会从「信件」字卡里挑 10～30 张回信</span>
          </div>
        </div>

        <div class="letter-compose-card">
          <textarea class="letter-textarea" data-letter-text maxlength="5000"
            placeholder="写点什么给 TA…"></textarea>
          <div class="letter-compose-foot">
            <span class="field-hint" data-letter-count>0 / 5000</span>
          </div>
        </div>

        <p class="form-error" data-error hidden></p>
        <button class="primary-btn" type="button" data-send>寄出</button>
      `;

      const textEl = el.querySelector('[data-letter-text]');
      const countEl = el.querySelector('[data-letter-count]');
      const errorEl = el.querySelector('[data-error]');
      const sendButton = el.querySelector('[data-send]');

      textEl.addEventListener('input', () => {
        countEl.textContent = `${textEl.value.length} / 5000`;
      });

      sendButton.addEventListener('click', async () => {
        const text = textEl.value.trim();
        if (!text) {
          errorEl.hidden = false;
          errorEl.textContent = '先写一点内容再寄出吧';
          textEl.focus();
          return;
        }
        if (sendButton.disabled) return;

        sendButton.disabled = true;
        try {
          const letter = await addLetter(contact.id, {
            direction: 'out',
            text,
            status: 'sent'
          });
          await applyLetterActivity(contact.id, { lastLetterAt: letter.createdAt });
          await scheduleLetterReply(contact.id);
          showToast('信已寄出');
          location.hash = `#/mail/view/${encodeURIComponent(letter.id)}`;
        } catch (error) {
          console.error(error);
          errorEl.hidden = false;
          errorEl.textContent = error.message || '寄信失败';
          sendButton.disabled = false;
        }
      });

      textEl.focus();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `
        ${header({ title: '写一封信', back: '#/mail' })}
        ${emptyState({
          title: '写不了这封信',
          desc: error.message || '请稍后重试',
          actionLabel: '返回信箱',
          action: 'back-mail'
        })}
      `;
      el.querySelector('[data-back-mail]')?.addEventListener('click', () => {
        location.hash = '#/mail';
      });
    }
  })();

  return el;
}
