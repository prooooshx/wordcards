import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { showSheet } from '../components/sheet.js';
import { avatarContent } from '../components/avatar.js';
import { renderMessage } from '../components/message.js';
import { EMOJIS } from '../data/emoji.js';
import { STICKERS, getStickerLabel } from '../data/stickers.js';
import { getContact, markContactRead, applyContactActivity } from '../store/contacts.js';
import {
  addMessage,
  compareMessages,
  getMessagesBefore,
  getRecentMessages,
  setMessageStatus
} from '../store/messages.js';
import { getMediaURL, getThumbURL, saveChatImage } from '../store/media.js';
import { getCardsByModule } from '../store/repos.js';
import { ensureSeed } from '../store/seed.js';
import {
  notifyUserMessage,
  setActiveChat,
  subscribeReplyEvents
} from '../services/reply-engine.js';
import { unlockSound, playSend } from '../services/sound.js';
import { pickPatCard, renderPatText } from '../services/pat-logic.js';
import { escapeHtml } from '../utils/html.js';
import { dayKey, formatChatDate } from '../utils/date.js';

const PAGE_SIZE = 60;
const MAX_MESSAGES = 400;

const TOOLS = [
  { id: 'pat', label: '拍一拍', icon: 'hand' },
  { id: 'redpacket', label: '红包', icon: 'redpacket' },
  { id: 'gift', label: '礼物', icon: 'gift' },
  { id: 'stickers', label: '表情包', icon: 'sticker' }
];

const GIFTS = [
  { id: 'flower', name: '一束花' },
  { id: 'cake', name: '小蛋糕' },
  { id: 'star', name: '一颗星星' },
  { id: 'bear', name: '小熊玩偶' },
  { id: 'tea', name: '一杯奶茶' }
];

function goBack() {
  if (history.length > 1) history.back();
  else location.hash = '#/home';
}

function chatSkeleton() {
  return `
    <header class="chat-head">
      <button class="chat-back" type="button" data-back aria-label="返回">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="chat-head-copy">
        <h1>聊天</h1>
        <p>加载中…</p>
      </div>
    </header>
    <div class="chat-body">
      <div class="chat-scroll">
        <div class="chat-list">
          <div class="chat-skeleton-row is-left"><span class="chat-skeleton-bubble w-60"></span></div>
          <div class="chat-skeleton-row is-right"><span class="chat-skeleton-bubble w-45"></span></div>
          <div class="chat-skeleton-row is-left"><span class="chat-skeleton-bubble w-70"></span></div>
        </div>
      </div>
    </div>
  `;
}

function chatMarkup(contact) {
  return `
    <header class="chat-head">
      <button class="chat-back" type="button" data-back aria-label="返回">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <button class="avatar avatar-sm chat-head-avatar" type="button" data-head-avatar
        aria-label="编辑联系人"></button>
      <div class="chat-head-copy">
        <h1>${escapeHtml(contact.name)}</h1>
        <p data-head-status>在线</p>
      </div>
      <button class="chat-call" type="button" data-call aria-label="通话">
        ${icon('phone', { size: 19 })}
      </button>
    </header>

    <div class="chat-body">
      <div class="chat-scroll" data-scroll>
        <div class="chat-list" data-list aria-live="polite"></div>
        <div class="chat-typing" data-typing hidden>
          <span class="msg-avatar" data-typing-avatar></span>
          <span class="typing-bubble" aria-label="正在输入"><i></i><i></i><i></i></span>
        </div>
      </div>
      <button class="chat-new" type="button" data-new hidden></button>
    </div>

    <div class="chat-panel" data-panel hidden></div>

    <div class="chat-composer-wrap">
      <div class="chat-composer">
        <button class="chat-icon-btn" type="button" data-plus aria-label="更多">
          ${icon('plus', { size: 21 })}
        </button>
        <button class="chat-icon-btn" type="button" data-emoji aria-label="表情">
          ${icon('smile', { size: 21 })}
        </button>
        <div class="chat-input-box">
          <textarea data-input rows="1" maxlength="1000" placeholder="说点什么…"
            enterkeyhint="send" autocomplete="off"></textarea>
        </div>
        <button class="chat-icon-btn" type="button" data-image aria-label="发送图片">
          ${icon('image', { size: 21 })}
        </button>
        <button class="chat-send" type="button" data-send disabled>发送</button>
      </div>
      <input type="file" accept="image/*" hidden data-file>
    </div>
  `;
}

