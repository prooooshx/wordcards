import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { showSheet } from '../components/sheet.js';
import { avatarContent } from '../components/avatar.js';
import { escapeHtml } from '../utils/html.js';
import { formatDotDate, todayKey } from '../utils/date.js';
import {
  DEFAULT_REPLY,
  createContact,
  deleteContact,
  getActiveContactId,
  getContact,
  getContacts,
  getProfile,
  normalizeReply,
  saveProfile,
  setActiveContactId,
  updateContact
} from '../store/contacts.js';
import { getLastMessage, messagePreview } from '../store/messages.js';
import { deleteMedia, saveAvatar } from '../store/media.js';

/* ------------------------------------------------------------------ */
/* Contact list                                                        */
/* ------------------------------------------------------------------ */

export function renderContactList() {
  const el = document.createElement('section');
  el.className = 'view-page settings-page contacts-page';
  el.innerHTML = loadingPage('联系人');

  (async () => {
    try {
      const [contacts, activeId] = await Promise.all([getContacts(), getActiveContactId()]);
      const [avatars, lastMessages] = await Promise.all([
        Promise.all(
          contacts.map((contact) => avatarContent(contact.avatarMediaId, { alt: contact.name }))
        ),
        Promise.all(contacts.map((contact) => getLastMessage(contact.id)))
      ]);
      if (!el.isConnected) return;

      const currentId = activeId || contacts[0]?.id || null;

      el.innerHTML = `
        <header class="subpage-head">
          <button class="icon-btn" type="button" data-back aria-label="返回设置">
            ${icon('chevronLeft', { size: 22 })}
          </button>
          <div class="subpage-title">
            <h1>联系人</h1>
            <p>${contacts.length} 位</p>
          </div>
          <button class="icon-btn is-accent" type="button" data-add aria-label="新建联系人">
            ${icon('plus', { size: 22 })}
          </button>
        </header>

        ${contacts.length ? `
          <div class="contact-list" role="list">
            ${contacts.map((contact, index) => `
              <button class="contact-row" type="button" role="listitem"
                data-contact="${contact.id}">
                <span class="avatar avatar-sm">${avatars[index]}</span>
                <span class="contact-copy">
                  <span class="contact-name">${escapeHtml(contact.name)}</span>
                  <span class="contact-sub">
                    ${lastMessages[index]
                      ? escapeHtml(messagePreview(lastMessages[index]))
                      : `${escapeHtml(formatDotDate(contact.togetherSince))} 起${contact.relationLabel ? ` · ${escapeHtml(contact.relationLabel)}` : ''}`}
                  </span>
                </span>
                ${contact.unread
                  ? `<span class="unread-badge">${contact.unread > 99 ? '99+' : contact.unread}</span>`
                  : ''}
                ${contact.id === currentId ? '<span class="active-pill">当前</span>' : ''}
                <span class="row-chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
              </button>
            `).join('')}
          </div>
          <button class="primary-btn" type="button" data-add>新建联系人</button>
        ` : `
          <div class="empty-state">
            <span class="empty-icon" aria-hidden="true">${icon('heart', { size: 26 })}</span>
            <p class="empty-title">还没有联系人</p>
            <p class="empty-desc">先创建一位联系人，首页和聊天才有对象。</p>
            <button class="empty-action" type="button" data-add>创建联系人</button>
          </div>
        `}
      `;

      el.querySelector('[data-back]').addEventListener('click', () => {
        location.hash = '#/settings';
      });
      el.querySelectorAll('[data-add]').forEach((button) => {
        button.addEventListener('click', () => {
          location.hash = '#/settings/contact/new';
        });
      });
      el.querySelectorAll('[data-contact]').forEach((button) => {
        button.addEventListener('click', () => {
          location.hash = `#/settings/contact/${encodeURIComponent(button.dataset.contact)}`;
        });
      });
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `
        <header class="subpage-head">
          <button class="icon-btn" type="button" data-back aria-label="返回设置">
            ${icon('chevronLeft', { size: 22 })}
          </button>
          <div class="subpage-title"><h1>联系人</h1></div>
          <span class="icon-btn is-ghost" aria-hidden="true"></span>
        </header>
        <div class="empty-state">
          <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
          <p class="empty-title">联系人加载失败</p>
          <p class="empty-desc">${escapeHtml(error.message || '请稍后重试')}</p>
        </div>
      `;
      el.querySelector('[data-back]')?.addEventListener('click', () => {
        location.hash = '#/settings';
      });
    }
  })();

  return el;
}

