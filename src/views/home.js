import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { showSheet } from '../components/sheet.js';
import { avatarContent } from '../components/avatar.js';
import { daysTogether, formatDotDate, hashString, todayKey } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';
import {
  getActiveContact,
  getContacts,
  getProfile,
  setActiveContactId
} from '../store/contacts.js';
import { getCheckinState, toggleCheckin } from '../store/checkins.js';
import { getCardsByModule } from '../store/repos.js';
import { getLastExportAt } from '../store/preferences.js';
import { ensureSeed } from '../store/seed.js';

const FEATURE_ITEMS = [
  { id: 'chat', label: '聊天', icon: 'chat' },
  { id: 'group', label: '群聊', icon: 'group' },
  { id: 'mail', label: '信箱', icon: 'mail' },
  { id: 'moments', label: '朋友圈', icon: 'more' },
  { id: 'calendar', label: '日历', icon: 'calendar' },
  { id: 'anniversary', label: '纪念', icon: 'heart' },
  { id: 'tarot', label: '占卜', icon: 'sparkles' },
  { id: 'favorites', label: '收藏', icon: 'bookmark' }
];

export function renderHome() {
  const el = document.createElement('section');
  el.className = 'view-page home-page';
  el.innerHTML = homeSkeleton();

  let state = null;

  el.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action], [data-feature]');
    if (!target) return;

    if (target.dataset.feature) {
      if (target.dataset.feature === 'chat') {
        if (!state?.contact) {
          showToast('先创建一个联系人');
          location.hash = '#/settings/contact/new';
          return;
        }
        location.hash = `#/chat/${encodeURIComponent(state.contact.id)}`;
        return;
      }

      if (target.dataset.feature === 'mail') {
        if (!state?.contact) {
          showToast('先创建一个联系人');
          location.hash = '#/settings/contact/new';
          return;
        }
        location.hash = '#/mail';
        return;
      }

      const routes = {
        group: '#/group',
        moments: '#/moments',
        calendar: '#/calendar',
        anniversary: '#/anniversary',
        tarot: '#/tarot',
        favorites: '#/favorites'
      };
      if (routes[target.dataset.feature]) {
        location.hash = routes[target.dataset.feature];
        return;
      }

      showToast('即将上线');
      return;
    }

    switch (target.dataset.action) {
      case 'switch-contact':
        openContactSwitcher(el, () => state);
        break;
      case 'profile':
        location.hash = '#/settings/profile';
        break;
      case 'create-contact':
        location.hash = '#/settings/contact/new';
        break;
      case 'checkin':
        await handleCheckin(el, state);
        break;
      case 'backup':
        location.hash = '#/settings/data';
        break;
      case 'more':
        location.hash = '#/more';
        break;
      default:
        break;
    }
  });

  async function load({ silent = false } = {}) {
    if (!silent) el.innerHTML = homeSkeleton();

    try {
      const data = await loadHomeData();
      if (!el.isConnected) return;
      state = data;
      el.innerHTML = renderHomeContent(data);
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      state = null;
      el.innerHTML = renderError(error);
      el.querySelector('[data-retry]')?.addEventListener('click', () => load());
    }
  }

  async function handleCheckin(host, current) {
    try {
      const result = await toggleCheckin(todayKey());
      showToast(result.checked ? '打卡成功' : '已取消打卡');
      await load({ silent: true });
    } catch (error) {
      showToast(error.message || '打卡失败');
      console.warn(error);
    }
  }

  async function openContactSwitcher(host, getState) {
    const current = getState();
    const contacts = current?.contacts || [];
    const activeId = current?.contact?.id;
    const avatars = await Promise.all(
      contacts.map((contact) => avatarContent(contact.avatarMediaId, { alt: contact.name }))
    );

    const body = `
      <div class="switcher-list">
        ${contacts.map((contact, index) => `
          <button class="switcher-row" type="button" data-switch="${contact.id}">
            <span class="avatar avatar-xs">${avatars[index]}</span>
            <span class="switcher-name">${escapeHtml(contact.name)}</span>
            ${contact.id === activeId ? `<span class="switcher-check">${icon('check', { size: 16 })}</span>` : ''}
          </button>
        `).join('')}
      </div>
      <div class="switcher-actions">
        <button class="switcher-link" type="button" data-manage>管理联系人</button>
        <button class="switcher-link" type="button" data-new>新建联系人</button>
      </div>
    `;

    const sheet = showSheet({
      title: '切换联系人',
      body,
      actionLabel: '关闭'
    });
    if (!sheet) return;

    sheet.overlay.addEventListener('click', async (event) => {
      const switchButton = event.target.closest('[data-switch]');

      if (switchButton) {
        await setActiveContactId(switchButton.dataset.switch);
        sheet.close();
        await load({ silent: true });
        return;
      }

      if (event.target.closest('[data-manage]')) {
        sheet.close();
        location.hash = '#/settings/contacts';
        return;
      }

      if (event.target.closest('[data-new]')) {
        sheet.close();
        location.hash = '#/settings/contact/new';
      }
    });
  }

  load();
  return el;
}