function notFoundMarkup() {
  return `
    <header class="chat-head">
      <button class="chat-back" type="button" data-back aria-label="返回">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="chat-head-copy"><h1>聊天</h1></div>
    </header>
    <div class="chat-body">
      <div class="empty-state chat-empty-state">
        <span class="empty-icon" aria-hidden="true">${icon('chat', { size: 26 })}</span>
        <p class="empty-title">找不到这位联系人</p>
        <p class="empty-desc">可能已经被删除，返回首页重新选择吧。</p>
        <button class="empty-action" type="button" data-back>返回</button>
      </div>
    </div>
  `;
}

function statusText(message) {
  if (message.status === 'sending') return '发送中';
  if (message.status === 'read') return '已读';
  return '已送达';
}

export function renderChat({ segments = [] } = {}) {
  const contactId = segments[1] || '';
  const el = document.createElement('section');
  el.className = 'view-page chat-page';
  el.innerHTML = chatSkeleton();
  document.body.classList.add('chat-open');

  let disposed = false;
  let unsubscribe = null;
  let stopViewport = null;
  let contact = null;
  let contactAvatar = '';
  let messages = [];
  let initialized = false;
  let hasMore = true;
  let loadingOlder = false;
  let newestHidden = false;
  let unseen = 0;
  let typing = false;
  let panelMode = null;
  let sendingText = false;
  let viewer = null;
  let viewerClose = null;

  const closeViewer = () => {
    if (viewerClose) {
      viewerClose();
      viewerClose = null;
    } else if (viewer) {
      viewer.remove();
    }
    viewer = null;
  };

  el.__cleanup = () => {
    if (disposed) return;
    disposed = true;
    unsubscribe?.();
    stopViewport?.();
    document.removeEventListener('visibilitychange', onVisibility);
    document.body.classList.remove('chat-open');
    setActiveChat(null);
    closeViewer();
  };

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) goBack();
  });

  function onVisibility() {
    if (document.visibilityState === 'visible' && contact) {
      markContactRead(contact.id).catch(() => {});
    }
  }

  async function mount() {
    try {
      contact = await getContact(contactId);
    } catch (error) {
      console.error(error);
      if (disposed || !el.isConnected) return;
      el.innerHTML = notFoundMarkup();
      return;
    }

    if (disposed || !el.isConnected) return;

    if (!contact) {
      el.innerHTML = notFoundMarkup();
      return;
    }

    el.innerHTML = chatMarkup(contact);

    const avatarHtml = await avatarContent(contact.avatarMediaId, { alt: contact.name });
    contactAvatar = avatarHtml;
    if (disposed || !el.isConnected) return;

    el.querySelector('[data-head-avatar]').innerHTML = avatarHtml;
    el.querySelector('[data-typing-avatar]').innerHTML = avatarHtml;

    const scrollEl = el.querySelector('[data-scroll]');
    const listEl = el.querySelector('[data-list]');
    const typingEl = el.querySelector('[data-typing]');
    const headStatus = el.querySelector('[data-head-status]');
    const headAvatar = el.querySelector('[data-head-avatar]');
    const newButton = el.querySelector('[data-new]');
    const panel = el.querySelector('[data-panel]');
    const input = el.querySelector('[data-input]');
    const sendButton = el.querySelector('[data-send]');
    const fileInput = el.querySelector('[data-file]');
    const emojiButton = el.querySelector('[data-emoji]');
    const plusButton = el.querySelector('[data-plus]');
    const imageButton = el.querySelector('[data-image]');

    setActiveChat(contact.id);
    markContactRead(contact.id).catch(() => {});
    document.addEventListener('visibilitychange', onVisibility);

    /* ---------------- scroll helpers ---------------- */

    function nearBottom(threshold = 90) {
      return scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight < threshold;
    }

    function scrollToBottom() {
      scrollEl.scrollTop = scrollEl.scrollHeight;
      unseen = 0;
      updateNewButton();
    }

    function updateNewButton() {
      if (newestHidden) {
        newButton.hidden = false;
        newButton.innerHTML = `${icon('arrowDown', { size: 14 })} 回到最新`;
        return;
      }
      if (unseen > 0) {
        newButton.hidden = false;
        newButton.textContent = `↓ ${unseen} 条新消息`;
        return;
      }
      newButton.hidden = true;
      newButton.textContent = '';
    }

    /* ---------------- render ---------------- */

    function buildList() {
      if (!messages.length) {
        return `
          <div class="chat-empty">
            <span class="chat-empty-icon" aria-hidden="true">${icon('heart', { size: 24 })}</span>
            <p>还没有聊天记录</p>
            <span>说点什么，TA 会从字卡里挑一句回你。</span>
          </div>
        `;
      }

      let html = '<div class="chat-push" aria-hidden="true"></div>';
      let previousDay = '';
      const last = messages[messages.length - 1];
      const lastOutgoing = last && last.sender === 'user' ? last : null;

      for (const message of messages) {
        const key = dayKey(message.createdAt);
        if (key !== previousDay) {
          html += `<div class="chat-date"><span>${escapeHtml(formatChatDate(message.createdAt))}</span></div>`;
          previousDay = key;
        }
        html += renderMessage(message, {
          contactAvatar,
          statusText: lastOutgoing?.id === message.id ? statusText(message) : ''
        });
      }

      return html;
    }

    function hydrateImages() {
      listEl.querySelectorAll('img[data-thumb]').forEach((image) => {
        if (image.dataset.loaded === '1') return;
        image.dataset.loaded = '1';
        const mediaId = image.dataset.thumb;
        getThumbURL(mediaId).then((url) => {
          if (!url || !image.isConnected) return;
          image.src = url;
          image.addEventListener('load', () => {
            if (nearBottom(180)) scrollToBottom();
          }, { once: true });
        }).catch(() => {});
      });
    }

    function renderList({ preserve = true, scrollBottom = false } = {}) {
      const top = scrollEl.scrollTop;
      listEl.innerHTML = buildList();
      hydrateImages();

      if (scrollBottom) {
        requestAnimationFrame(scrollToBottom);
      } else if (preserve) {
        scrollEl.scrollTop = top;
      }
      updateNewButton();
    }

    function mergeMessages(incoming) {
      const map = new Map(messages.map((message) => [message.id, message]));
      for (const message of incoming) map.set(message.id, message);
      messages = [...map.values()].sort(compareMessages);

      if (messages.length > MAX_MESSAGES) {
        if (nearBottom(220)) {
          messages = messages.slice(-MAX_MESSAGES);
        } else {
          messages = messages.slice(0, MAX_MESSAGES);
          newestHidden = true;
        }
      }
    }

    function updateTyping() {
      typingEl.hidden = !typing;
      headStatus.textContent = typing ? '正在输入…' : '在线';
      if (typing) {
        requestAnimationFrame(() => {
          if (nearBottom(180)) scrollToBottom();
        });
      }
    }

    /* ---------------- data ---------------- */

    async function loadOlder() {
      if (loadingOlder || !hasMore || !messages.length) return;
      loadingOlder = true;

      const beforeHeight = scrollEl.scrollHeight;
      const beforeTop = scrollEl.scrollTop;

      try {
        const batch = await getMessagesBefore(contact.id, messages[0].createdAt, PAGE_SIZE);
        if (disposed || !el.isConnected) return;

        if (!batch.length) {
          hasMore = false;
          return;
        }

        messages = [...batch, ...messages].sort(compareMessages);
        hasMore = batch.length >= PAGE_SIZE;

        if (messages.length > MAX_MESSAGES) {
          messages = messages.slice(0, MAX_MESSAGES);
          newestHidden = true;
        }

        renderList({ preserve: false });
        scrollEl.scrollTop = beforeTop + (scrollEl.scrollHeight - beforeHeight);
        updateNewButton();
      } catch (error) {
        console.warn(error);
        showToast('加载更早的消息失败');
      } finally {
        loadingOlder = false;
      }
    }

    async function loadLatest() {
      try {
        const latest = await getRecentMessages(contact.id, PAGE_SIZE);
        if (disposed || !el.isConnected) return;
        messages = latest;
        newestHidden = false;
        unseen = 0;
        hasMore = latest.length >= PAGE_SIZE;
        renderList({ preserve: false });
        requestAnimationFrame(scrollToBottom);
        markContactRead(contact.id).catch(() => {});
      } catch (error) {
        console.warn(error);
        showToast('加载最新消息失败');
      }
    }

    async function loadInitial() {
      try {
        const fetched = await getRecentMessages(contact.id, PAGE_SIZE);
        if (disposed || !el.isConnected) return;

        mergeMessages(fetched);
        hasMore = fetched.length >= PAGE_SIZE;
        initialized = true;
        renderList({ preserve: false });
        requestAnimationFrame(scrollToBottom);
        markContactRead(contact.id).catch(() => {});
      } catch (error) {
        console.error(error);
        hasMore = false;
        initialized = true;
        listEl.innerHTML = `
          <div class="empty-state chat-empty-state">
            <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
            <p class="empty-title">聊天记录加载失败</p>
            <p class="empty-desc">${escapeHtml(error.message || '请稍后重试')}</p>
            <button class="empty-action" type="button" data-retry>重试</button>
          </div>
        `;
        listEl.querySelector('[data-retry]')?.addEventListener('click', () => {
          listEl.innerHTML = '';
          loadInitial();
        });
      }
    }

    /* ---------------- sending ---------------- */

    async function sendUserMessage(payload) {
      unlockSound();
      try {
        const message = await addMessage(contact.id, {
          sender: 'user',
          status: 'sending',
          ...payload
        });

        setTimeout(async () => {
          try {
            const updated = await setMessageStatus(message.id, 'sent');
            if (disposed || !el.isConnected) return;
            messages = messages.map((item) => (item.id === updated.id ? updated : item));
            const stick = nearBottom(120);
            renderList({ preserve: !stick, scrollBottom: stick });
          } catch {
            // 状态更新失败时保持当前显示，不打断聊天。
          }
        }, 320);

        if (disposed || !el.isConnected) return;

        messages = [...messages.filter((item) => item.id !== message.id), message]
          .sort(compareMessages)
          .slice(-MAX_MESSAGES);
        newestHidden = false;
        renderList({ preserve: false });
        requestAnimationFrame(scrollToBottom);

        applyContactActivity(contact.id, {
          lastMessageAt: message.createdAt,
          unreadDelta: 0
        }).catch(() => {});
        playSend();
        notifyUserMessage(contact.id);
      } catch (error) {
        console.warn(error);
        showToast(error.message || '发送失败');
      }
    }

    async function sendText() {
      const text = input.value.trim();
      if (!text || sendingText) return;
      sendingText = true;
      input.value = '';
      autosize();
      updateSendState();
      closePanels();
      try {
        await sendUserMessage({ type: 'text', text });
      } finally {
        sendingText = false;
      }
    }

    function autosize() {
      input.style.height = 'auto';
      input.style.height = `${Math.min(96, input.scrollHeight)}px`;
    }

    function updateSendState() {
      sendButton.disabled = !input.value.trim();
      autosize();
    }

    /* ---------------- panels ---------------- */

    function toolsMarkup() {
      return `
        <div class="chat-panel-grid">
          ${TOOLS.map((tool) => `
            <button class="chat-tool" type="button" data-tool="${tool.id}">
              <span class="chat-tool-icon" aria-hidden="true">${icon(tool.icon, { size: 22 })}</span>
              <span>${tool.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    function stickersMarkup() {
      return `
        <div class="chat-panel-head">
          <button class="chat-panel-back" type="button" data-tool-back aria-label="返回工具">
            ${icon('chevronLeft', { size: 18 })}
          </button>
          <span>表情包</span>
        </div>
        <div class="sticker-grid">
          ${STICKERS.map((sticker) => `
            <button class="sticker-btn" type="button" data-sticker="${sticker.id}"
              aria-label="${sticker.label}">
              ${sticker.svg}
              <span>${sticker.label}</span>
            </button>
          `).join('')}
        </div>
      `;
    }

    function emojiMarkup() {
      return `
        <div class="emoji-grid">
          ${EMOJIS.map((emoji) => `
            <button class="emoji-btn" type="button" data-emoji="${emoji}"
              aria-label="插入表情">${emoji}</button>
          `).join('')}
        </div>
      `;
    }

    function openPanel(mode) {
      panelMode = mode;
      panel.hidden = false;
      panel.innerHTML = mode === 'tools'
        ? toolsMarkup()
        : mode === 'stickers'
          ? stickersMarkup()
          : emojiMarkup();
      requestAnimationFrame(scrollToBottom);
    }

    function closePanels() {
      panelMode = null;
      panel.hidden = true;
      panel.innerHTML = '';
    }

    function togglePanel(mode) {
      input.blur();
      if (panelMode === mode) closePanels();
      else openPanel(mode);
    }

    function insertEmoji(emoji) {
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? start;
      input.setRangeText(emoji, start, end, 'end');
      updateSendState();
    }

    function sendSticker(stickerId) {
      closePanels();
      sendUserMessage({
        type: 'sticker',
        text: getStickerLabel(stickerId),
        meta: { stickerId }
      });
    }

    async function sendPat() {
      let template = '你拍了拍 {name}';
      let patCardId = null;

      try {
        await ensureSeed().catch(() => {});
        const cards = await getCardsByModule('pat');
        const recentIds = messages
          .filter((message) => message.type === 'pat' && message.meta?.patCardId)
          .slice(-6)
          .map((message) => message.meta.patCardId);
        const card = pickPatCard(cards, { recentIds });
        if (card) {
          template = card.text;
          patCardId = card.id;
        }
      } catch (error) {
        console.warn('拍一拍字卡加载失败', error);
      }

      await sendUserMessage({
        type: 'pat',
        text: renderPatText(template, contact.name),
        meta: patCardId ? { patCardId } : {}
      });
    }

    function handleTool(tool) {
      if (tool === 'stickers') {
        openPanel('stickers');
        return;
      }

      if (tool === 'pat') {
        closePanels();
        sendPat();
        return;
      }

      if (tool === 'redpacket') {
        openRedpacketSheet();
        return;
      }

      if (tool === 'gift') {
        openGiftSheet();
      }
    }

    function openRedpacketSheet() {
      closePanels();
      showSheet({
        title: '发一个红包',
        body: `
          <div class="sheet-form">
            <label class="field">
              <span class="field-label">金额（元）</span>
              <input class="field-input" data-amount type="number" inputmode="decimal"
                min="0.01" max="200" step="0.01" value="6.66">
            </label>
            <label class="field">
              <span class="field-label">留言</span>
              <input class="field-input" data-note maxlength="20"
                value="恭喜发财，大吉大利">
            </label>
            <p class="form-error" data-error hidden></p>
          </div>
        `,
        actionLabel: '发送',
        cancelLabel: '取消',
        onAction: async ({ sheet }) => {
          const amount = Number(sheet.querySelector('[data-amount]').value);
          const note = sheet.querySelector('[data-note]').value.trim() || '恭喜发财，大吉大利';
          const errorEl = sheet.querySelector('[data-error]');

          if (!Number.isFinite(amount) || amount < 0.01 || amount > 200) {
            errorEl.hidden = false;
            errorEl.textContent = '金额需要在 0.01～200 元之间';
            return false;
          }

          await sendUserMessage({
            type: 'redpacket',
            text: note,
            meta: { amount: Math.round(amount * 100) / 100, note }
          });
          return true;
        }
      });
    }

    function openGiftSheet() {
      closePanels();
      showSheet({
        title: '送一份礼物',
        body: `
          <div class="sheet-form">
            <label class="field">
              <span class="field-label">礼物</span>
              <select class="field-input" data-gift>
                ${GIFTS.map((gift) => `<option value="${gift.id}">${gift.name}</option>`).join('')}
              </select>
            </label>
            <p class="sheet-note">礼物会出现在聊天里，记录你们的心意。</p>
          </div>
        `,
        actionLabel: '送出',
        cancelLabel: '取消',
        onAction: async ({ sheet }) => {
          const id = sheet.querySelector('[data-gift]').value;
          const gift = GIFTS.find((item) => item.id === id) || GIFTS[0];
          await sendUserMessage({
            type: 'gift',
            text: gift.name,
            meta: { giftId: gift.id, giftName: gift.name }
          });
          return true;
        }
      });
    }

    /* ---------------- image viewer ---------------- */

    async function openViewer(mediaId) {
      let url = null;
      try {
        url = await getMediaURL(mediaId);
      } catch {
        url = null;
      }
      if (!url) {
        showToast('图片不存在');
        return;
      }

      closeViewer();
      const overlay = document.createElement('div');
      overlay.className = 'image-viewer';
      overlay.innerHTML = `
        <button class="viewer-close" type="button" aria-label="关闭">
          ${icon('x', { size: 22 })}
        </button>
        <div class="viewer-stage"><span class="viewer-spinner"></span></div>
      `;
      document.body.appendChild(overlay);

      const stage = overlay.querySelector('.viewer-stage');
      const image = new Image();
      image.alt = '聊天图片';
      image.onload = () => {
        stage.replaceChildren(image);
        overlay.classList.add('is-ready');
      };
      image.onerror = () => {
        closeViewer();
        showToast('图片加载失败');
      };
      image.src = url;

      let startY = null;
      const onKey = (event) => {
        if (event.key === 'Escape') close();
      };
      const close = () => {
        overlay.remove();
        document.removeEventListener('keydown', onKey);
        if (viewer === overlay) viewer = null;
      };

      overlay.addEventListener('click', (event) => {
        if (!event.target.closest('img')) close();
      });
      overlay.addEventListener('touchstart', (event) => {
        startY = event.touches[0]?.clientY ?? null;
      }, { passive: true });
      overlay.addEventListener('touchend', (event) => {
        const endY = event.changedTouches[0]?.clientY;
        if (startY !== null && endY - startY > 80) close();
        startY = null;
      }, { passive: true });
      document.addEventListener('keydown', onKey);

      viewer = overlay;
      viewerClose = close;
      requestAnimationFrame(() => overlay.classList.add('is-open'));
    }

    /* ---------------- bind ---------------- */

    scrollEl.addEventListener('scroll', () => {
      requestAnimationFrame(() => {
        if (scrollEl.scrollTop < 80 && hasMore && !loadingOlder) loadOlder();
        if (nearBottom(60) && unseen) {
          unseen = 0;
          updateNewButton();
        }
      });
    }, { passive: true });

    newButton.addEventListener('click', () => {
      if (newestHidden) loadLatest();
      else scrollToBottom();
    });

    listEl.addEventListener('click', (event) => {
      const imageButton = event.target.closest('[data-image]');
      if (imageButton) openViewer(imageButton.dataset.image);
    });

    input.addEventListener('input', updateSendState);
    input.addEventListener('focus', () => {
      if (panelMode) closePanels();
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendText();
      }
    });

    sendButton.addEventListener('click', sendText);
    plusButton.addEventListener('click', () => togglePanel('tools'));
    emojiButton.addEventListener('click', () => togglePanel('emoji'));
    imageButton.addEventListener('click', () => fileInput.click());

    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      fileInput.value = '';
      if (!file) return;

      if (!file.type.startsWith('image/')) {
        showToast('请选择图片文件');
        return;
      }
      if (file.size > 15 * 1024 * 1024) {
        showToast('图片不能超过 15MB');
        return;
      }

      unlockSound();
      showToast('正在处理图片…', 1400);
      try {
        const mediaId = await saveChatImage(file);
        await sendUserMessage({ type: 'image', text: '', mediaId });
      } catch (error) {
        showToast(error.message || '图片处理失败');
      }
    });

    panel.addEventListener('click', (event) => {
      const emojiButtonEl = event.target.closest('[data-emoji]');
      if (emojiButtonEl) {
        insertEmoji(emojiButtonEl.dataset.emoji);
        return;
      }

      const stickerButton = event.target.closest('[data-sticker]');
      if (stickerButton) {
        sendSticker(stickerButton.dataset.sticker);
        return;
      }

      if (event.target.closest('[data-tool-back]')) {
        openPanel('tools');
        return;
      }

      const toolButton = event.target.closest('[data-tool]');
      if (toolButton) handleTool(toolButton.dataset.tool);
    });

    el.querySelector('[data-call]').addEventListener('click', () => {
      showToast('通话功能即将上线');
    });

    headAvatar.addEventListener('click', () => {
      location.hash = `#/settings/contact/${encodeURIComponent(contact.id)}`;
    });

    /* ---------------- viewport ---------------- */

    const viewport = window.visualViewport;
    if (viewport) {
      const sync = () => {
        el.style.height = `${viewport.height}px`;
        el.style.top = `${viewport.offsetTop}px`;
        el.style.bottom = 'auto';
      };
      viewport.addEventListener('resize', sync);
      viewport.addEventListener('scroll', sync);
      sync();
      stopViewport = () => {
        viewport.removeEventListener('resize', sync);
        viewport.removeEventListener('scroll', sync);
        el.style.height = '';
        el.style.top = '';
        el.style.bottom = '';
      };
    }

    /* ---------------- reply events ---------------- */

    unsubscribe = subscribeReplyEvents((event) => {
      if (event.contactId !== contact.id) return;

      if (event.type === 'typing') {
        typing = Boolean(event.typing);
        updateTyping();
        return;
      }

      if (event.type === 'read') {
        const ids = new Set((event.messages || []).map((message) => message.id));
        messages = messages.map((message) => (
          ids.has(message.id)
            ? { ...message, status: 'read', readAt: event.readAt }
            : message
        ));
        const stick = nearBottom(140);
        renderList({ preserve: !stick, scrollBottom: stick });
        return;
      }

      if (event.type === 'messages') {
        if (!initialized) {
          mergeMessages(event.messages);
          return;
        }

        const stick = nearBottom(180);
        mergeMessages(event.messages);
        renderList({ preserve: !stick, scrollBottom: false });
        if (stick) requestAnimationFrame(scrollToBottom);
        else {
          unseen += event.messages.length;
          updateNewButton();
        }
        markContactRead(contact.id).catch(() => {});
      }
    });

    /* ---------------- start ---------------- */

    updateSendState();
    updateTyping();
    loadInitial();
  }

  mount();
  return el;
}
