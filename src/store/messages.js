import {
  STORES,
  openDB,
  readAll,
  readOne,
  writeOne,
  writeMany,
  transactionDone,
  updateOne
} from './db.js';
import { deleteMedia } from './media.js';

const MAX_TEXT_LENGTH = 2000;
let lastCreatedAt = 0;

function newId() {
  if (globalThis.crypto?.randomUUID) return `msg_${crypto.randomUUID()}`;
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function nextTime(preferred) {
  const base = Number(preferred) || Date.now();
  lastCreatedAt = Math.max(base, lastCreatedAt + 1);
  return lastCreatedAt;
}

function contactRange(contactId) {
  return IDBKeyRange.bound(
    [contactId, 0],
    [contactId, Number.MAX_SAFE_INTEGER]
  );
}

/** 按 createdAt、id 稳定排序。 */
export function compareMessages(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return String(a.id).localeCompare(String(b.id));
}

export function messagePreview(message) {
  if (!message) return '';
  switch (message.type) {
    case 'image':
      return '[图片]';
    case 'sticker':
      return '[表情包]';
    case 'redpacket':
      return '[红包]';
    case 'gift':
      return '[礼物]';
    case 'pat':
      return message.text || '拍了拍你';
    case 'card':
      return message.text || '[字卡]';
    case 'notice':
      return message.text || '';
    default:
      return String(message.text || '').replace(/\s+/g, ' ').slice(0, 60);
  }
}

function buildMessage(contactId, data = {}, createdAt) {
  return {
    id: newId(),
    contactId,
    sender: data.sender === 'contact' || data.sender === 'system' ? data.sender : 'user',
    type: data.type || 'text',
    text: String(data.text ?? '').slice(0, MAX_TEXT_LENGTH),
    mediaId: data.mediaId || null,
    cardId: data.cardId || null,
    module: data.module || null,
    meta: data.meta && typeof data.meta === 'object' ? data.meta : {},
    createdAt,
    readAt: data.readAt || null,
    status: data.status || 'sent'
  };
}

/** 通过游标读取一批消息（按时间索引）。 */
async function readCursor(contactId, { before = null, limit = 60 } = {}) {
  const db = await openDB();
  const tx = db.transaction(STORES.MESSAGES, 'readonly');
  const index = tx.objectStore(STORES.MESSAGES).index('by_contact_time');
  const upper = before === null ? Number.MAX_SAFE_INTEGER : before;
  const range = IDBKeyRange.bound([contactId, 0], [contactId, upper], false, before !== null);
  const request = index.openCursor(range, 'prev');

  return new Promise((resolve, reject) => {
    const result = [];
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const cursor = request.result;
      if (!cursor || result.length >= limit) {
        resolve(result.reverse());
        return;
      }
      result.push(cursor.value);
      cursor.continue();
    };
  });
}

export async function addMessage(contactId, data = {}) {
  const message = buildMessage(contactId, data, nextTime(data.createdAt));
  await writeOne(STORES.MESSAGES, message);
  return message;
}

/**
 * 批量写入（补收回复用），createdAt 由调用方指定。
 * 传入数组按 createdAt 排序后返回。
 */
export async function addMessages(contactId, list = []) {
  let cursor = 0;
  const messages = list
    .map((data) => {
      cursor = Math.max(Number(data.createdAt) || Date.now(), cursor + 1);
      return buildMessage(contactId, data, cursor);
    })
    .sort(compareMessages);

  if (!messages.length) return [];
  await writeMany(STORES.MESSAGES, messages);
  lastCreatedAt = Math.max(lastCreatedAt, cursor);
  return messages;
}

export async function setMessageStatus(id, status) {
  return updateOne(STORES.MESSAGES, id, (message) => (
    message.status === 'read' ? message : { ...message, status }
  ));
}

export async function getRecentMessages(contactId, limit = 60) {
  return readCursor(contactId, { limit });
}

export async function getMessagesBefore(contactId, before, limit = 60) {
  if (!before) return [];
  return readCursor(contactId, { before, limit });
}

export async function getLastMessage(contactId) {
  const messages = await readCursor(contactId, { limit: 1 });
  return messages[0] || null;
}

/**
 * 把最近一批用户消息标记为已读，返回实际更新的消息。
 * 从最新往回扫，遇到已读的用户消息即停止，避免长聊天每次全表扫描。
 */
export async function markUserMessagesRead(contactId, readAt = Date.now()) {
  const db = await openDB();
  const tx = db.transaction(STORES.MESSAGES, 'readwrite');
  const index = tx.objectStore(STORES.MESSAGES).index('by_contact_time');
  const request = index.openCursor(contactRange(contactId), 'prev');
  const updated = [];
  let scanned = 0;

  request.onsuccess = () => {
    const cursor = request.result;
    if (!cursor || scanned >= 200) return;

    scanned += 1;
    const message = cursor.value;

    if (message.sender === 'user') {
      if (message.status === 'read') return;
      const next = { ...message, status: 'read', readAt };
      cursor.update(next);
      updated.push(next);
    }

    cursor.continue();
  };

  await transactionDone(tx);
  return updated;
}

/** 删除某联系人的全部聊天记录与图片，返回删除条数。 */
export async function deleteMessagesForContact(contactId) {
  const messages = await readAll(
    STORES.MESSAGES,
    'by_contact_time',
    contactRange(contactId)
  );

  if (!messages.length) return 0;

  const db = await openDB();
  const tx = db.transaction(STORES.MESSAGES, 'readwrite');
  const store = tx.objectStore(STORES.MESSAGES);
  for (const message of messages) store.delete(message.id);
  await transactionDone(tx);

  const mediaIds = new Set(
    messages.map((message) => message.mediaId).filter(Boolean)
  );
  await Promise.all([...mediaIds].map((id) => deleteMedia(id).catch(() => {})));

  return messages.length;
}

/** 清空全部聊天记录，并删除聊天图片。 */
export async function deleteAllMessages() {
  const messages = await readAll(STORES.MESSAGES);
  if (!messages.length) return { messages: 0, media: 0, freed: 0 };

  const db = await openDB();
  const tx = db.transaction(STORES.MESSAGES, 'readwrite');
  tx.objectStore(STORES.MESSAGES).clear();
  await transactionDone(tx);

  const mediaIds = [...new Set(messages.map((message) => message.mediaId).filter(Boolean))];
  let media = 0;
  let freed = 0;

  for (const id of mediaIds) {
    try {
      const record = await readOne(STORES.MEDIA, id);
      if (!record) continue;
      freed += record.bytes || record.blob?.size || 0;
      await deleteMedia(id);
      media += 1;
    } catch {
      // 单张图片删除失败不影响清空文字记录。
    }
  }

  return { messages: messages.length, media, freed };
}

export { MAX_TEXT_LENGTH };
