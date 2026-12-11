const DB_NAME = 'wordcards';
const DB_VERSION = 3;

export const STORES = {
  META: 'meta',
  CONTACTS: 'contacts',
  MESSAGES: 'messages',
  CARDS: 'cards',
  MEDIA: 'media',
  ARCHIVES: 'archives',
  SUMMARIES: 'summaries',
  LETTERS: 'letters',
  ENTRIES: 'entries'
};

let dbPromise = null;

/** 打开数据库；所有 store 在 v1 一次性建好，后续升级只需加索引/字段。 */
export function openDB() {
  if (dbPromise) return dbPromise;

  if (!('indexedDB' in globalThis)) {
    return Promise.reject(new Error('当前浏览器不支持本地数据库'));
  }

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains(STORES.CONTACTS)) {
        const store = db.createObjectStore(STORES.CONTACTS, { keyPath: 'id' });
        store.createIndex('by_lastMessageAt', 'lastMessageAt');
      }

      if (!db.objectStoreNames.contains(STORES.MESSAGES)) {
        const store = db.createObjectStore(STORES.MESSAGES, { keyPath: 'id' });
        store.createIndex('by_contact_time', ['contactId', 'createdAt']);
        store.createIndex('by_time', 'createdAt');
      }

      if (!db.objectStoreNames.contains(STORES.CARDS)) {
        const store = db.createObjectStore(STORES.CARDS, { keyPath: 'id' });
        store.createIndex('by_module', 'module');
        store.createIndex('by_module_source', ['module', 'source']);
        store.createIndex('by_updatedAt', 'updatedAt');
      }

      if (!db.objectStoreNames.contains(STORES.MEDIA)) {
        const store = db.createObjectStore(STORES.MEDIA, { keyPath: 'id' });
        store.createIndex('by_createdAt', 'createdAt');
      }

      if (!db.objectStoreNames.contains(STORES.ARCHIVES)) {
        const store = db.createObjectStore(STORES.ARCHIVES, { keyPath: 'id' });
        store.createIndex('by_month', 'month');
      }

      if (!db.objectStoreNames.contains(STORES.SUMMARIES)) {
        db.createObjectStore(STORES.SUMMARIES, { keyPath: 'contactId' });
      }

      if (!db.objectStoreNames.contains(STORES.LETTERS)) {
        const store = db.createObjectStore(STORES.LETTERS, { keyPath: 'id' });
        store.createIndex('by_contact_time', ['contactId', 'createdAt']);
        store.createIndex('by_time', 'createdAt');
      }

      if (!db.objectStoreNames.contains(STORES.ENTRIES)) {
        const store = db.createObjectStore(STORES.ENTRIES, { keyPath: 'id' });
        store.createIndex('by_kind', 'kind');
        store.createIndex('by_kind_date', ['kind', 'date']);
        store.createIndex('by_time', 'createdAt');
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error || new Error('数据库打开失败'));
    };

    request.onblocked = () => {
      console.warn('数据库升级被其他页面阻塞，请关闭其他标签页');
    };
  });

  return dbPromise;
}

export function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function transactionDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('事务已取消'));
  });
}

export async function readOne(storeName, key) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readonly');
  return requestToPromise(tx.objectStore(storeName).get(key));
}

export async function readAll(storeName, indexName = null, query = null) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readonly');
  const store = tx.objectStore(storeName);
  const source = indexName ? store.index(indexName) : store;
  const request = query === null ? source.getAll() : source.getAll(query);
  return requestToPromise(request);
}

export async function readAllKeys(storeName) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readonly');
  return requestToPromise(tx.objectStore(storeName).getAllKeys());
}

export async function writeOne(storeName, value) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).put(value);
  await transactionDone(tx);
  return value;
}

export async function writeMany(storeName, values) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  for (const value of values) store.put(value);
  await transactionDone(tx);
  return values.length;
}

export async function removeOne(storeName, key) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  tx.objectStore(storeName).delete(key);
  await transactionDone(tx);
  return key;
}

/** 在同一个事务里读取、修改、写回，避免并发覆盖。 */
export async function updateOne(storeName, key, updater) {
  const db = await openDB();
  const tx = db.transaction(storeName, 'readwrite');
  const store = tx.objectStore(storeName);
  const request = store.get(key);
  let found = false;
  let updated = null;
  let failure = null;

  request.onsuccess = () => {
    const current = request.result;
    if (!current) return;
    found = true;
    try {
      updated = updater(current);
      if (updated) store.put(updated);
    } catch (error) {
      failure = error;
    }
  };

  await transactionDone(tx);
  if (failure) throw failure;
  if (!found) throw new Error('记录不存在');
  if (!updated) throw new Error('更新失败');
  return updated;
}
