import { icon } from '../components/icons.js';
import { showToast } from '../components/toast.js';
import { showSheet } from '../components/sheet.js';
import {
  exportBackup,
  importBackup,
  markBackupExported,
  readBackupFile,
  shareBackupFile
} from '../store/backup.js';
import { summarizeBackupData } from '../store/backup-logic.js';
import { getLastExportAt } from '../store/preferences.js';
import {
  clearChatData,
  clearThumbnails,
  compressOldImages,
  getStorageSummary,
  reclaimOrphanMedia
} from '../store/storage.js';
import { clearSoundCache } from '../services/sound.js';
import { cancelAllReplies } from '../services/reply-engine.js';
import { dayKey, formatChatDate, formatClock } from '../utils/date.js';
import { escapeHtml } from '../utils/html.js';
import { formatBytes } from '../utils/format.js';

const BACKUP_WARNING_DAYS = 14;
const LARGE_BACKUP_BYTES = 200 * 1024 * 1024;

function header() {
  return `
    <header class="subpage-head">
      <button class="icon-btn" type="button" data-back aria-label="返回设置">
        ${icon('chevronLeft', { size: 22 })}
      </button>
      <div class="subpage-title">
        <h1>数据管理</h1>
        <p>备份、容量与清理</p>
      </div>
      <span class="icon-btn is-ghost" aria-hidden="true"></span>
    </header>
  `;
}

function formatBackupTime(timestamp) {
  if (!timestamp) return '从未备份';
  const suffix = dayKey(timestamp) === dayKey() ? formatClock(timestamp) : formatChatDate(timestamp);
  return `上次备份 ${suffix}`;
}

function isBackupStale(timestamp, now = Date.now()) {
  if (!timestamp) return true;
  return now - timestamp > BACKUP_WARNING_DAYS * 24 * 60 * 60 * 1000;
}

function storageRow({ iconName, label, bytes, countText }) {
  return `
    <div class="storage-row">
      <span class="storage-row-icon" aria-hidden="true">${icon(iconName, { size: 17 })}</span>
      <span class="storage-row-copy">
        <span class="storage-row-label">${label}</span>
        <span class="storage-row-count">${countText}</span>
      </span>
      <strong class="storage-row-bytes">${formatBytes(bytes)}</strong>
    </div>
  `;
}

function cleanRow({ action, iconName, label, desc, meta, danger = false }) {
  return `
    <button class="module-row ${danger ? 'is-danger' : ''}" type="button" data-clean="${action}">
      <span class="module-icon" aria-hidden="true">${icon(iconName, { size: 21 })}</span>
      <span class="module-copy">
        <span class="module-name">${label}</span>
        <span class="module-desc">${desc}</span>
      </span>
      <span class="module-count">${meta}</span>
      <span class="chev" aria-hidden="true">${icon('chevronRight', { size: 17 })}</span>
    </button>
  `;
}