/* ------------------------------------------------------------------ */
/* Contact form                                                        */
/* ------------------------------------------------------------------ */

export function renderContactForm({ id } = {}) {
  const el = document.createElement('section');
  el.className = 'view-page settings-page contact-form-page';
  const isNew = !id || id === 'new';
  el.innerHTML = loadingPage(isNew ? '新建联系人' : '编辑联系人');

  (async () => {
    let contact = null;

    try {
      if (!isNew) {
        contact = await getContact(id);
        if (!contact) {
          el.innerHTML = notFound('找不到这个联系人');
          el.querySelector('[data-back]')?.addEventListener('click', () => {
            location.hash = '#/settings/contacts';
          });
          return;
        }
      }

      const avatar = contact
        ? await avatarContent(contact.avatarMediaId, { alt: contact.name })
        : await avatarContent(null);
      const reply = normalizeReply(contact?.reply || DEFAULT_REPLY);

      if (!el.isConnected) return;

      el.innerHTML = `
        <header class="subpage-head">
          <button class="icon-btn" type="button" data-back aria-label="返回联系人">
            ${icon('chevronLeft', { size: 22 })}
          </button>
          <div class="subpage-title">
            <h1>${isNew ? '新建联系人' : '编辑联系人'}</h1>
            <p>${isNew ? '设置 TA 的名字和你们的开始' : '修改 TA 的资料'}</p>
          </div>
          <span class="icon-btn is-ghost" aria-hidden="true"></span>
        </header>

        <div class="avatar-picker-row">
          <button class="avatar-picker" type="button" data-avatar-button aria-label="选择头像">
            <span class="avatar avatar-lg">${avatar}</span>
            <span class="avatar-edit-badge" aria-hidden="true">${icon('image', { size: 14 })}</span>
          </button>
          <span class="avatar-hint">点击更换头像</span>
          <input type="file" accept="image/*" hidden data-avatar-input>
        </div>

        <div class="form-card">
          <label class="field">
            <span class="field-label">名称</span>
            <input class="field-input" data-field="name" maxlength="24"
              placeholder="TA 的名字" value="${contact ? escapeHtml(contact.name) : ''}">
          </label>

          <label class="field">
            <span class="field-label">关系文案（可选）</span>
            <input class="field-input" data-field="relation" maxlength="30"
              placeholder="例如：和老公在一起" value="${contact ? escapeHtml(contact.relationLabel || '') : ''}">
          </label>

          <label class="field">
            <span class="field-label">在一起的日子</span>
            <input class="field-input" type="date" data-field="date"
              value="${contact ? escapeHtml(contact.togetherSince) : todayKey()}">
          </label>

          <label class="field">
            <span class="field-label">角色描述（可选）</span>
            <textarea class="field-textarea" data-field="description" maxlength="500"
              placeholder="TA 的性格、说话方式……以后可用于 AI 生图">${contact ? escapeHtml(contact.description || '') : ''}</textarea>
          </label>
        </div>

        <div class="form-card reply-card">
          <div class="form-card-head">
            <div class="form-card-copy">
              <span class="form-card-title">回复设置</span>
              <p class="form-card-desc">TA 只从「聊天」字卡里挑话回复，不接入 AI。</p>
            </div>
            <button class="switch ${reply.enabled ? 'is-on' : ''}" type="button" role="switch"
              aria-checked="${reply.enabled}" data-reply-toggle aria-label="启用自动回复"></button>
          </div>

          <div class="reply-fields ${reply.enabled ? '' : 'is-disabled'}" data-reply-fields>
            <div class="reply-row">
              <span class="field-label">回复延迟</span>
              <div class="reply-inputs">
                <input class="field-input reply-number" type="number" inputmode="numeric"
                  min="0" max="300" step="1" data-field="delayMin" value="${reply.delayMin}">
                <span class="reply-tilde">～</span>
                <input class="field-input reply-number" type="number" inputmode="numeric"
                  min="0" max="300" step="1" data-field="delayMax" value="${reply.delayMax}">
                <span class="field-hint">秒</span>
              </div>
            </div>

            <div class="reply-row">
              <span class="field-label">每次回复</span>
              <div class="reply-inputs">
                <input class="field-input reply-number" type="number" inputmode="numeric"
                  min="1" max="9" step="1" data-field="burstMin" value="${reply.burstMin}">
                <span class="reply-tilde">～</span>
                <input class="field-input reply-number" type="number" inputmode="numeric"
                  min="1" max="9" step="1" data-field="burstMax" value="${reply.burstMax}">
                <span class="field-hint">条</span>
              </div>
            </div>

            <div class="reply-row">
              <span class="field-label">已读不回</span>
              <div class="reply-inputs">
                <input class="field-input reply-number" type="number" inputmode="numeric"
                  min="0" max="100" step="1" data-field="readNoReplyChance"
                  value="${Math.round(reply.readNoReplyChance * 100)}">
                <span class="field-hint">%</span>
              </div>
            </div>
            <p class="field-hint">延迟范围 0～300 秒（最多 5 分钟），0 表示尽快回复。</p>
          </div>
        </div>

        <p class="form-error" data-error hidden></p>
        <button class="primary-btn" type="button" data-save>${isNew ? '创建联系人' : '保存修改'}</button>
        ${isNew ? '' : '<button class="danger-btn" type="button" data-delete>删除联系人</button>'}
      `;

      const picker = setupAvatarPicker(el);
      const errorEl = el.querySelector('[data-error]');
      const replyToggle = el.querySelector('[data-reply-toggle]');
      const replyFields = el.querySelector('[data-reply-fields]');

      const showError = (message) => {
        errorEl.hidden = false;
        errorEl.textContent = message;
        errorEl.scrollIntoView({ block: 'center', behavior: 'smooth' });
      };

      replyToggle.addEventListener('click', () => {
        const enabled = replyToggle.classList.toggle('is-on');
        replyToggle.setAttribute('aria-checked', String(enabled));
        replyFields.classList.toggle('is-disabled', !enabled);
      });

      const readReply = () => {
        const read = (name) => Number(el.querySelector(`[data-field="${name}"]`).value);
        const delayMin = read('delayMin');
        const delayMax = read('delayMax');
        const burstMin = read('burstMin');
        const burstMax = read('burstMax');
        const chance = read('readNoReplyChance');

        if (![delayMin, delayMax, burstMin, burstMax, chance].every(Number.isFinite)) {
          throw new Error('回复设置需要填写数字');
        }
        if (delayMin < 0 || delayMin > 300 || delayMax < 0 || delayMax > 300) {
          throw new Error('回复延迟需要在 0～300 秒之间（最多 5 分钟）');
        }
        if (delayMax < delayMin) throw new Error('最长延迟不能小于最短延迟');
        if (burstMin < 1 || burstMin > 9 || burstMax < 1 || burstMax > 9) {
          throw new Error('每次回复条数需要在 1～9 条之间');
        }
        if (burstMax < burstMin) throw new Error('最多条数不能小于最少条数');
        if (chance < 0 || chance > 100) throw new Error('已读不回概率需要在 0～100% 之间');

        return {
          enabled: replyToggle.classList.contains('is-on'),
          delayMin: Math.round(delayMin),
          delayMax: Math.round(delayMax),
          burstMin: Math.round(burstMin),
          burstMax: Math.round(burstMax),
          readNoReplyChance: chance / 100,
          cardModules: ['chat']
        };
      };

      el.querySelector('[data-back]').addEventListener('click', () => {
        picker.cleanup();
        location.hash = '#/settings/contacts';
      });

      el.querySelector('[data-save]').addEventListener('click', async (event) => {
        const button = event.currentTarget;
        if (button.disabled) return;

        const name = el.querySelector('[data-field="name"]').value.trim();
        const relationLabel = el.querySelector('[data-field="relation"]').value.trim();
        const togetherSince = el.querySelector('[data-field="date"]').value;
        const description = el.querySelector('[data-field="description"]').value.trim();

        if (!name) {
          showError('请填写联系人名称');
          return;
        }
        if (!togetherSince) {
          showError('请选择在一起的日期');
          return;
        }

        let replyConfig;
        try {
          replyConfig = readReply();
        } catch (error) {
          showError(error.message);
          return;
        }

        errorEl.hidden = true;
        button.disabled = true;
        let newAvatarId = null;
        let saved = false;

        try {
          const pendingFile = picker.getFile();
          const avatarMediaId = pendingFile
            ? (newAvatarId = await saveAvatar(pendingFile))
            : (contact?.avatarMediaId || null);

          if (isNew) {
            const created = await createContact({
              name,
              avatarMediaId,
              relationLabel,
              togetherSince,
              description,
              reply: replyConfig
            });
            saved = true;
            await setActiveContactId(created.id);
            picker.cleanup();
            showToast('联系人已创建');
            location.hash = '#/home';
          } else {
            await updateContact(contact.id, {
              name,
              avatarMediaId,
              relationLabel,
              togetherSince,
              description,
              reply: replyConfig
            });
            saved = true;
            if (contact.avatarMediaId && contact.avatarMediaId !== avatarMediaId) {
              await deleteMedia(contact.avatarMediaId).catch(() => {});
            }
            picker.cleanup();
            showToast('已保存');
            location.hash = '#/settings/contacts';
          }
        } catch (error) {
          if (!saved && newAvatarId && newAvatarId !== contact?.avatarMediaId) {
            await deleteMedia(newAvatarId).catch(() => {});
          }
          showError(error.message || '保存失败');
        } finally {
          button.disabled = false;
        }
      });

      el.querySelector('[data-delete]')?.addEventListener('click', () => {
        showSheet({
          title: '删除这个联系人？',
          body: `
            <p class="confirm-text">${escapeHtml(contact.name)}</p>
            <p class="sheet-note">联系人资料、头像和 TA 的聊天记录会一起删除，无法恢复。</p>
          `,
          actionLabel: '删除',
          cancelLabel: '取消',
          danger: true,
          onAction: async () => {
            try {
              const removed = await deleteContact(contact.id);
              if (removed?.avatarMediaId) {
                await deleteMedia(removed.avatarMediaId).catch(() => {});
              }
              picker.cleanup();
              showToast('已删除');
              location.hash = '#/settings/contacts';
              return true;
            } catch (error) {
              showToast(error.message || '删除失败');
              return false;
            }
          }
        });
      });
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = notFound(error.message || '联系人加载失败');
      el.querySelector('[data-back]')?.addEventListener('click', () => {
        location.hash = '#/settings/contacts';
      });
    }
  })();

  return el;
}

