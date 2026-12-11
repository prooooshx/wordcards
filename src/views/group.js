import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { avatarContent } from '../components/avatar.js';
import { goBack } from '../components/page.js';
import { getContacts, getProfile } from '../store/contacts.js';
import { addEntry, getEntries } from '../store/entries.js';
import { getCardsByModule } from '../store/repos.js';
import { playReceive } from '../services/sound.js';
import { formatChatDate, formatClock, dayKey } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

export function renderGroup() {
  const el = document.createElement('section');
  el.className = 'view-page chat-page group-page';
  document.body.classList.add('chat-open');

  let contacts = [];
  let avatars = new Map();
  let messages = [];
  let timers = [];
  let disposed = false;
  let profile = { name: '我' };

  const clearTimers = () => {
    timers.forEach((timer) => clearTimeout(timer));
    timers = [];
  };

  el.__cleanup = () => {
    disposed = true;
    clearTimers();
    document.body.classList.remove('chat-open');
  };

  el.innerHTML = `
    <header class="chat-head">
      <button class="chat-back" type="button" data-back aria-label="返回">${icon('chevronLeft', { size: 22 })}</button>
      <span class="group-head-avatar" aria-hidden="true">${icon('group', { size: 19 })}</span>
      <div class="chat-head-copy">
        <h1>群聊</h1>
        <p data-group-sub>加载中…</p>
      </div>
    </header>
    <div class="chat-body">
      <div class="chat-scroll" data-group-scroll>
        <div class="chat-list" data-group-list></div>
      </div>
    </div>
    <div class="chat-composer-wrap">
      <div class="chat-composer">
        <div class="chat-input-box">
          <textarea data-group-input rows="1" maxlength="500" placeholder="在群里说点什么…"
            enterkeyhint="send"></textarea>
        </div>
        <button class="chat-send" type="button" data-group-send disabled>发送</button>
      </div>
    </div>
  `;

  const scrollEl = el.querySelector('[data-group-scroll]');
  const listEl = el.querySelector('[data-group-list]');
  const inputEl = el.querySelector('[data-group-input]');
  const sendButton = el.querySelector('[data-group-send]');
  const subEl = el.querySelector('[data-group-sub]');

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) {
      goBack('#/home');
      return;
    }
    if (event.target.closest('[data-group-send]')) sendText();
    if (event.target.closest('[data-create-contact]')) {
      location.hash = '#/settings/contact/new';
    }
    if (event.target.closest('[data-retry]')) load();
  });

  inputEl.addEventListener('input', () => {
    sendButton.disabled = !inputEl.value.trim();
    inputEl.style.height = 'auto';
    inputEl.style.height = `${Math.min(96, inputEl.scrollHeight)}px`;
  });

  inputEl.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      sendText();
    }
  });

  const viewport = window.visualViewport;
  const syncViewport = () => {
    if (!viewport) return;
    el.style.height = `${viewport.height}px`;
    el.style.top = `${viewport.offsetTop}px`;
    el.style.bottom = 'auto';
  };
  viewport?.addEventListener('resize', syncViewport);
  viewport?.addEventListener('scroll', syncViewport);
  const stopViewport = () => {
    viewport?.removeEventListener('resize', syncViewport);
    viewport?.removeEventListener('scroll', syncViewport);
  };
  if (viewport) syncViewport();
  const outerCleanup = el.__cleanup;
  el.__cleanup = () => {
    stopViewport();
    outerCleanup();
  };

  function scrollToBottom() {
    requestAnimationFrame(() => {
      scrollEl.scrollTop = scrollEl.scrollHeight;
    });
  }

  function messageRow(message) {
    const isUser = message.authorId === 'user';
    const contact = contacts.find((item) => item.id === message.authorId);
    const senderName = isUser ? profile.name : (contact?.name || '联系人');
    const avatar = isUser ? '' : (avatars.get(message.authorId) || '');
    const isCard = message.type === 'card';

    return `
      <div class="msg-row ${isUser ? 'is-user' : 'is-contact'}">
        ${isUser ? '' : `<span class="msg-avatar">${avatar}</span>`}
        <div class="msg-body">
          ${isUser ? '' : `<span class="group-sender">${escapeHtml(senderName)}</span>`}
          <div class="msg-bubble ${isCard ? 'is-card' : ''}">
            <p class="msg-text">${escapeHtml(message.text)}</p>
            ${isCard ? '<div class="msg-card-foot"><span class="msg-card-heart">♥</span><span class="msg-module">聊天</span></div>' : ''}
          </div>
          <div class="msg-meta"><span>${escapeHtml(formatClock(message.createdAt))}</span></div>
        </div>
      </div>
    `;
  }

  function render() {
    if (!el.isConnected) return;
    const names = contacts.map((contact) => contact.name).join('、');
    subEl.textContent = contacts.length
      ? `${contacts.length + 1} 人 · ${names}`
      : '还没有联系人';

    let previousDay = '';
    let html = '';

    for (const message of messages) {
      const key = dayKey(message.createdAt);
      if (key !== previousDay) {
        html += `<div class="chat-date"><span>${escapeHtml(formatChatDate(message.createdAt))}</span></div>`;
        previousDay = key;
      }
      html += messageRow(message);
    }

    if (!messages.length) {
      html = `
        <div class="chat-empty">
          <span class="chat-empty-icon" aria-hidden="true">${icon('group', { size: 24 })}</span>
          <p>群聊初版</p>
          <span>${contacts.length
            ? '发一句话，群里的联系人会从字卡库挑话回复。'
            : '先创建一个联系人，群聊才会有成员。'}</span>
          ${contacts.length ? '' : '<button class="empty-action" type="button" data-create-contact>创建联系人</button>'}
        </div>
      `;
    }

    listEl.innerHTML = html;
    scrollToBottom();
  }

  async function sendText() {
    const text = inputEl.value.trim();
    if (!text) return;
    inputEl.value = '';
    inputEl.style.height = '';
    sendButton.disabled = true;

    try {
      const entry = await addEntry('groupMessage', {
        authorId: 'user',
        type: 'text',
        text
      });
      if (disposed || !el.isConnected) return;
      messages = [...messages, entry];
      render();
      scheduleReplies();
    } catch (error) {
      console.error(error);
      showToast(error.message || '发送失败');
    }
  }

  function scheduleReplies() {
    if (!contacts.length || disposed) return;

    const delay = 1200 + Math.random() * 2600;
    const timer = setTimeout(async () => {
      try {
        const cards = (await getCardsByModule('chat')).filter((card) => card.enabled && card.text);
        if (!cards.length || disposed || !el.isConnected) return;

        const count = 1 + Math.floor(Math.random() * 2);
        for (let index = 0; index < count; index += 1) {
          if (index > 0) {
            await new Promise((resolve) => {
              const inner = setTimeout(resolve, 800 + Math.random() * 1200);
              timers.push(inner);
            });
          }
          if (disposed || !el.isConnected) return;

          const contact = contacts[Math.floor(Math.random() * contacts.length)];
          const card = cards[Math.floor(Math.random() * cards.length)];
          const entry = await addEntry('groupMessage', {
            authorId: contact.id,
            type: 'card',
            text: card.text,
            meta: { cardId: card.id }
          });
          if (disposed || !el.isConnected) return;
          messages = [...messages, entry];
          render();
          playReceive();
        }
      } catch (error) {
        console.warn('群聊回复失败', error);
      }
    }, delay);

    timers.push(timer);
  }

  async function load() {
    try {
      const [allMessages, allContacts, profileData] = await Promise.all([
        getEntries('groupMessage'),
        getContacts(),
        getProfile()
      ]);
      const pairs = await Promise.all(
        allContacts.map(async (contact) => [
          contact.id,
          await avatarContent(contact.avatarMediaId, { alt: contact.name })
        ])
      );
      if (disposed || !el.isConnected) return;
      messages = allMessages;
      contacts = allContacts;
      avatars = new Map(pairs);
      profile = profileData;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      listEl.innerHTML = `
        <div class="empty-state chat-empty-state">
          <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
          <p class="empty-title">群聊加载失败</p>
          <p class="empty-desc">${escapeHtml(error.message || '请稍后重试')}</p>
          <button class="empty-action" type="button" data-retry>重试</button>
        </div>
      `;
    }
  }

  load();
  return el;
}
