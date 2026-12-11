import {
  STORES,
  openDB,
  readAll,
  writeMany,
  transactionDone
} from './db.js';
import {
  BACKUP_APP,
  BACKUP_SCHEMA_VERSION,
  shouldReplaceRecord,
  summarizeBackupData,
  validateBackupPayload
} from './backup-logic.js';
import { setLastExportAt } from './preferences.js';
import { todayKey } from '../utils/date.js';

const SENSITIVE_META = /(api[_-]?key|apikey|secret|token|password|credential)/i;

function allowedMeta(record) {
  return Boolean(
    record
    && typeof record.key === 'string'
    && record.key !== 'lastOpenedAt'
    && !SENSITIVE_META.test(record.key)
  );
}

/** AI 配置只导出模型/地址，API Key 留在本机。 */
function sanitizeMeta(record) {
  if (record?.key !== 'aiConfig' || !record.value || typeof record.value !== 'object') {
    return record;
  }
  const { apiKey, ...rest } = record.value;
  return { ...record, value: rest };
}

function bytesToBase64(bytes) {
  let binary = '';
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return btoa(binary);
}

async function blobToBase64(blob) {
  return bytesToBase64(new Uint8Array(await blob.arrayBuffer()));
}

function base64ToBlob(base64, mime) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) {
    bytes[index] = binary.charCodeAt(index);
  }
  return new Blob([bytes], { type: mime || 'application/octet-stream' });
}

async function buildBackupPayload() {
  const [meta, contacts, messages, cards, media, archives, summaries, letters, entries] = await Promise.all([
    readAll(STORES.META),
    readAll(STORES.CONTACTS),
    readAll(STORES.MESSAGES),
    readAll(STORES.CARDS),
    readAll(STORES.MEDIA),
    readAll(STORES.ARCHIVES),
    readAll(STORES.SUMMARIES),
    readAll(STORES.LETTERS),
    readAll(STORES.ENTRIES)
  ]);

  const mediaData = [];

  for (const record of media) {
    if (!record?.blob) continue;

    const item = {
      id: record.id,
      mime: record.mime || record.blob.type,
      kind: record.kind || 'chat',
      width: record.width,
      height: record.height,
      thumbWidth: record.thumbWidth,
      thumbHeight: record.thumbHeight,
      bytes: record.bytes,
      createdAt: record.createdAt,
      originalCleared: Boolean(record.originalCleared)
    };

    try {
      item.base64 = await blobToBase64(record.blob);
      if (record.thumbBlob) {
        item.thumbBase64 = await blobToBase64(record.thumbBlob);
      }
    } catch {
      continue;
    }

    mediaData.push(item);
  }

  return {
    app: BACKUP_APP,
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: Date.now(),
    data: {
      meta: meta.filter(allowedMeta).map(sanitizeMeta),
      contacts,
      messages,
      cards,
      media: mediaData,
      archives,
      summaries,
      letters,
      entries
    }
  };
}

/** 打包完整备份；支持时用 gzip 压缩。 */
export async function exportBackup() {
  const payload = await buildBackupPayload();
  const raw = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  let blob = raw;
  let compressed = false;

  if (typeof CompressionStream === 'function') {
    try {
      const stream = raw.stream().pipeThrough(new CompressionStream('gzip'));
      blob = new Blob([await new Response(stream).blob()], { type: 'application/gzip' });
      compressed = true;
    } catch {
      blob = raw;
      compressed = false;
    }
  }

  const date = todayKey().replaceAll('-', '');
  const filename = `wordcards-backup-${date}.json${compressed ? '.gz' : ''}`;

  return {
    blob,
    filename,
    size: blob.size,
    compressed,
    exportedAt: payload.exportedAt,
    counts: summarizeBackupData(payload.data)
  };
}

/** 生成后交给系统分享面板；不支持时退回浏览器下载。 */
export async function shareBackupFile(blob, filename) {
  const file = new File([blob], filename, {
    type: blob.type || 'application/octet-stream'
  });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: '字卡备份' });
      return 'share';
    } catch (error) {
      if (error?.name === 'AbortError') return 'cancel';
      // 其他分享错误继续尝试下载。
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  return 'download';
}

async function isGzipFile(file) {
  if (/\.gz$/i.test(file.name || '')) return true;
  try {
    const head = new Uint8Array(await file.slice(0, 2).arrayBuffer());
    return head[0] === 0x1f && head[1] === 0x8b;
  } catch {
    return false;
  }
}