/* ------------------------------------------------------------------ */
/* Profile                                                             */
/* ------------------------------------------------------------------ */

export function renderProfile() {
  const el = document.createElement('section');
  el.className = 'view-page settings-page profile-page';
  el.innerHTML = loadingPage('个人资料');

  (async () => {
    try {
      const profile = await getProfile();
      const avatar = await avatarContent(profile.avatarMediaId, { alt: profile.name });
      if (!el.isConnected) return;

      el.innerHTML = `
        <header class="subpage-head">
          <button class="icon-btn" type="button" data-back aria-label="返回设置">
            ${icon('chevronLeft', { size: 22 })}
          </button>
          <div class="subpage-title">
            <h1>个人资料</h1>
            <p>显示在首页右侧</p>
          </div>
          <span class="icon-btn is-ghost" aria-hidden="true"></span>
        </header>

        <div class="avatar-picker-row">
          <button class="avatar-picker" type="button" data-avatar-button aria-label="选择头像">
            <span class="avatar avatar-lg">${avatar}</span>
            <span class="avatar-edit-badge" aria-hidden="true">${icon('image', { size: 14 })}</span>
          </button>
          <span class="avatar-hint">点击更换头像</span>
          <input type="file" accept="image/*" hidden data-avatar-input>
        </div>

        <div class="form-card">
          <label class="field">
            <span class="field-label">你的名字</span>
            <input class="field-input" data-field="name" maxlength="24"
              placeholder="我" value="${escapeHtml(profile.name)}">
          </label>
        </div>

        <p class="form-error" data-error hidden></p>
        <button class="primary-btn" type="button" data-save>保存</button>
      `;

      const picker = setupAvatarPicker(el);
      const errorEl = el.querySelector('[data-error]');

      el.querySelector('[data-back]').addEventListener('click', () => {
        picker.cleanup();
        location.hash = '#/settings';
      });

      el.querySelector('[data-save]').addEventListener('click', async (event) => {
        const button = event.currentTarget;
        if (button.disabled) return;

        const name = el.querySelector('[data-field="name"]').value.trim();
        button.disabled = true;
        let newAvatarId = null;

        try {
          const pendingFile = picker.getFile();
          const avatarMediaId = pendingFile
            ? (newAvatarId = await saveAvatar(pendingFile))
            : (profile.avatarMediaId || null);

          await saveProfile({ name, avatarMediaId });

          if (profile.avatarMediaId && profile.avatarMediaId !== avatarMediaId) {
            await deleteMedia(profile.avatarMediaId).catch(() => {});
          }

          picker.cleanup();
          showToast('已保存');
          location.hash = '#/settings';
        } catch (error) {
          if (newAvatarId && newAvatarId !== profile.avatarMediaId) {
            await deleteMedia(newAvatarId).catch(() => {});
          }
          errorEl.hidden = false;
          errorEl.textContent = error.message || '保存失败';
        } finally {
          button.disabled = false;
        }
      });
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = notFound(error.message || '个人资料加载失败');
      el.querySelector('[data-back]')?.addEventListener('click', () => {
        location.hash = '#/settings';
      });
    }
  })();

  return el;
}

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

