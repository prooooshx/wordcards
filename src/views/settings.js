import { APP } from '../config.js';
import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { escapeHtml } from '../utils/html.js';
import { formatClock, formatRelativeTime, dayKey } from '../utils/date.js';
import { getActiveContact, getProfile } from '../store/contacts.js';
import {
  getLastExportAt,
  getSoundSettings,
  saveSoundSettings
} from '../store/preferences.js';
import { clearSoundCache, playReceive } from '../services/sound.js';
import { renderContactForm, renderContactList, renderProfile } from './contacts.js';
import { renderDataPage } from './data.js';

function row({ iconName, label, value = '', action, toggle = false, dataKey = '' }) {
  const showValue = Boolean(value) || Boolean(dataKey);
  return `
    <button class="settings-row" type="button" data-action="${action}">
      <span class="row-icon" aria-hidden="true">${icon(iconName, { size: 21 })}</span>
      <span class="row-label">${label}</span>
      ${showValue
        ? `<span class="row-value"${dataKey ? ` data-value="${dataKey}"` : ''}>${escapeHtml(value || '…')}</span>`
        : ''}
      ${toggle
        ? '<span class="switch is-on" aria-hidden="true"></span>'
        : `<span class="row-chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>`}
    </button>
  `;
}

const INSTALL_BODY = `
  <div class="sheet-steps">
    <div class="sheet-step"><span class="step-num">1</span><span>用 Safari 打开本站。</span></div>
    <div class="sheet-step"><span class="step-num">2</span><span>点击底部工具栏的「分享」按钮。</span></div>
    <div class="sheet-step"><span class="step-num">3</span><span>向下找到「添加到主屏幕」并确认。</span></div>
    <div class="sheet-step"><span class="step-num">4</span><span>之后从主屏幕图标进入，即可全屏使用。</span></div>
  </div>
  <p class="sheet-note">建议固定从主屏幕进入，避免 Safari 与主屏幕两个入口看到不同的本地数据。</p>
`;

const PRIVACY_BODY = `
  <p>聊天、图片、联系人、字卡和打卡记录都只保存在这台 iPhone 的浏览器本地数据库里，不会上传到 GitHub 或任何服务器。</p>
  <p>代价是：删除网站数据、系统清理或更换手机都可能丢失。请定期在「导出 / 导入数据」里备份到文件 App 或 iCloud。</p>
`;

export function renderSettings({ segments = [] } = {}) {
  const sub = segments[1] || null;

  if (sub === 'contacts') return renderContactList();
  if (sub === 'contact') return renderContactForm({ id: segments[2] });
  if (sub === 'profile') return renderProfile();
  if (sub === 'data') return renderDataPage();

  return renderSettingsMain();
}

function renderSettingsMain() {
  const el = document.createElement('section');
  el.className = 'view-page settings-page';

  el.innerHTML = `
    <header class="page-head">
      <h1>设置</h1>
    </header>

    <section class="settings-group">
      ${row({ iconName: 'user', label: '联系人 / 桌面', value: '', dataKey: 'contact', action: 'contacts' })}
      ${row({ iconName: 'smile', label: '个人资料', value: '', dataKey: 'profile', action: 'profile' })}
      ${row({ iconName: 'chat', label: '回复设置', action: 'reply' })}
      ${row({ iconName: 'volume', label: '音效设置', value: '', dataKey: 'sound', action: 'sound' })}
    </section>

    <section class="settings-group">
      ${row({ iconName: 'moon', label: '深色模式', action: 'theme', toggle: true })}
    </section>

    <section class="settings-group">
      ${row({ iconName: 'download', label: '导出 / 导入数据', value: '', dataKey: 'backup', action: 'backup' })}
      ${row({ iconName: 'database', label: '管理数据', action: 'storage' })}
      ${row({ iconName: 'sparkles', label: 'AI 设置', action: 'ai' })}
    </section>

    <section class="settings-group">
      ${row({ iconName: 'phone', label: '添加到主屏幕', action: 'install' })}
      ${row({ iconName: 'shield', label: '隐私说明', action: 'privacy' })}
      ${row({ iconName: 'info', label: '关于', value: `v${APP.version}`, action: 'about' })}
    </section>

    <p class="settings-foot">数据只保存在这台设备 · 记得定期导出备份</p>
  `;

  el.addEventListener('click', async (event) => {
    const target = event.target.closest('[data-action]');
    if (!target) return;

    switch (target.dataset.action) {
      case 'contacts':
        location.hash = '#/settings/contacts';
        break;
      case 'profile':
        location.hash = '#/settings/profile';
        break;
      case 'reply': {
        const contact = await getActiveContact();
        if (!contact) {
          showToast('先创建一个联系人');
          location.hash = '#/settings/contacts';
          break;
        }
        location.hash = `#/settings/contact/${encodeURIComponent(contact.id)}`;
        showToast('在联系人资料里调整回复');
        break;
      }
      case 'sound':
        openSoundSheet();
        break;
      case 'backup':
      case 'storage':
        location.hash = '#/settings/data';
        break;
      case 'ai':
        location.hash = '#/more/ai';
        break;
      case 'install':
        showSheet({ title: '添加到主屏幕', body: INSTALL_BODY });
        break;
      case 'privacy':
        showSheet({ title: '隐私说明', body: PRIVACY_BODY });
        break;
      case 'about':
        showSheet({
          title: '关于',
          body: `
            <p>${escapeHtml(APP.title)} v${escapeHtml(APP.version)}</p>
            <p>当前已接入联系人、首页、字卡库、聊天、信箱、群聊、朋友圈、日历、纪念日、占卜、收藏与更多功能初版。AI 真实请求、场景贴图等细节会继续细化。</p>
          `
        });
        break;
      case 'theme':
        showToast('当前固定深色主题');
        break;
      default:
        showToast('该设置将在后续版本开放');
    }
  });

  (async () => {
    try {
      const [contact, profile, sound, lastExport] = await Promise.all([
        getActiveContact(),
        getProfile(),
        getSoundSettings(),
        getLastExportAt()
      ]);
      if (!el.isConnected) return;

      const contactEl = el.querySelector('[data-value="contact"]');
      if (contactEl) contactEl.textContent = contact?.name || '未设置';

      const profileEl = el.querySelector('[data-value="profile"]');
      if (profileEl) profileEl.textContent = profile.name || '我';

      const soundEl = el.querySelector('[data-value="sound"]');
      if (soundEl) {
        soundEl.textContent = sound.enabled
          ? `开 · ${Math.round(sound.volume * 100)}%`
          : '关';
      }

      const backupEl = el.querySelector('[data-value="backup"]');
      if (backupEl) backupEl.textContent = backupLabel(lastExport);
    } catch (error) {
      console.warn('设置资料加载失败', error);
      if (!el.isConnected) return;
      for (const key of ['contact', 'profile', 'sound', 'backup']) {
        const node = el.querySelector(`[data-value="${key}"]`);
        if (node) node.textContent = '—';
      }
    }
  })();

  return el;
}

