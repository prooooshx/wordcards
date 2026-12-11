import { APP } from '../config.js';
import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { escapeHtml } from '../utils/html.js';
import { getActiveContact, getProfile } from '../store/contacts.js';
import { renderContactForm, renderContactList, renderProfile } from './contacts.js';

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
      ${row({ iconName: 'volume', label: '音效设置', action: 'sound' })}
    </section>

    <section class="settings-group">
      ${row({ iconName: 'moon', label: '深色模式', action: 'theme', toggle: true })}
    </section>

    <section class="settings-group">
      ${row({ iconName: 'download', label: '导出 / 导入数据', action: 'backup' })}
      ${row({ iconName: 'database', label: '管理数据', action: 'storage' })}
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
            <p>当前已接入联系人、首页、字卡库和聊天回复。信箱、朋友圈、备份与音效设置会在后续版本继续加入。</p>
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
      const [contact, profile] = await Promise.all([getActiveContact(), getProfile()]);
      if (!el.isConnected) return;

      const contactEl = el.querySelector('[data-value="contact"]');
      if (contactEl) contactEl.textContent = contact?.name || '未设置';

      const profileEl = el.querySelector('[data-value="profile"]');
      if (profileEl) profileEl.textContent = profile.name || '我';
    } catch (error) {
      console.warn('设置资料加载失败', error);
      if (!el.isConnected) return;
      const contactEl = el.querySelector('[data-value="contact"]');
      if (contactEl) contactEl.textContent = '—';
      const profileEl = el.querySelector('[data-value="profile"]');
      if (profileEl) profileEl.textContent = '—';
    }
  })();

  return el;
}