async function loadHomeData() {
  const quotesPromise = ensureSeed()
    .then(() => getCardsByModule('daily_quote'))
    .catch((error) => {
      console.warn('今日寄语加载失败', error);
      return [];
    });

  const [contacts, contact, profile, checkin, quotes, lastExportAt] = await Promise.all([
    getContacts(),
    getActiveContact(),
    getProfile(),
    getCheckinState(),
    quotesPromise,
    getLastExportAt().catch(() => null)
  ]);

  const enabledQuotes = quotes.filter((card) => card.enabled && card.text);
  const quoteIndex = enabledQuotes.length
    ? hashString(todayKey()) % enabledQuotes.length
    : -1;
  const dailyQuote = quoteIndex >= 0
    ? enabledQuotes[quoteIndex].text
    : '今天也要好好爱自己。';

  const [contactAvatar, profileAvatar] = await Promise.all([
    contact ? avatarContent(contact.avatarMediaId, { alt: contact.name }) : Promise.resolve(''),
    avatarContent(profile.avatarMediaId, { alt: profile.name })
  ]);

  return {
    contacts,
    contact,
    profile,
    checkin,
    dailyQuote,
    contactAvatar,
    profileAvatar,
    lastExportAt,
    letterUnread: contacts.reduce(
      (sum, item) => sum + (Number(item.letterUnread) || 0),
      0
    )
  };
}

function renderHomeContent(data) {
  const {
    contacts,
    contact,
    profile,
    checkin,
    dailyQuote,
    contactAvatar,
    profileAvatar,
    lastExportAt,
    letterUnread
  } = data;

  return `
    ${contact ? renderCoupleCard({ contact, profile, contactAvatar, profileAvatar, contacts }) : renderOnboarding()}
    ${renderMiniCards(dailyQuote, checkin)}
    ${renderBackupBanner(contacts, lastExportAt)}
    ${renderCheckin(contact, checkin)}
    ${renderFeatureGrid(letterUnread)}
    <button class="more-link" type="button" data-action="more">
      更多功能 ${icon('chevronRight', { size: 15 })}
    </button>
  `;
}

function renderBackupBanner(contacts, lastExportAt) {
  if (!contacts.length) return '';

  const stale = !lastExportAt
    || Date.now() - lastExportAt > 14 * 24 * 60 * 60 * 1000;
  if (!stale) return '';

  return `
    <button class="backup-banner" type="button" data-action="backup">
      <span class="backup-banner-icon" aria-hidden="true">${icon('download', { size: 18 })}</span>
      <span class="backup-banner-copy">
        <strong>${lastExportAt ? '很久没有备份了' : '还没有备份过'}</strong>
        <span>聊天和图片只在这台设备，建议导出到文件 App 或 iCloud。</span>
      </span>
      ${icon('chevronRight', { size: 16 })}
    </button>
  `;
}

