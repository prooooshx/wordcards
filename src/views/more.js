import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { avatarContent } from '../components/avatar.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { STORES, readAll } from '../store/db.js';
import {
  addEntry,
  deleteEntry,
  getEntries,
  updateEntry
} from '../store/entries.js';
import {
  applyContactActivity,
  getActiveContact,
  getContacts
} from '../store/contacts.js';
import { addMessage } from '../store/messages.js';
import { getThumbURL, saveChatImage } from '../store/media.js';
import { getCardsByModule, getMeta, setMeta } from '../store/repos.js';
import { notifyUserMessage } from '../services/reply-engine.js';
import { playReceive } from '../services/sound.js';
import { formatRelativeTime } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

const MORE_ITEMS = [
  { id: 'goods', label: '谷子记录', iconName: 'image', desc: '上传谷子图片，做一面电子展示墙' },
  { id: 'pomodoro', label: '番茄钟', iconName: 'clock', desc: '专注 25 分钟，休息 5 分钟' },
  { id: 'dreams', label: '梦记录', iconName: 'moon', desc: '记下做过的梦，也可以让 TA 做一个' },
  { id: 'gifts', label: '心意', iconName: 'gift', desc: '红包与礼物的往来记录' },
  { id: 'interaction', label: '互动', iconName: 'group', desc: '牵手、抱抱、散步等快速互动' },
  { id: 'art', label: 'Art 生图', iconName: 'sparkles', desc: '角色锚点与 AI 生图入口' },
  { id: 'ai', label: 'AI 设置', iconName: 'shield', desc: '配置 Key、模型与代理地址' },
  { id: 'call', label: '通话', iconName: 'phone', desc: '通话功能入口' }
];

const SCENE_ACTIONS = [
  { id: 'hand', label: '牵一下手', text: '牵了牵 {name} 的手。' },
  { id: 'hug', label: '抱一会儿', text: '抱了抱 {name}，没有说话。' },
  { id: 'walk', label: '一起散步', text: '和 {name} 一起沿着街边慢慢走。' },
  { id: 'head', label: '摸摸头', text: '摸了摸 {name} 的头。' }
];

function menuPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page';
  bindBack(el, '#/home');

  el.innerHTML = `
    ${subpageHeader({ title: '更多功能', subtitle: '文档内其余模块的初版入口', back: '#/home' })}
    <p class="more-note">这些模块先做成可用的初版；场景贴图、AI 请求等复杂部分会继续细化。</p>
    <div class="module-list" role="list">
      ${MORE_ITEMS.map((item) => `
        <button class="module-row" type="button" role="listitem" data-more-item="${item.id}">
          <span class="module-icon" aria-hidden="true">${icon(item.iconName, { size: 21 })}</span>
          <span class="module-copy">
            <span class="module-name">${item.label}</span>
            <span class="module-desc">${item.desc}</span>
          </span>
          <span class="chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
        </button>
      `).join('')}
    </div>
  `;

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;
    const row = event.target.closest('[data-more-item]');
    if (row) location.hash = `#/more/${row.dataset.moreItem}`;
  });

  return el;
}

/* ------------------------------------------------------------------ */
/* 谷子记录                                                            */
/* ------------------------------------------------------------------ */

function goodsPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page goods-page';
  el.innerHTML = subpageHeader({ title: '谷子记录', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let goods = [];

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-add]')) {
      openAdd();
      return;
    }
    const like = event.target.closest('[data-goods-like]');
    if (like) {
      const item = goods.find((entry) => entry.id === like.dataset.goodsLike);
      if (!item) return;
      const likes = new Set(Array.isArray(item.likes) ? item.likes : []);
      if (likes.has('user')) likes.delete('user');
      else likes.add('user');
      try {
        await updateEntry(item.id, { likes: [...likes] });
        item.likes = [...likes];
        render();
      } catch (error) {
        showToast(error.message || '操作失败');
      }
      return;
    }
    const del = event.target.closest('[data-goods-delete]');
    if (del) confirmDelete(del.dataset.goodsDelete);
  });

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '谷子记录',
        subtitle: `${goods.length} 件`,
        back: '#/more',
        action: `<button class="icon-btn is-accent" type="button" data-add aria-label="添加谷子">${icon('plus', { size: 22 })}</button>`
      })}
      ${goods.length
        ? `<div class="goods-grid">${goods.map((item) => {
          const likes = Array.isArray(item.likes) ? item.likes : [];
          return `
            <article class="goods-card">
              <div class="goods-image">
                ${item.mediaId
                  ? `<img data-goods-image="${escapeHtml(item.mediaId)}" alt="${escapeHtml(item.name)}">`
                  : `<span class="goods-placeholder">${icon('image', { size: 22 })}</span>`}
                <button class="goods-delete" type="button" data-goods-delete="${escapeHtml(item.id)}"
                  aria-label="删除">${icon('x', { size: 14 })}</button>
              </div>
              <div class="goods-foot">
                <strong>${escapeHtml(item.name)}</strong>
                <button class="moment-action ${likes.includes('user') ? 'is-liked' : ''}"
                  type="button" data-goods-like="${escapeHtml(item.id)}" aria-label="点赞">
                  ${icon(likes.includes('user') ? 'heartFilled' : 'heart', { size: 15 })}
                  <span>${likes.length || ''}</span>
                </button>
              </div>
            </article>
          `;
        }).join('')}</div>`
        : emptyBlock({
          iconName: 'image',
          title: '还没有谷子',
          desc: '上传一张图片和名字，做一个简易的电子储物柜。',
          actionLabel: '添加第一件',
          action: 'add'
        })}
    `;
    hydrateImages();
  }

  function hydrateImages() {
    el.querySelectorAll('img[data-goods-image]').forEach((image) => {
      getThumbURL(image.dataset.goodsImage).then((url) => {
        if (url && image.isConnected) image.src = url;
      }).catch(() => {});
    });
  }

  function openAdd() {
    let pendingFile = null;
    const sheet = showSheet({
      title: '添加谷子',
      body: `
        <div class="sheet-form">
          <label class="field">
            <span class="field-label">名称</span>
            <input class="field-input" data-goods-name maxlength="40" placeholder="例如：某套徽章">
          </label>
          <button class="moment-pick-image" type="button" data-pick-image>
            ${icon('image', { size: 18 })} <span data-image-label>选择图片</span>
          </button>
          <input type="file" accept="image/*" hidden data-goods-file>
          <p class="form-error" data-error hidden></p>
        </div>
      `,
      actionLabel: '保存',
      cancelLabel: '取消',
      onAction: async ({ sheet: sheetEl }) => {
        const name = sheetEl.querySelector('[data-goods-name]').value.trim();
        const errorEl = sheetEl.querySelector('[data-error]');
        if (!name) {
          errorEl.hidden = false;
          errorEl.textContent = '请填写谷子名称';
          return false;
        }
        if (!pendingFile) {
          errorEl.hidden = false;
          errorEl.textContent = '请选择一张图片';
          return false;
        }

        try {
          const mediaId = await saveChatImage(pendingFile);
          await addEntry('goods', { name, mediaId, likes: [] });
          await load();
          showToast('已添加');
          return true;
        } catch (error) {
          errorEl.hidden = false;
          errorEl.textContent = error.message || '保存失败';
          return false;
        }
      }
    });

    if (!sheet) return;
    const fileInput = sheet.overlay.querySelector('[data-goods-file]');
    const label = sheet.overlay.querySelector('[data-image-label]');
    sheet.overlay.querySelector('[data-pick-image]')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      pendingFile = fileInput.files?.[0] || null;
      if (label) label.textContent = pendingFile ? `已选择：${pendingFile.name}` : '选择图片';
    });
  }

  function confirmDelete(id) {
    showSheet({
      title: '删除这件谷子？',
      body: '<p class="sheet-note">记录会从展示墙移除，图片稍后可在数据管理里清理。</p>',
      actionLabel: '删除',
      cancelLabel: '取消',
      danger: true,
      onAction: async () => {
        try {
          await deleteEntry(id);
          await load();
          showToast('已删除');
          return true;
        } catch (error) {
          showToast(error.message || '删除失败');
          return false;
        }
      }
    });
  }

  async function load() {
    try {
      goods = await getEntries('goods', { descending: true });
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '谷子记录', back: '#/more' })}${emptyBlock({
        iconName: 'database',
        title: '加载失败',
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

/* ------------------------------------------------------------------ */
/* 番茄钟                                                              */
/* ------------------------------------------------------------------ */

function pomodoroPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page pomodoro-page';
  bindBack(el, '#/more');

  const durations = { focus: 25 * 60, break: 5 * 60 };
  let mode = 'focus';
  let remaining = durations.focus;
  let running = false;
  let interval = null;

  function clearTimer() {
    if (interval) clearInterval(interval);
    interval = null;
    running = false;
  }

  el.__cleanup = clearTimer;

  function formatTime(seconds) {
    const value = Math.max(0, Math.floor(seconds));
    return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
  }

  function updateDisplay() {
    const text = el.querySelector('[data-pomo-text]');
    const ring = el.querySelector('[data-pomo-ring]');
    const start = el.querySelector('[data-pomo-start]');
    if (text) text.textContent = formatTime(remaining);
    if (ring) {
      const progress = 100 - (remaining / durations[mode]) * 100;
      ring.style.setProperty('--progress', String(progress));
    }
    if (start) start.textContent = running ? '暂停' : '开始';
  }

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '番茄钟',
        subtitle: '初版 · 25 分钟专注 / 5 分钟休息',
        back: '#/more'
      })}
      <div class="filter-chips pomo-modes">
        <button class="chip ${mode === 'focus' ? 'is-active' : ''}" type="button" data-pomo-mode="focus">专注</button>
        <button class="chip ${mode === 'break' ? 'is-active' : ''}" type="button" data-pomo-mode="break">休息</button>
      </div>
      <div class="pomo-ring" data-pomo-ring style="--progress:0">
        <div class="pomo-ring-inner">
          <span class="pomo-time" data-pomo-text>${formatTime(remaining)}</span>
          <span class="pomo-label">${mode === 'focus' ? '专注中' : '休息一下'}</span>
        </div>
      </div>
      <div class="pomo-actions">
        <button class="primary-btn" type="button" data-pomo-start>开始</button>
        <button class="data-btn" type="button" data-pomo-reset>重置</button>
      </div>
      <p class="more-note">初版计时器不保存记录，离开页面会停止。</p>
    `;
  }

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;

    const modeButton = event.target.closest('[data-pomo-mode]');
    if (modeButton) {
      clearTimer();
      mode = modeButton.dataset.pomoMode === 'break' ? 'break' : 'focus';
      remaining = durations[mode];
      render();
      return;
    }

    if (event.target.closest('[data-pomo-reset]')) {
      clearTimer();
      remaining = durations[mode];
      render();
      return;
    }

    if (event.target.closest('[data-pomo-start]')) {
      if (running) {
        clearTimer();
        updateDisplay();
        return;
      }

      running = true;
      updateDisplay();
      interval = setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          remaining = 0;
          clearTimer();
          updateDisplay();
          playReceive();
          showToast(mode === 'focus' ? '专注结束，休息一下吧' : '休息结束，可以继续了');
          return;
        }
        updateDisplay();
      }, 1000);
    }
  });

  render();
  return el;
}

