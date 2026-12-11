import { STORES, readAll, writeMany } from './db.js';
import { clearMediaURL, deleteMedia } from './media.js';
import { deleteAllMessages } from './messages.js';

const OLD_IMAGE_DAYS = 30;

function jsonBytes(value) {
  try {
    return new Blob([JSON.stringify(value ?? null)]).size;
  } catch {
    return 0;
  }
}

function blobBytes(blob) {
  return blob?.size || 0;
}

function mediaBytes(record) {
  return record.bytes || blobBytes(record.blob) + blobBytes(record.thumbBlob);
}

async function readAllData() {
  return Promise.all([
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
}

function referencedMediaIds(messages, contacts, profile, entries = []) {
  const ids = new Set();
  for (const message of messages) {
    if (message.mediaId) ids.add(message.mediaId);
  }
  for (const contact of contacts) {
    if (contact.avatarMediaId) ids.add(contact.avatarMediaId);
  }
  for (const entry of entries) {
    if (entry.mediaId) ids.add(entry.mediaId);
  }
  if (profile?.avatarMediaId) ids.add(profile.avatarMediaId);
  return ids;
}

/** 存储占用、分类统计与可清理项。 */
export async function getStorageSummary(now = Date.now()) {
  const [meta, contacts, messages, cards, media, archives, summaries, letters, entries] = await readAllData();

  const profile = meta.find((record) => record.key === 'profile')?.value || null;
  const referenced = referencedMediaIds(messages, contacts, profile, entries);

  let mediaTotal = 0;
  let orphanCount = 0;
  let orphanBytes = 0;
  let thumbCount = 0;
  let thumbBytes = 0;
  let oldImageCount = 0;
  let oldImageBytes = 0;

  const cutoff = now - OLD_IMAGE_DAYS * 24 * 60 * 60 * 1000;

  for (const record of media) {
    const bytes = mediaBytes(record);
    mediaTotal += bytes;

    if (!referenced.has(record.id)) {
      orphanCount += 1;
      orphanBytes += bytes;
    }

    if (record.thumbBlob) {
      thumbCount += 1;
      thumbBytes += blobBytes(record.thumbBlob);
    }

    if (
      record.kind === 'chat'
      && !record.originalCleared
      && record.thumbBlob
      && Number(record.createdAt) < cutoff
    ) {
      oldImageCount += 1;
      oldImageBytes += Math.max(0, bytes - blobBytes(record.thumbBlob));
    }
  }

  const breakdown = {
    messages: { bytes: jsonBytes(messages), count: messages.length },
    media: { bytes: mediaTotal, count: media.length },
    cards: { bytes: jsonBytes(cards), count: cards.length },
    letters: { bytes: jsonBytes(letters), count: letters.length },
    entries: { bytes: jsonBytes(entries), count: entries.length },
    contacts: { bytes: jsonBytes(contacts), count: contacts.length },
    other: {
      bytes: jsonBytes(meta) + jsonBytes(archives) + jsonBytes(summaries),
      count: archives.length + summaries.length
    }
  };

  const total = Object.values(breakdown).reduce((sum, item) => sum + item.bytes, 0);

  let usage = null;
  let quota = null;
  try {
    const estimate = await navigator.storage?.estimate?.();
    usage = Number.isFinite(estimate?.usage) ? estimate.usage : null;
    quota = Number.isFinite(estimate?.quota) ? estimate.quota : null;
  } catch {
    usage = null;
    quota = null;
  }

  return {
    breakdown,
    total,
    usage,
    quota,
    counts: {
      contacts: contacts.length,
      messages: messages.length,
      cards: cards.length,
      media: media.length,
      letters: letters.length,
      entries: entries.length
    },
    cleanup: {
      thumbnails: { count: thumbCount, bytes: thumbBytes },
      oldImages: { count: oldImageCount, bytes: oldImageBytes, days: OLD_IMAGE_DAYS },
      orphans: { count: orphanCount, bytes: orphanBytes },
      messages: { count: messages.length, bytes: breakdown.messages.bytes }
    }
  };
}

/**
 * 清理缩略图。聊天图片下次显示时会从原图按需重新生成。
 */
export async function clearThumbnails() {
  const media = await readAll(STORES.MEDIA);
  const updates = [];
  let count = 0;
  let freed = 0;

  for (const record of media) {
    if (!record.thumbBlob) continue;

    const thumbBytes = blobBytes(record.thumbBlob);
    const nextBytes = Math.max(
      blobBytes(record.blob),
      (record.bytes || 0) - thumbBytes
    );

    updates.push({ ...record, thumbBlob: null, bytes: nextBytes });
    clearMediaURL(record.id);
    freed += thumbBytes;
    count += 1;
  }

  if (updates.length) await writeMany(STORES.MEDIA, updates);
  return { count, freed };
}

/**
 * 把 30 天前的聊天图片原图替换成缩略图，文字记录不变。
 */
export async function compressOldImages({ days = OLD_IMAGE_DAYS, now = Date.now() } = {}) {
  const media = await readAll(STORES.MEDIA);
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  const updates = [];
  let count = 0;
  let freed = 0;

  for (const record of media) {
    if (
      record.kind !== 'chat'
      || record.originalCleared
      || !record.blob
      || !record.thumbBlob
      || Number(record.createdAt) >= cutoff
    ) {
      continue;
    }

    const thumbBytes = blobBytes(record.thumbBlob);
    const oldBytes = mediaBytes(record);
    const thumbWidth = record.thumbWidth || record.width;
    const thumbHeight = record.thumbHeight || record.height;

    updates.push({
      ...record,
      blob: record.thumbBlob,
      thumbBlob: null,
      mime: 'image/jpeg',
      width: thumbWidth,
      height: thumbHeight,
      thumbWidth,
      thumbHeight,
      bytes: thumbBytes,
      originalCleared: true
    });

    clearMediaURL(record.id);
    freed += Math.max(0, oldBytes - thumbBytes);
    count += 1;
  }

  if (updates.length) await writeMany(STORES.MEDIA, updates);
  return { count, freed };
}

/** 删除没有被消息、联系人或个人资料引用的图片。 */
export async function reclaimOrphanMedia() {
  const [meta, contacts, messages, media, entries] = await Promise.all([
    readAll(STORES.META),
    readAll(STORES.CONTACTS),
    readAll(STORES.MESSAGES),
    readAll(STORES.MEDIA),
    readAll(STORES.ENTRIES)
  ]);

  const profile = meta.find((record) => record.key === 'profile')?.value || null;
  const referenced = referencedMediaIds(messages, contacts, profile, entries);
  let count = 0;
  let freed = 0;

  for (const record of media) {
    if (referenced.has(record.id)) continue;
    freed += mediaBytes(record);
    count += 1;
    await deleteMedia(record.id);
  }

  return { count, freed };
}

/** 清空聊天记录与聊天图片，联系人、字卡和头像保留。 */
export async function clearChatData() {
  const result = await deleteAllMessages();
  const contacts = await readAll(STORES.CONTACTS);

  if (contacts.length) {
    await writeMany(
      STORES.CONTACTS,
      contacts.map((contact) => ({
        ...contact,
        unread: 0,
        lastMessageAt: 0,
        nextReplyAt: null
      }))
    );
  }

  return result;
}

export { OLD_IMAGE_DAYS };