/** 读取并校验备份文件，返回 { schemaVersion, data, exportedAt }。 */
export async function readBackupFile(file) {
  if (!file) throw new Error('请选择备份文件');

  let text;
  if (await isGzipFile(file)) {
    if (typeof DecompressionStream !== 'function') {
      throw new Error('当前浏览器不支持 .json.gz，请使用未压缩的 .json 备份');
    }
    try {
      const stream = file.stream().pipeThrough(new DecompressionStream('gzip'));
      text = await new Response(stream).text();
    } catch {
      throw new Error('备份文件解压失败，可能已损坏');
    }
  } else {
    text = await file.text();
  }

  let payload;
  try {
    payload = JSON.parse(text);
  } catch {
    throw new Error('备份文件不是有效的 JSON');
  }

  return validateBackupPayload(payload);
}

function mediaFromBackup(item) {
  if (!item?.id || typeof item.base64 !== 'string') return null;

  try {
    const { base64, thumbBase64, ...rest } = item;
    const blob = base64ToBlob(base64, item.mime);
    const thumbBlob = typeof thumbBase64 === 'string'
      ? base64ToBlob(thumbBase64, item.mime)
      : null;

    return {
      ...rest,
      blob,
      thumbBlob,
      bytes: Number(item.bytes) || blob.size + (thumbBlob?.size || 0)
    };
  } catch {
    return null;
  }
}

async function clearAllStores() {
  const db = await openDB();
  const names = [
    STORES.META,
    STORES.CONTACTS,
    STORES.MESSAGES,
    STORES.CARDS,
    STORES.MEDIA,
    STORES.ARCHIVES,
    STORES.SUMMARIES,
    STORES.LETTERS,
    STORES.ENTRIES
  ];
  const tx = db.transaction(names, 'readwrite');
  for (const name of names) tx.objectStore(name).clear();
  await transactionDone(tx);
}

async function mergeStore(storeName, incoming, keyPath = 'id') {
  const stats = { added: 0, updated: 0, skipped: 0 };
  if (!Array.isArray(incoming) || !incoming.length) return stats;

  const existing = await readAll(storeName);
  const current = new Map(existing.map((record) => [record[keyPath], record]));
  const writes = [];

  for (const item of incoming) {
    if (!item || item[keyPath] === undefined || item[keyPath] === null) {
      stats.skipped += 1;
      continue;
    }

    const old = current.get(item[keyPath]);
    if (!old) {
      writes.push(item);
      stats.added += 1;
    } else if (shouldReplaceRecord(item, old)) {
      writes.push(item);
      stats.updated += 1;
    } else {
      stats.skipped += 1;
    }
  }

  if (writes.length) await writeMany(storeName, writes);
  return stats;
}

/**
 * 导入备份。merge 保留本机较新的记录；replace 先清空全部数据。
 */
export async function importBackup(payload, { mode = 'merge' } = {}) {
  const validated = validateBackupPayload(payload);
  const data = validated.data;
  const replacing = mode === 'replace';

  const meta = (Array.isArray(data.meta) ? data.meta : [])
    .filter(allowedMeta)
    .map(sanitizeMeta);
  const mediaData = (Array.isArray(data.media) ? data.media : [])
    .map(mediaFromBackup)
    .filter(Boolean);

  if (replacing) await clearAllStores();
  if (meta.length) await writeMany(STORES.META, meta);

  const [contacts, messages, cards, media, archives, summaries, letters, entries] = await Promise.all([
    mergeStore(STORES.CONTACTS, data.contacts),
    mergeStore(STORES.MESSAGES, data.messages),
    mergeStore(STORES.CARDS, data.cards),
    mergeStore(STORES.MEDIA, mediaData),
    mergeStore(STORES.ARCHIVES, data.archives),
    mergeStore(STORES.SUMMARIES, data.summaries, 'contactId'),
    mergeStore(STORES.LETTERS, data.letters),
    mergeStore(STORES.ENTRIES, data.entries)
  ]);

  return {
    mode,
    meta: meta.length,
    media: media.added + media.updated,
    mediaSkipped: media.skipped,
    contacts: contacts.added + contacts.updated,
    messages: messages.added + messages.updated,
    cards: cards.added + cards.updated,
    archives: archives.added + archives.updated,
    summaries: summaries.added + summaries.updated,
    letters: letters.added + letters.updated,
    entries: entries.added + entries.updated
  };
}

/** 导出成功后记录备份时间。 */
export async function markBackupExported(timestamp = Date.now()) {
  return setLastExportAt(timestamp);
}