/* ------------------------------------------------------------------ */
/* 梦记录                                                              */
/* ------------------------------------------------------------------ */

function dreamsPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page dreams-page';
  el.innerHTML = subpageHeader({ title: '梦记录', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let dreams = [];
  let contacts = [];

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-add]')) {
      openAdd();
      return;
    }
    if (event.target.closest('[data-contact-dream]')) {
      await addContactDream();
      return;
    }
    const del = event.target.closest('[data-dream-delete]');
    if (del) {
      try {
        await deleteEntry(del.dataset.dreamDelete);
        await load();
        showToast('已删除');
      } catch (error) {
        showToast(error.message || '删除失败');
      }
    }
  });

  function authorName(entry) {
    if (entry.authorId === 'user') return '我';
    return contacts.find((contact) => contact.id === entry.authorId)?.name || '联系人';
  }

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '梦记录',
        subtitle: `${dreams.length} 个梦`,
        back: '#/more',
        action: `<button class="icon-btn is-accent" type="button" data-add aria-label="记录梦">${icon('plus', { size: 22 })}</button>`
      })}
      <button class="moment-contact-btn" type="button" data-contact-dream>
        ${icon('moon', { size: 17 })} 让 TA 记一个梦
      </button>
      ${dreams.length
        ? `<div class="dream-list">${dreams.map((entry) => `
            <article class="dream-card">
              <header>
                <strong>${escapeHtml(authorName(entry))}</strong>
                <span>${escapeHtml(formatRelativeTime(entry.createdAt))}</span>
                <button class="icon-btn-sm is-danger" type="button"
                  data-dream-delete="${escapeHtml(entry.id)}" aria-label="删除">
                  ${icon('trash', { size: 14 })}
                </button>
              </header>
              <p>${escapeHtml(entry.text)}</p>
            </article>
          `).join('')}</div>`
        : emptyBlock({
          iconName: 'moon',
          title: '还没有梦记录',
          desc: '把醒来还记得的梦写下来，也可以让 TA 从「梦记录」字卡里挑一个。',
          actionLabel: '记录一个梦',
          action: 'add'
        })}
    `;
  }

  function openAdd() {
    showSheet({
      title: '记录一个梦',
      body: `
        <div class="sheet-form">
          <label class="field">
            <span class="field-label">梦的内容</span>
            <textarea class="field-textarea" data-dream-text rows="5" maxlength="1000"
              placeholder="醒来还记得什么…"></textarea>
          </label>
          <p class="form-error" data-error hidden></p>
        </div>
      `,
      actionLabel: '保存',
      cancelLabel: '取消',
      onAction: async ({ sheet }) => {
        const text = sheet.querySelector('[data-dream-text]').value.trim();
        const errorEl = sheet.querySelector('[data-error]');
        if (!text) {
          errorEl.hidden = false;
          errorEl.textContent = '梦还没有内容';
          return false;
        }
        try {
          await addEntry('dream', { authorId: 'user', text });
          await load();
          showToast('已记录');
          return true;
        } catch (error) {
          errorEl.hidden = false;
          errorEl.textContent = error.message || '保存失败';
          return false;
        }
      }
    });
  }

  async function addContactDream() {
    if (!contacts.length) {
      showToast('先创建一个联系人');
      return;
    }
    try {
      const cards = (await getCardsByModule('dream')).filter((card) => card.enabled && card.text);
      if (!cards.length) {
        showToast('「梦记录」字卡库还没有可用内容');
        return;
      }
      const contact = contacts[Math.floor(Math.random() * contacts.length)];
      const card = cards[Math.floor(Math.random() * cards.length)];
      await addEntry('dream', {
        authorId: contact.id,
        text: card.text,
        meta: { cardId: card.id }
      });
      await load();
      showToast(`${contact.name} 记了一个梦`);
    } catch (error) {
      showToast(error.message || '操作失败');
    }
  }

  async function load() {
    try {
      [dreams, contacts] = await Promise.all([
        getEntries('dream', { descending: true }),
        getContacts()
      ]);
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '梦记录', back: '#/more' })}${emptyBlock({
        iconName: 'database',
        title: '加载失败',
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

/* ------------------------------------------------------------------ */
/* 心意                                                                */
/* ------------------------------------------------------------------ */

function giftsPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page gifts-page';
  el.innerHTML = subpageHeader({ title: '心意', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let records = [];
  let contacts = [];

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-gift-cards]')) location.hash = '#/cards/gift';
  });

  function render() {
    const total = records
      .filter((item) => item.type === 'redpacket')
      .reduce((sum, item) => sum + (Number(item.meta?.amount) || 0), 0);
    const giftCount = records.filter((item) => item.type === 'gift').length;

    el.innerHTML = `
      ${subpageHeader({
        title: '心意',
        subtitle: '红包与礼物的往来记录',
        back: '#/more',
        action: `<button class="icon-btn is-accent" type="button" data-gift-cards aria-label="礼物字卡">${icon('gift', { size: 20 })}</button>`
      })}

      <div class="mini-grid gifts-summary">
        <article class="mini-card">
          <span class="mini-label">红包记录</span>
          <p class="mini-big">¥${total.toFixed(2)}</p>
        </article>
        <article class="mini-card">
          <span class="mini-label">礼物</span>
          <p class="mini-big">${giftCount} <span>件</span></p>
        </article>
      </div>

      ${records.length
        ? `<div class="gift-list">${records.map((item) => {
          const contact = contacts.find((entry) => entry.id === item.contactId);
          const isPacket = item.type === 'redpacket';
          return `
            <div class="gift-row">
              <span class="gift-icon">${icon(isPacket ? 'redpacket' : 'gift', { size: 19 })}</span>
              <span class="gift-copy">
                <strong>${escapeHtml(isPacket ? (item.meta?.note || item.text || '红包') : (item.meta?.giftName || item.text || '礼物'))}</strong>
                <span>${escapeHtml(contact?.name || '联系人')} · ${escapeHtml(formatRelativeTime(item.createdAt))}</span>
              </span>
              <span class="gift-amount">${isPacket ? `¥${Number(item.meta?.amount || 0).toFixed(2)}` : '礼物'}</span>
            </div>
          `;
        }).join('')}</div>`
        : emptyBlock({
          iconName: 'gift',
          title: '还没有心意记录',
          desc: '在聊天里发红包或送礼物，记录会出现在这里。',
          actionLabel: '查看礼物字卡',
          action: 'gift-cards'
        })}
    `;
  }

  async function load() {
    try {
      const [messages, allContacts] = await Promise.all([
        readAll(STORES.MESSAGES),
        getContacts()
      ]);
      records = messages
        .filter((message) => message.type === 'gift' || message.type === 'redpacket')
        .sort((a, b) => b.createdAt - a.createdAt);
      contacts = allContacts;
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '心意', back: '#/more' })}${emptyBlock({
        iconName: 'database',
        title: '加载失败',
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

/* ------------------------------------------------------------------ */
/* 互动                                                                */
/* ------------------------------------------------------------------ */

function interactionPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page interaction-page';
  el.innerHTML = subpageHeader({ title: '互动', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let contact = null;
  let avatar = '';

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-create-contact]')) {
      location.hash = '#/settings/contact/new';
      return;
    }
    if (event.target.closest('[data-open-chat]')) {
      if (contact) location.hash = `#/chat/${encodeURIComponent(contact.id)}`;
      return;
    }
    const action = event.target.closest('[data-scene]');
    if (action) await runScene(action.dataset.scene);
  });

  async function runScene(id) {
    const scene = SCENE_ACTIONS.find((item) => item.id === id);
    if (!scene || !contact) return;

    try {
      const now = Date.now();
      const text = `你${scene.text.replaceAll('{name}', contact.name)}`;
      await addMessage(contact.id, {
        sender: 'user',
        type: 'notice',
        text,
        meta: { kind: 'interaction', sceneId: id },
        status: 'sent'
      });
      await applyContactActivity(contact.id, { lastMessageAt: now });
      await notifyUserMessage(contact.id);
      showToast('已发送到聊天');
    } catch (error) {
      console.error(error);
      showToast(error.message || '发送失败');
    }
  }

  function render() {
    if (!contact) {
      el.innerHTML = `
        ${subpageHeader({ title: '互动', subtitle: '初版场景互动', back: '#/more' })}
        ${emptyBlock({
          iconName: 'group',
          title: '还没有可以互动的对象',
          desc: '先创建一个联系人，再选一个动作。',
          actionLabel: '创建联系人',
          action: 'create-contact'
        })}
      `;
      return;
    }

    el.innerHTML = `
      ${subpageHeader({ title: '互动', subtitle: `和 ${contact.name} 的初版场景`, back: '#/more' })}
      <div class="interaction-target">
        <span class="avatar avatar-sm">${avatar}</span>
        <div>
          <strong>${escapeHtml(contact.name)}</strong>
          <span>选择一个动作，会作为消息发到聊天里</span>
        </div>
        <button class="data-btn" type="button" data-open-chat>去聊天</button>
      </div>
      <div class="scene-grid">
        ${SCENE_ACTIONS.map((scene) => `
          <button class="scene-btn" type="button" data-scene="${scene.id}">
            <span class="scene-icon">${icon(scene.id === 'hug' ? 'heart' : scene.id === 'walk' ? 'group' : 'hand', { size: 22 })}</span>
            <span>${scene.label}</span>
          </button>
        `).join('')}
      </div>
      <p class="more-note">初版先提供几个快速动作；场景贴图、自定义互动会在后续细化。</p>
    `;
  }

  async function load() {
    try {
      contact = await getActiveContact();
      avatar = contact
        ? await avatarContent(contact.avatarMediaId, { alt: contact.name })
        : '';
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '互动', back: '#/more' })}${emptyBlock({
        iconName: 'database',
        title: '加载失败',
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

/* ------------------------------------------------------------------ */
/* Art / AI                                                            */
/* ------------------------------------------------------------------ */

function artPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page art-page';
  el.innerHTML = subpageHeader({ title: 'Art 生图', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let contact = null;
  let avatar = '';
  let style = '插画';
  let promptText = '';

  el.addEventListener('input', (event) => {
    const prompt = event.target.closest('[data-art-prompt]');
    if (prompt) promptText = prompt.value;
  });

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-create-contact]')) {
      location.hash = '#/settings/contact/new';
      return;
    }
    if (event.target.closest('[data-ai-settings]')) {
      location.hash = '#/more/ai';
      return;
    }
    if (event.target.closest('[data-edit-anchor]')) {
      if (contact) location.hash = `#/settings/contact/${encodeURIComponent(contact.id)}`;
      return;
    }
    const chip = event.target.closest('[data-art-style]');
    if (chip) {
      style = chip.dataset.artStyle;
      render();
      return;
    }
    if (event.target.closest('[data-generate]')) {
      await generate();
    }
  });

  async function generate() {
    const prompt = el.querySelector('[data-art-prompt]')?.value.trim() || '';
    if (!contact) {
      showToast('先创建一个联系人');
      return;
    }
    if (!prompt) {
      showToast('先写一段画面描述');
      return;
    }

    try {
      const config = await getMeta('aiConfig');
      if (!config?.apiKey) {
        showToast('请先在 AI 设置里配置 Key');
        return;
      }
      showToast('初版已记录参数，真实生图接口待接入');
    } catch (error) {
      showToast(error.message || '生图失败');
    }
  }

  function render() {
    if (!contact) {
      el.innerHTML = `
        ${subpageHeader({ title: 'Art 生图', subtitle: 'AI 模块初版', back: '#/more' })}
        ${emptyBlock({
          iconName: 'sparkles',
          title: '还没有角色锚点',
          desc: '先创建联系人，并在联系人资料里上传头像和角色描述。',
          actionLabel: '创建联系人',
          action: 'create-contact'
        })}
      `;
      return;
    }

    el.innerHTML = `
      ${subpageHeader({ title: 'Art 生图', subtitle: 'AI 模块初版入口', back: '#/more' })}

      <div class="art-anchor">
        <span class="avatar avatar-lg">${avatar}</span>
        <div class="art-anchor-copy">
          <strong>${escapeHtml(contact.name)}</strong>
          <span>${escapeHtml(contact.description || '还没有角色描述，可以先去编辑联系人补充。')}</span>
        </div>
        <button class="icon-btn-sm" type="button" data-edit-anchor aria-label="编辑角色锚点">
          ${icon('edit', { size: 16 })}
        </button>
      </div>

      <div class="filter-chips">
        ${['插画', '写实', '水彩', '像素'].map((item) => `
          <button class="chip ${style === item ? 'is-active' : ''}" type="button" data-art-style="${item}">${item}</button>
        `).join('')}
      </div>

      <div class="letter-compose-card">
        <textarea class="letter-textarea" data-art-prompt maxlength="400"
          placeholder="描述画面，例如：${escapeHtml(contact.name)}站在雨后的街头，回头看向镜头">${escapeHtml(promptText)}</textarea>
      </div>

      <button class="primary-btn" type="button" data-generate>生成图片</button>
      <button class="data-btn art-ai-link" type="button" data-ai-settings>打开 AI 设置</button>
      <p class="more-note">初版只提供角色锚点、风格和提示词入口；真实生图请求需要配置 Key 后接入。</p>
    `;
  }

  async function load() {
    try {
      contact = await getActiveContact();
      avatar = contact
        ? await avatarContent(contact.avatarMediaId, { alt: contact.name })
        : '';
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: 'Art 生图', back: '#/more' })}${emptyBlock({
        iconName: 'database',
        title: '加载失败',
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

function aiSettingsPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page ai-page';
  el.innerHTML = subpageHeader({ title: 'AI 设置', subtitle: '加载中…', back: '#/more' });
  bindBack(el, '#/more');

  let config = {
    mode: 'direct',
    provider: 'openai',
    baseUrl: '',
    model: '',
    apiKey: '',
    proxyUrl: ''
  };

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;
    const mode = event.target.closest('[data-ai-mode]');
    if (mode) {
      config.mode = mode.dataset.aiMode;
      el.querySelectorAll('[data-ai-mode]').forEach((chip) => {
        const active = chip.dataset.aiMode === config.mode;
        chip.classList.toggle('is-active', active);
        chip.setAttribute('aria-pressed', String(active));
      });
      return;
    }
    if (event.target.closest('[data-save-ai]')) save();
  });

  function render() {
    el.innerHTML = `
      ${subpageHeader({ title: 'AI 设置', subtitle: 'Key 只保存在本机 · 不写入备份', back: '#/more' })}

      <div class="filter-chips">
        <button class="chip ${config.mode === 'direct' ? 'is-active' : ''}" type="button" data-ai-mode="direct">浏览器直连</button>
        <button class="chip ${config.mode === 'proxy' ? 'is-active' : ''}" type="button" data-ai-mode="proxy">Worker 代理</button>
      </div>

      <div class="form-card">
        <label class="field">
          <span class="field-label">服务商</span>
          <select class="field-input" data-ai-provider>
            <option value="openai" ${config.provider === 'openai' ? 'selected' : ''}>OpenAI 兼容</option>
            <option value="anthropic" ${config.provider === 'anthropic' ? 'selected' : ''}>Anthropic</option>
            <option value="custom" ${config.provider === 'custom' ? 'selected' : ''}>自定义</option>
          </select>
        </label>
        <label class="field">
          <span class="field-label">Base URL（可选）</span>
          <input class="field-input" data-ai-base maxlength="200"
            placeholder="https://api.openai.com/v1" value="${escapeHtml(config.baseUrl || '')}">
        </label>
        <label class="field">
          <span class="field-label">模型</span>
          <input class="field-input" data-ai-model maxlength="80"
            placeholder="例如：gpt-4o-mini" value="${escapeHtml(config.model || '')}">
        </label>
        <label class="field">
          <span class="field-label">API Key</span>
          <input class="field-input" type="password" data-ai-key maxlength="200"
            placeholder="只保存在这台设备" value="${escapeHtml(config.apiKey || '')}">
        </label>
        <label class="field">
          <span class="field-label">Worker 代理地址（可选）</span>
          <input class="field-input" data-ai-proxy maxlength="200"
            placeholder="https://your-worker.example.com" value="${escapeHtml(config.proxyUrl || '')}">
        </label>
      </div>

      <button class="primary-btn" type="button" data-save-ai>保存设置</button>
      <p class="more-note">初版只保存配置，Art 生图与 AI 解牌会读取这些参数；真实请求会在后续接入。</p>
    `;
  }

  async function save() {
    try {
      config = {
        mode: config.mode,
        provider: el.querySelector('[data-ai-provider]').value,
        baseUrl: el.querySelector('[data-ai-base]').value.trim(),
        model: el.querySelector('[data-ai-model]').value.trim(),
        apiKey: el.querySelector('[data-ai-key]').value.trim(),
        proxyUrl: el.querySelector('[data-ai-proxy]').value.trim()
      };
      await setMeta('aiConfig', { ...config, updatedAt: Date.now() });
      showToast('AI 设置已保存');
    } catch (error) {
      showToast(error.message || '保存失败');
    }
  }

  (async () => {
    try {
      const stored = await getMeta('aiConfig');
      if (stored && typeof stored === 'object') config = { ...config, ...stored };
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      render();
    }
  })();

  return el;
}