function renderCoupleCard({ contact, profile, contactAvatar, profileAvatar, contacts }) {
  const days = daysTogether(contact.togetherSince);
  const relation = contact.relationLabel ? ` · ${escapeHtml(contact.relationLabel)}` : '';

  return `
    <section class="couple-card" aria-label="联系人">
      ${contacts.length > 1 ? '<button class="couple-switch" type="button" data-action="switch-contact">切换</button>' : ''}
      <div class="couple-row">
        <div class="person">
          <button class="avatar" type="button" data-action="switch-contact" aria-label="切换联系人">
            ${contactAvatar}
          </button>
          <span class="name-slot">${contact.name ? `<span class="name-pill">${escapeHtml(contact.name)}</span>` : ''}</span>
        </div>
        <span class="heart-sep" aria-hidden="true">${icon('heart', { size: 26, strokeWidth: 1.5 })}</span>
        <div class="person">
          <button class="avatar" type="button" data-action="profile" aria-label="个人资料">
            ${profileAvatar}
          </button>
          <span class="name-slot">${profile.name ? `<span class="name-pill">${escapeHtml(profile.name)}</span>` : ''}</span>
        </div>
      </div>

      <div class="couple-divider"></div>

      <div class="days-row">
        <div class="days-main"><strong>${days}</strong><span>天</span></div>
        <div class="days-sub">${escapeHtml(formatDotDate(contact.togetherSince))} 起${relation}</div>
      </div>
    </section>
  `;
}

function renderOnboarding() {
  return `
    <section class="couple-card onboarding-card">
      <span class="onboarding-heart" aria-hidden="true">${icon('heart', { size: 32 })}</span>
      <h2>先创建一个联系人</h2>
      <p>设置 TA 的名字、头像和在一起的日子，首页就会显示你们。</p>
      <button class="onboarding-btn" type="button" data-action="create-contact">创建联系人</button>
    </section>
  `;
}

function renderMiniCards(dailyQuote, checkin) {
  return `
    <div class="mini-grid">
      <article class="mini-card">
        <span class="mini-label">今日寄语</span>
        <p class="mini-text">${escapeHtml(dailyQuote)}</p>
      </article>
      <article class="mini-card">
        <span class="mini-label">已摸鱼</span>
        <p class="mini-big">${checkin.count} <span>天</span></p>
      </article>
    </div>
  `;
}

function renderCheckin(contact, checkin) {
  return `
    <section class="checkin-card">
      <span class="checkin-badge" aria-hidden="true">${icon('heartFilled', { size: 17 })}</span>
      <p class="checkin-copy">
        <strong>${contact ? '和 TA 一起摸鱼' : '今天也要甜甜的'}</strong>${contact ? ' · 今天也要甜甜的' : ''}
      </p>
      <button class="checkin-btn" type="button" data-action="checkin">
        ${checkin.checked ? `${icon('check', { size: 14 })} 已打卡` : '打卡'}
      </button>
    </section>
  `;
}

function renderFeatureGrid(letterUnread = 0) {
  return `
    <section class="feature-grid" aria-label="功能">
      ${FEATURE_ITEMS.map((item) => `
        <button class="feature" type="button" data-feature="${item.id}" aria-label="${item.label}">
          <span class="feature-icon">
            ${icon(item.icon, { size: 25 })}
            ${item.id === 'mail' && letterUnread > 0
              ? `<span class="feature-badge">${letterUnread > 99 ? '99+' : letterUnread}</span>`
              : ''}
          </span>
          <span class="feature-label">${item.label}</span>
        </button>
      `).join('')}
    </section>
  `;
}

function homeSkeleton() {
  return `
    <div class="skeleton-card home-skeleton">
      <span class="skeleton-avatar"></span>
      <span class="skeleton-line w-55"></span>
      <span class="skeleton-line w-80"></span>
    </div>
    <div class="mini-grid">
      <div class="skeleton-card">
        <span class="skeleton-line w-80"></span>
        <span class="skeleton-line w-30"></span>
      </div>
      <div class="skeleton-card">
        <span class="skeleton-line w-55"></span>
        <span class="skeleton-line w-30"></span>
      </div>
    </div>
  `;
}

function renderError(error) {
  return `
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
      <p class="empty-title">首页数据加载失败</p>
      <p class="empty-desc">${escapeHtml(error.message || '请稍后重试')}</p>
      <button class="empty-action" type="button" data-retry>重试</button>
    </div>
  `;
}
