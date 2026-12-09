import { APP, HOME_PLACEHOLDER } from '../config.js';
import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { daysTogether, formatDotDate } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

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

  const {
    contactName,
    userName,
    togetherSince,
    togetherLabel,
    dailyQuote,
    checkinDays,
    checkedIn
  } = HOME_PLACEHOLDER;

  const days = daysTogether(togetherSince);

  el.innerHTML = `
    <header class="topbar">
      <span class="app-name">${escapeHtml(APP.name)}</span>
    </header>

    <section class="couple-card" aria-label="联系人">
      <div class="couple-row">
        <div class="person">
          <button class="avatar" type="button" data-action="contact" aria-label="切换联系人">
            ${icon('user', { size: 36 })}
          </button>
          <span class="name-pill">${escapeHtml(contactName)}</span>
        </div>
        <span class="heart-sep" aria-hidden="true">${icon('heart', { size: 26, strokeWidth: 1.5 })}</span>
        <div class="person">
          <button class="avatar" type="button" data-action="profile" aria-label="个人资料">
            ${icon('user', { size: 36 })}
          </button>
          <span class="name-pill">${escapeHtml(userName)}</span>
        </div>
      </div>

      <div class="couple-divider"></div>

      <div class="days-row">
        <div class="days-main"><strong>${days}</strong><span>天</span></div>
        <div class="days-sub">
          ${escapeHtml(formatDotDate(togetherSince))} 起 · ${escapeHtml(togetherLabel)}
        </div>
      </div>
    </section>

    <div class="mini-grid">
      <article class="mini-card">
        <span class="mini-label">今日寄语</span>
        <p class="mini-text">${escapeHtml(dailyQuote)}</p>
      </article>
      <article class="mini-card">
        <span class="mini-label">已摸鱼</span>
        <p class="mini-big">${checkinDays} <span>天</span></p>
      </article>
    </div>

    <section class="checkin-card">
      <span class="checkin-badge" aria-hidden="true">${icon('heartFilled', { size: 17 })}</span>
      <p class="checkin-copy"><strong>和 TA 一起摸鱼</strong> · 今天也要甜甜的</p>
      <button class="checkin-btn" type="button" data-action="checkin">
        ${checkedIn ? `${icon('check', { size: 14 })} 已打卡` : '打卡'}
      </button>
    </section>

    <section class="feature-grid" aria-label="功能">
      ${FEATURE_ITEMS.map((item) => `
        <button class="feature" type="button" data-feature="${item.id}" aria-label="${item.label}">
          <span class="feature-icon">${icon(item.icon, { size: 25 })}</span>
          <span class="feature-label">${item.label}</span>
        </button>
      `).join('')}
    </section>
  `;

  el.addEventListener('click', (event) => {
    const target = event.target.closest('[data-action], [data-feature]');
    if (!target) return;

    if (target.dataset.feature) {
      if (target.dataset.feature === 'chat') {
        showToast('聊天模块正在开发中');
      } else {
        showToast('即将上线');
      }
      return;
    }

    switch (target.dataset.action) {
      case 'contact':
        showToast('联系人功能正在接入中');
        break;
      case 'profile':
        showToast('个人资料正在接入中');
        break;
      case 'checkin':
        showToast(checkedIn ? '今天已经打过卡啦' : '打卡功能正在接入中');
        break;
      default:
        break;
    }
  });

  return el;
}