function callPage() {
  const el = document.createElement('section');
  el.className = 'view-page more-page call-page';
  el.innerHTML = subpageHeader({ title: '通话', subtitle: '初版入口', back: '#/more' });
  bindBack(el, '#/more');

  let contact = null;
  let avatar = '';

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) return;
    if (event.target.closest('[data-create-contact]')) {
      location.hash = '#/settings/contact/new';
      return;
    }
    if (event.target.closest('[data-call]')) {
      showToast('通话功能初版入口，实时语音尚未接入');
    }
    if (event.target.closest('[data-open-chat]')) {
      if (contact) location.hash = `#/chat/${encodeURIComponent(contact.id)}`;
    }
  });

  function render() {
    if (!contact) {
      el.innerHTML = `
        ${subpageHeader({ title: '通话', subtitle: '初版入口', back: '#/more' })}
        ${emptyBlock({
          iconName: 'phone',
          title: '还没有联系人',
          desc: '先创建联系人，通话入口才有对象。',
          actionLabel: '创建联系人',
          action: 'create-contact'
        })}
      `;
      return;
    }

    el.innerHTML = `
      ${subpageHeader({ title: '通话', subtitle: '初版入口', back: '#/more' })}
      <div class="call-card">
        <span class="avatar avatar-lg">${avatar}</span>
        <strong>${escapeHtml(contact.name)}</strong>
        <span>实时语音尚未接入</span>
        <button class="call-btn" type="button" data-call aria-label="呼叫">
          ${icon('phone', { size: 26 })}
        </button>
        <button class="data-btn" type="button" data-open-chat>回到聊天</button>
      </div>
      <p class="more-note">初版先放入口；后续可以接 WebRTC 或系统通话。</p>
    `;
  }

  (async () => {
    try {
      contact = await getActiveContact();
      avatar = contact
        ? await avatarContent(contact.avatarMediaId, { alt: contact.name })
        : '';
      if (!el.isConnected) return;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      render();
    }
  })();

  return el;
}

export function renderMore({ segments = [] } = {}) {
  const sub = segments[1] || '';
  switch (sub) {
    case 'goods':
      return goodsPage();
    case 'pomodoro':
      return pomodoroPage();
    case 'dreams':
      return dreamsPage();
    case 'gifts':
      return giftsPage();
    case 'interaction':
      return interactionPage();
    case 'art':
      return artPage();
    case 'ai':
      return aiSettingsPage();
    case 'call':
      return callPage();
    default:
      return menuPage();
  }
}
