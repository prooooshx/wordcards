import { icon } from '../components/icons.js';
import { showSheet } from '../components/sheet.js';
import { showToast } from '../components/toast.js';
import { bindBack, emptyBlock, subpageHeader } from '../components/page.js';
import { avatarContent } from '../components/avatar.js';
import { getContacts, getProfile } from '../store/contacts.js';
import { addEntry, deleteEntry, getEntries, updateEntry } from '../store/entries.js';
import { getThumbURL, saveChatImage } from '../store/media.js';
import { getCardsByModule } from '../store/repos.js';
import { formatRelativeTime } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';

function commentId() {
  if (globalThis.crypto?.randomUUID) return `comment_${crypto.randomUUID()}`;
  return `comment_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function renderMoments() {
  const el = document.createElement('section');
  el.className = 'view-page moments-page';
  el.innerHTML = subpageHeader({ title: '朋友圈', subtitle: '加载中…', back: '#/home' });

  bindBack(el, '#/home');

  let moments = [];
  let contacts = [];
  let contactMap = new Map();
  let avatars = new Map();
  let profile = { name: '我', avatarMediaId: null };
  let profileAvatar = '';

  el.addEventListener('click', async (event) => {
    if (event.target.closest('[data-back]')) return;

    if (event.target.closest('[data-compose]')) {
      openComposer();
      return;
    }
    if (event.target.closest('[data-contact-post]')) {
      await createContactMoment();
      return;
    }

    const like = event.target.closest('[data-like]');
    if (like) {
      await toggleLike(like.dataset.like);
      return;
    }

    const comment = event.target.closest('[data-comment]');
    if (comment) {
      openComment(comment.dataset.comment);
      return;
    }

    const del = event.target.closest('[data-delete-moment]');
    if (del) {
      confirmDelete(del.dataset.deleteMoment);
    }
  });

  function authorInfo(authorId) {
    if (authorId === 'user') {
      return { name: profile.name || '我', avatar: profileAvatar };
    }
    const contact = contactMap.get(authorId);
    return {
      name: contact?.name || '联系人',
      avatar: avatars.get(authorId) || ''
    };
  }

  function commentName(authorId) {
    if (authorId === 'user') return profile.name || '我';
    return contactMap.get(authorId)?.name || '联系人';
  }

  function momentCard(moment) {
    const author = authorInfo(moment.authorId);
    const likes = Array.isArray(moment.likes) ? moment.likes : [];
    const comments = Array.isArray(moment.comments) ? moment.comments : [];
    const liked = likes.includes('user');
    const own = moment.authorId === 'user';

    return `
      <article class="moment-card" data-moment="${escapeHtml(moment.id)}">
        <header class="moment-head">
          <span class="avatar avatar-sm">${author.avatar}</span>
          <span class="moment-head-copy">
            <strong>${escapeHtml(author.name)}</strong>
            <span>${escapeHtml(formatRelativeTime(moment.createdAt))}</span>
          </span>
          ${own
            ? `<button class="icon-btn-sm is-danger" type="button"
                data-delete-moment="${escapeHtml(moment.id)}" aria-label="删除动态">
                ${icon('trash', { size: 15 })}
              </button>`
            : ''}
        </header>

        ${moment.text ? `<p class="moment-text">${escapeHtml(moment.text)}</p>` : ''}
        ${moment.mediaId
          ? `<div class="moment-image-wrap"><img class="moment-image"
              data-moment-image="${escapeHtml(moment.mediaId)}" alt="朋友圈图片"></div>`
          : ''}

        <div class="moment-actions">
          <button class="moment-action ${liked ? 'is-liked' : ''}" type="button"
            data-like="${escapeHtml(moment.id)}" aria-label="${liked ? '取消点赞' : '点赞'}">
            ${icon(liked ? 'heartFilled' : 'heart', { size: 16 })}
            <span>${likes.length || '赞'}</span>
          </button>
          <button class="moment-action" type="button"
            data-comment="${escapeHtml(moment.id)}" aria-label="评论">
            ${icon('chat', { size: 16 })}
            <span>${comments.length || '评论'}</span>
          </button>
        </div>

        ${comments.length
          ? `<div class="moment-comments">${comments.map((item) => `
              <p><strong>${escapeHtml(commentName(item.authorId))}</strong>：${escapeHtml(item.text)}</p>
            `).join('')}</div>`
          : ''}
      </article>
    `;
  }

  function render() {
    el.innerHTML = `
      ${subpageHeader({
        title: '朋友圈',
        subtitle: `${moments.length} 条动态`,
        back: '#/home',
        action: `<button class="icon-btn is-accent" type="button" data-compose aria-label="发一条动态">${icon('edit', { size: 20 })}</button>`
      })}

      <button class="moment-contact-btn" type="button" data-contact-post>
        ${icon('sparkles', { size: 17 })} 让 TA 发一条朋友圈
      </button>

      ${moments.length
        ? `<div class="moment-list">${moments.map(momentCard).join('')}</div>`
        : emptyBlock({
          iconName: 'more',
          title: '朋友圈还是空的',
          desc: '发一条动态，或者让 TA 从「朋友圈」字卡里选一句发出来。',
          actionLabel: '发第一条动态',
          action: 'compose'
        })}
    `;
    hydrateImages();
  }

  function hydrateImages() {
    el.querySelectorAll('img[data-moment-image]').forEach((image) => {
      const id = image.dataset.momentImage;
      getThumbURL(id).then((url) => {
        if (url && image.isConnected) image.src = url;
      }).catch(() => {});
    });
  }

  async function toggleLike(id) {
    const moment = moments.find((item) => item.id === id);
    if (!moment) return;
    const likes = new Set(Array.isArray(moment.likes) ? moment.likes : []);
    if (likes.has('user')) likes.delete('user');
    else likes.add('user');

    try {
      const updated = await updateEntry(id, { likes: [...likes] });
      moments = moments.map((item) => (item.id === id ? { ...item, likes: updated.likes } : item));
      render();
    } catch (error) {
      console.error(error);
      showToast(error.message || '操作失败');
    }
  }

  function openComment(id) {
    const moment = moments.find((item) => item.id === id);
    if (!moment) return;

    showSheet({
      title: '评论',
      body: `
        <div class="sheet-form">
          <label class="field">
            <span class="field-label">说点什么</span>
            <textarea class="field-textarea" data-comment-text rows="3" maxlength="200"
              placeholder="写下你的评论…"></textarea>
          </label>
          <p class="form-error" data-error hidden></p>
        </div>
      `,
      actionLabel: '发送',
      cancelLabel: '取消',
      onAction: async ({ sheet }) => {
        const textEl = sheet.querySelector('[data-comment-text]');
        const text = textEl.value.trim();
        const errorEl = sheet.querySelector('[data-error]');
        if (!text) {
          errorEl.hidden = false;
          errorEl.textContent = '评论不能为空';
          return false;
        }
        const comments = [
          ...(Array.isArray(moment.comments) ? moment.comments : []),
          { id: commentId(), authorId: 'user', text, createdAt: Date.now() }
        ];
        try {
          await updateEntry(id, { comments });
          moments = moments.map((item) => (item.id === id ? { ...item, comments } : item));
          render();
          return true;
        } catch (error) {
          console.error(error);
          errorEl.hidden = false;
          errorEl.textContent = error.message || '评论失败';
          return false;
        }
      }
    });
  }

  function confirmDelete(id) {
    showSheet({
      title: '删除这条动态？',
      body: '<p class="sheet-note">删除后无法恢复，图片也会从动态里移除。</p>',
      actionLabel: '删除',
      cancelLabel: '取消',
      danger: true,
      onAction: async () => {
        try {
          await deleteEntry(id);
          moments = moments.filter((item) => item.id !== id);
          render();
          showToast('已删除');
          return true;
        } catch (error) {
          showToast(error.message || '删除失败');
          return false;
        }
      }
    });
  }

  function openComposer() {
    let pendingFile = null;
    const sheet = showSheet({
      title: '发一条朋友圈',
      body: `
        <div class="sheet-form">
          <label class="field">
            <span class="field-label">内容</span>
            <textarea class="field-textarea" data-moment-text rows="4" maxlength="500"
              placeholder="记录此刻…"></textarea>
          </label>
          <button class="moment-pick-image" type="button" data-pick-image>
            ${icon('image', { size: 18 })} <span data-image-label>添加图片</span>
          </button>
          <input type="file" accept="image/*" hidden data-moment-file>
          <p class="form-error" data-error hidden></p>
        </div>
      `,
      actionLabel: '发布',
      cancelLabel: '取消',
      onAction: async ({ sheet: sheetEl }) => {
        const text = sheetEl.querySelector('[data-moment-text]').value.trim();
        const errorEl = sheetEl.querySelector('[data-error]');
        if (!text && !pendingFile) {
          errorEl.hidden = false;
          errorEl.textContent = '写点内容或选一张图片';
          return false;
        }

        try {
          let mediaId = null;
          if (pendingFile) mediaId = await saveChatImage(pendingFile);
          await addEntry('moment', { authorId: 'user', text, mediaId });
          await load();
          showToast('已发布');
          return true;
        } catch (error) {
          console.error(error);
          errorEl.hidden = false;
          errorEl.textContent = error.message || '发布失败';
          return false;
        }
      }
    });

    if (!sheet) return;
    const fileInput = sheet.overlay.querySelector('[data-moment-file]');
    const label = sheet.overlay.querySelector('[data-image-label]');
    sheet.overlay.querySelector('[data-pick-image]')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      pendingFile = fileInput.files?.[0] || null;
      if (label) label.textContent = pendingFile ? `已选择：${pendingFile.name}` : '添加图片';
    });
  }

  async function createContactMoment() {
    if (!contacts.length) {
      showToast('先创建一个联系人');
      return;
    }

    try {
      const cards = (await getCardsByModule('moments')).filter((card) => card.enabled && card.text);
      if (!cards.length) {
        showToast('「朋友圈」字卡库还没有可用内容');
        return;
      }
      const contact = contacts[Math.floor(Math.random() * contacts.length)];
      const card = cards[Math.floor(Math.random() * cards.length)];
      await addEntry('moment', {
        authorId: contact.id,
        text: card.text,
        meta: { cardId: card.id }
      });
      await load();
      showToast(`${contact.name} 发了一条朋友圈`);
    } catch (error) {
      console.error(error);
      showToast(error.message || '发送失败');
    }
  }

  async function load() {
    try {
      const [entries, allContacts, profileData] = await Promise.all([
        getEntries('moment', { descending: true }),
        getContacts(),
        getProfile()
      ]);

      const [avatarPairs, profileAvatarHtml] = await Promise.all([
        Promise.all(allContacts.map(async (contact) => [
          contact.id,
          await avatarContent(contact.avatarMediaId, { alt: contact.name })
        ])),
        avatarContent(profileData.avatarMediaId, { alt: profileData.name })
      ]);

      if (!el.isConnected) return;

      moments = entries;
      contacts = allContacts;
      contactMap = new Map(allContacts.map((contact) => [contact.id, contact]));
      avatars = new Map(avatarPairs);
      profile = profileData;
      profileAvatar = profileAvatarHtml;
      render();
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = `${subpageHeader({ title: '朋友圈', back: '#/home' })}${emptyBlock({
        iconName: 'database',
        title: '朋友圈加载失败',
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