function backupLabel(timestamp) {
  if (!timestamp) return '未备份';
  if (dayKey(timestamp) === dayKey()) return `今天 ${formatClock(timestamp)}`;
  return formatRelativeTime(timestamp);
}

async function openSoundSheet() {
  let settings;
  try {
    settings = await getSoundSettings();
  } catch {
    settings = { enabled: true, volume: 0.7 };
  }

  const initial = Math.round(settings.volume * 100);
  const sheet = showSheet({
    title: '音效设置',
    body: `
      <div class="sheet-form sound-form">
        <div class="form-card-head">
          <div class="form-card-copy">
            <span class="form-card-title">消息提示音</span>
            <p class="form-card-desc">发送和收到消息时播放轻提示音</p>
          </div>
          <button class="switch ${settings.enabled ? 'is-on' : ''}" type="button" role="switch"
            aria-checked="${settings.enabled}" data-sound-toggle aria-label="启用音效"></button>
        </div>
        <label class="field">
          <span class="field-label">音量</span>
          <input class="sound-range" type="range" min="0" max="100" step="5"
            value="${initial}" data-sound-volume>
          <span class="field-hint" data-sound-level>${initial}%</span>
        </label>
        <p class="sheet-note">音量设为 0 等同关闭声音；提示音由浏览器本地合成，不会联网。</p>
      </div>
    `,
    actionLabel: '保存',
    cancelLabel: '取消',
    onAction: async ({ sheet: sheetEl }) => {
      const toggle = sheetEl.querySelector('[data-sound-toggle]');
      const range = sheetEl.querySelector('[data-sound-volume]');
      if (!toggle || !range) return true;

      const enabled = toggle.classList.contains('is-on');
      const volume = Number(range.value) / 100;
      await saveSoundSettings({ enabled, volume });
      clearSoundCache();
      showToast('音效设置已保存');

      const soundEl = document.querySelector('[data-value="sound"]');
      if (soundEl) {
        soundEl.textContent = enabled ? `开 · ${Math.round(volume * 100)}%` : '关';
      }

      if (enabled && volume > 0) playReceive();
      return true;
    }
  });

  if (!sheet) return;

  const toggle = sheet.overlay.querySelector('[data-sound-toggle]');
  const range = sheet.overlay.querySelector('[data-sound-volume]');
  const level = sheet.overlay.querySelector('[data-sound-level]');

  toggle?.addEventListener('click', () => {
    const enabled = toggle.classList.toggle('is-on');
    toggle.setAttribute('aria-checked', String(enabled));
  });

  range?.addEventListener('input', () => {
    if (level) level.textContent = `${range.value}%`;
  });
}