function content(summary, lastExport) {
  const { breakdown, total, usage, quota, counts, cleanup } = summary;
  const percent = quota && usage
    ? Math.min(100, Math.max(1, (usage / quota) * 100))
    : Math.min(100, Math.max(1, (total / (10 * 1024 * 1024)) * 100));
  const stale = isBackupStale(lastExport);

  return `
    <section class="info-card">
      <span class="info-icon" aria-hidden="true">${icon('shield', { size: 21 })}</span>
      <div class="info-copy">
        <strong>数据只保存在这台设备</strong>
        <p>删除网站数据、系统清理或换手机都可能丢失，建议定期导出到文件 App 或 iCloud。</p>
      </div>
    </section>

    <section class="data-card">
      <div class="data-card-head">
        <span class="data-card-title">备份</span>
        <span class="data-badge ${stale ? 'is-warn' : ''}">${escapeHtml(formatBackupTime(lastExport))}</span>
      </div>
      <p class="data-card-desc">导出完整数据压缩包；导入时按记录合并，较新的记录会保留。</p>
      ${stale ? '<p class="data-warning">超过 14 天没有备份，建议现在导出一次。</p>' : ''}
      <button class="primary-btn" type="button" data-export>导出备份</button>
      <div class="data-action-row">
        <button class="data-btn" type="button" data-import="merge">导入（合并）</button>
        <button class="data-btn is-danger" type="button" data-import="replace">覆盖导入</button>
      </div>
      <p class="field-hint">覆盖导入会清空本机现有数据。API Key 等敏感设置不会写入备份。</p>
      <input type="file" hidden data-import-file accept=".json,.gz,application/json,application/gzip,application/x-gzip">
    </section>

    <section class="data-card">
      <div class="storage-head">
        <span class="data-card-title">存储占用</span>
        <strong class="storage-total">${formatBytes(total)}</strong>
      </div>
      <div class="storage-bar" aria-hidden="true"><span style="width:${percent.toFixed(1)}%"></span></div>
      <p class="storage-sub">
        ${usage !== null
          ? `浏览器已用 ${formatBytes(usage)}${quota ? ` · 可用 ${formatBytes(quota)}` : ''}`
          : '浏览器未提供整体容量信息'}
      </p>

      <div class="storage-list">
        ${storageRow({
          iconName: 'chat',
          label: '聊天消息',
          bytes: breakdown.messages.bytes,
          countText: `${counts.messages} 条`
        })}
        ${storageRow({
          iconName: 'image',
          label: '图片与头像',
          bytes: breakdown.media.bytes,
          countText: `${counts.media} 个文件`
        })}
        ${storageRow({
          iconName: 'cards',
          label: '字卡',
          bytes: breakdown.cards.bytes,
          countText: `${counts.cards} 张`
        })}
        ${storageRow({
          iconName: 'mail',
          label: '信件',
          bytes: breakdown.letters.bytes,
          countText: `${counts.letters} 封`
        })}
        ${storageRow({
          iconName: 'sparkles',
          label: '功能记录',
          bytes: breakdown.entries.bytes,
          countText: `${counts.entries} 条`
        })}
        ${storageRow({
          iconName: 'user',
          label: '联系人',
          bytes: breakdown.contacts.bytes,
          countText: `${counts.contacts} 位`
        })}
        ${storageRow({
          iconName: 'database',
          label: '其他数据',
          bytes: breakdown.other.bytes,
          countText: '设置与预留模块'
        })}
      </div>
    </section>

    <section class="data-card">
      <div class="data-card-head">
        <span class="data-card-title">清理</span>
      </div>
      <p class="data-card-desc">清理不会删除字卡和联系人资料。</p>
      <div class="module-list data-clean-list">
        ${cleanRow({
          action: 'thumbs',
          iconName: 'image',
          label: '清理缩略图',
          desc: '删除图片的小尺寸缓存，需要时从原图重新生成',
          meta: `${cleanup.thumbnails.count} 项 · ${formatBytes(cleanup.thumbnails.bytes)}`
        })}
        ${cleanRow({
          action: 'old',
          iconName: 'clock',
          label: '压缩旧聊天图片',
          desc: `${cleanup.oldImages.days} 天前的原图替换为缩略图，聊天文字不变`,
          meta: `${cleanup.oldImages.count} 张 · ${formatBytes(cleanup.oldImages.bytes)}`
        })}
        ${cleanRow({
          action: 'orphans',
          iconName: 'database',
          label: '回收孤立图片',
          desc: '删除没有被聊天、联系人或个人资料引用的图片',
          meta: `${cleanup.orphans.count} 个 · ${formatBytes(cleanup.orphans.bytes)}`
        })}
        ${cleanRow({
          action: 'messages',
          iconName: 'trash',
          label: '清空聊天记录',
          desc: '文字与聊天图片一起删除，联系人和字卡保留',
          meta: `${cleanup.messages.count} 条`,
          danger: true
        })}
      </div>
    </section>
  `;
}

function loadingContent() {
  return `
    <div class="skeleton-card">
      <span class="skeleton-line w-55"></span>
      <span class="skeleton-line w-80"></span>
      <span class="skeleton-line w-30"></span>
    </div>
    <div class="skeleton-card">
      <span class="skeleton-line w-80"></span>
      <span class="skeleton-line w-55"></span>
    </div>
  `;
}