function setupAvatarPicker(el) {
  const button = el.querySelector('[data-avatar-button]');
  const input = el.querySelector('[data-avatar-input]');
  const avatar = button?.querySelector('.avatar');
  let pendingFile = null;
  let previewUrl = null;

  button?.addEventListener('click', () => input?.click());

  input?.addEventListener('change', () => {
    const file = input.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      showToast('请选择图片文件');
      input.value = '';
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      showToast('图片不能超过 15MB');
      input.value = '';
      return;
    }

    pendingFile = file;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);

    if (avatar) {
      avatar.innerHTML = `<img class="avatar-img" src="${previewUrl}" alt="头像预览">`;
    }
  });

  return {
    getFile: () => pendingFile,
    cleanup: () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      previewUrl = null;
    }
  };
}

function loadingPage(title) {
  return `
    <header class="subpage-head">
      <span class="icon-btn is-ghost" aria-hidden="true"></span>
      <div class="subpage-title"><h1>${title}</h1></div>
      <span class="icon-btn is-ghost" aria-hidden="true"></span>
    </header>
    <div class="skeleton-card">
      <span class="skeleton-line w-55"></span>
      <span class="skeleton-line w-80"></span>
      <span class="skeleton-line w-30"></span>
    </div>
  `;
}

function notFound(message) {
  return `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back aria-label="返回">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="subpage-title"><h1>联系人与资料</h1></div>
      <span class="icon-btn is-ghost" aria-hidden="true"></span>
    </header>
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('user', { size: 26 })}</span>
      <p class="empty-title">${escapeHtml(message)}</p>
      <p class="empty-desc">可能已经被删除。</p>
      <button class="empty-action" type="button" data-back>返回</button>
    </div>
  `;
}
