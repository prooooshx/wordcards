import {
  STORES,
  openDB,
  readAll,
  readOne,
  writeOne,
  removeOne,
  updateOne,
  transactionDone
} from './db.js';

function newId(kind) {
  if (globalThis.crypto?.randomUUID) return `${kind}_${crypto.randomUUID()}`;
  return `${kind}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function compareEntries(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return String(a.id).localeCompare(String(b.id));
}

/** 通用条目：纪念日、朋友圈、占卜、梦、谷子、群聊消息等。 */
export async function addEntry(kind, data = {}) {
  const now = Date.now();
  const entry = {
    ...data,
    id: newId(kind),
    kind,
    createdAt: Number(data.createdAt) || now,
    updatedAt: now
  };
  await writeOne(STORES.ENTRIES, entry);
  return entry;
}

export async function getEntry(id) {
  return readOne(STORES.ENTRIES, id);
}

export async function getAllEntries() {
  const entries = await readAll(STORES.ENTRIES);
  return entries.sort(compareEntries);
}

export async function getEntries(kind, { descending = false } = {}) {
  const entries = await readAll(STORES.ENTRIES, 'by_kind', kind);
  entries.sort(compareEntries);
  return descending ? entries.reverse() : entries;
}

export async function getEntriesForDate(kind, date) {
  const entries = await readAll(
    STORES.ENTRIES,
    'by_kind_date',
    IDBKeyRange.only([kind, date])
  );
  return entries.sort(compareEntries);
}

export async function updateEntry(id, patch) {
  return updateOne(STORES.ENTRIES, id, (entry) => ({
    ...entry,
    ...patch,
    id: entry.id,
    kind: entry.kind,
    updatedAt: Date.now()
  }));
}

export async function deleteEntry(id) {
  await removeOne(STORES.ENTRIES, id);
  return id;
}

/** 联系人删除时，清理其朋友圈和群聊发言。 */
export async function deleteEntriesForContact(contactId) {
  const entries = await readAll(STORES.ENTRIES);
  const targets = entries.filter(
    (entry) => entry.authorId === contactId || entry.senderId === contactId
  );
  if (!targets.length) return 0;

  const db = await openDB();
  const tx = db.transaction(STORES.ENTRIES, 'readwrite');
  const store = tx.objectStore(STORES.ENTRIES);
  for (const entry of targets) store.delete(entry.id);
  await transactionDone(tx);
  return targets.length;
}