function errorContent(error) {
  return `
    <div class="empty-state">
      <span class="empty-icon" aria-hidden="true">${icon('database', { size: 26 })}</span>
      <p class="empty-title">数据加载失败</p>
      <p class="empty-desc">${escapeHtml(error.message || '请稍后重试')}</p>
      <button class="empty-action" type="button" data-retry>重试</button>
    </div>
  `;
}

export function renderDataPage() {
  const el = document.createElement('section');
  el.className = 'view-page settings-page data-page';
  el.innerHTML = header() + loadingContent();

  let summary = null;
  let lastExport = null;
  let pendingImportMode = 'merge';
  let exporting = false;

  el.addEventListener('click', (event) => {
    if (event.target.closest('[data-back]')) location.hash = '#/settings';
  });

  async function load() {
    const scrollY = window.scrollY;
    try {
      [summary, lastExport] = await Promise.all([
        getStorageSummary(),
        getLastExportAt()
      ]);
      if (!el.isConnected) return;
      el.innerHTML = header() + content(summary, lastExport);
      bind();
      window.scrollTo(0, scrollY);
    } catch (error) {
      console.error(error);
      if (!el.isConnected) return;
      el.innerHTML = header() + errorContent(error);
      el.querySelector('[data-retry]')?.addEventListener('click', () => {
        el.innerHTML = header() + loadingContent();
        load();
      });
    }
  }

  function bind() {
    el.querySelector('[data-export]')?.addEventListener('click', handleExport);

    el.querySelectorAll('[data-import]').forEach((button) => {
      button.addEventListener('click', () => {
        pendingImportMode = button.dataset.import;
        const input = el.querySelector('[data-import-file]');
        if (!input) return;
        input.value = '';
        input.click();
      });
    });

    el.querySelector('[data-import-file]')?.addEventListener('change', handleImportFile);
    el.querySelectorAll('[data-clean]').forEach((button) => {
      button.addEventListener('click', () => handleCleanup(button.dataset.clean));
    });
  }

  async function handleExport() {
    if (exporting) return;
    exporting = true;
    showToast('正在打包备份…', 2400);

    try {
      const result = await exportBackup();
      const large = result.size > LARGE_BACKUP_BYTES;

      showSheet({
        title: '备份已生成',
        body: `
          <p>大小 ${formatBytes(result.size)} · ${escapeHtml(result.filename)}</p>
          ${large
            ? `<p class="data-warning">备份较大，建议先清理旧图片。</p>`
            : ''}
          <p class="sheet-note">点击「保存 / 分享」可存到文件 App、iCloud 或发送给其他设备。</p>
        `,
        actionLabel: '保存 / 分享',
        cancelLabel: '关闭',
        onAction: async () => {
          try {
            const outcome = await shareBackupFile(result.blob, result.filename);
            if (outcome === 'cancel') {
              showToast('已取消保存');
              return false;
            }
            await markBackupExported(result.exportedAt);
            lastExport = result.exportedAt;
            showToast(`备份已保存 · ${formatBytes(result.size)}`);
            await load();
            return true;
          } catch (error) {
            console.error(error);
            showToast(error.message || '保存失败');
            return false;
          }
        }
      });
    } catch (error) {
      console.error(error);
      showToast(error.message || '导出失败');
    } finally {
      exporting = false;
    }
  }

  async function handleImportFile(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      showToast('正在读取备份…', 2200);
      const payload = await readBackupFile(file);
      const counts = summarizeBackupData(payload.data);
      const replacing = pendingImportMode === 'replace';
      const exported = payload.exportedAt
        ? `备份时间：${formatBackupTime(payload.exportedAt).replace('上次备份 ', '')}`
        : '备份文件没有时间信息';

      showSheet({
        title: replacing ? '覆盖导入这份备份？' : '导入这份备份？',
        body: `
          <div class="backup-summary">
            <span>联系人</span><strong>${counts.contacts} 位</strong>
            <span>聊天消息</span><strong>${counts.messages} 条</strong>
            <span>字卡</span><strong>${counts.cards} 张</strong>
            <span>信件</span><strong>${counts.letters} 封</strong>
            <span>功能记录</span><strong>${counts.entries} 条</strong>
            <span>图片</span><strong>${counts.media} 个</strong>
          </div>
          <p class="sheet-note">
            ${replacing
              ? '覆盖导入会先清空本机现有数据。'
              : '合并导入会保留本机较新的记录，不会重复。'}
            ${exported}
          </p>
        `,
        actionLabel: replacing ? '覆盖导入' : '合并导入',
        cancelLabel: '取消',
        danger: replacing,
        onAction: async () => {
          try {
            const stats = await importBackup(payload, { mode: pendingImportMode });
            await cancelAllReplies();
            clearSoundCache();
            await load();
            showToast(
              replacing
                ? `已覆盖导入 · ${stats.messages} 条消息`
                : `已合并 ${stats.contacts} 位联系人 · ${stats.messages} 条消息`
            );
            return true;
          } catch (error) {
            console.error(error);
            showToast(error.message || '导入失败');
            return false;
          }
        }
      });
    } catch (error) {
      console.error(error);
      showToast(error.message || '导入失败');
    }
  }

  async function handleCleanup(kind) {
    if (!summary || !el.isConnected) return;
    const cleanup = summary.cleanup;

    const specs = {
      thumbs: {
        title: '清理缩略图？',
        body: `<p>会删除图片的小尺寸缓存，约释放 <strong>${formatBytes(cleanup.thumbnails.bytes)}</strong>。</p><p class="sheet-note">聊天图片仍然可以查看，列表需要时会从原图重新生成缩略图。</p>`,
        action: clearThumbnails,
        label: '清理',
        toast: (result) => `已清理 ${result.count} 张缩略图 · ${formatBytes(result.freed)}`
      },
      old: {
        title: '压缩旧聊天图片？',
        body: `<p>把 ${cleanup.oldImages.days} 天前的聊天图片原图替换成缩略图，约释放 <strong>${formatBytes(cleanup.oldImages.bytes)}</strong>。</p><p class="sheet-note">聊天文字、联系人和字卡不受影响；旧图点开后会是较小的版本。</p>`,
        action: () => compressOldImages(),
        label: '压缩',
        toast: (result) => `已压缩 ${result.count} 张图片 · ${formatBytes(result.freed)}`
      },
      orphans: {
        title: '回收孤立图片？',
        body: `<p>删除没有被聊天、联系人或个人资料引用的图片，约释放 <strong>${formatBytes(cleanup.orphans.bytes)}</strong>。</p><p class="sheet-note">这项清理不会影响正在使用的聊天图片和头像。</p>`,
        action: reclaimOrphanMedia,
        label: '回收',
        toast: (result) => `已回收 ${result.count} 张图片 · ${formatBytes(result.freed)}`
      },
      messages: {
        title: '清空全部聊天记录？',
        body: `<p class="confirm-text">共 ${cleanup.messages.count} 条消息</p><p class="sheet-note">聊天文字和聊天图片会一起删除，联系人、头像和字卡会保留。此操作无法恢复，建议先导出备份。</p>`,
        action: async () => {
          const result = await clearChatData();
          await cancelAllReplies();
          return result;
        },
        label: '清空',
        danger: true,
        toast: (result) => `已清空 ${result.messages} 条消息 · ${formatBytes(result.freed)}`
      }
    };

    const spec = specs[kind];
    if (!spec) return;

    showSheet({
      title: spec.title,
      body: spec.body,
      actionLabel: spec.label,
      cancelLabel: '取消',
      danger: Boolean(spec.danger),
      onAction: async () => {
        try {
          showToast('正在清理…', 1400);
          const result = await spec.action();
          await load();
          showToast(spec.toast(result));
          return true;
        } catch (error) {
          console.error(error);
          showToast(error.message || '清理失败');
          return false;
        }
      }
    });
  }

  load();
  return el;
}
