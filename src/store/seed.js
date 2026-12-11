import { DEFAULT_CARDS } from '../data/default-cards.js';
import { openDB, STORES } from './db.js';

export const SEED_VERSION = 2;

let seedPromise = null;

/** 幂等：首次启动写入系统字卡；之后只补缺失的系统卡，不动用户停用状态。 */
export function ensureSeed() {
  if (!seedPromise) {
    seedPromise = seed().catch((error) => {
      seedPromise = null;
      throw error;
    });
  }
  return seedPromise;
}

async function seed() {
  const db = await openDB();

  return new Promise((resolve, reject) => {
    const tx = db.transaction([STORES.META, STORES.CARDS], 'readwrite');
    const meta = tx.objectStore(STORES.META);
    const cards = tx.objectStore(STORES.CARDS);
    let inserted = 0;

    const versionRequest = meta.get('seedVersion');

    versionRequest.onsuccess = () => {
      const current = versionRequest.result?.value || 0;
      if (current >= SEED_VERSION) return;

      const keysRequest = cards.getAllKeys();
      keysRequest.onsuccess = () => {
        const existing = new Set(keysRequest.result);
        const missing = DEFAULT_CARDS.filter((card) => !existing.has(card.id));

        for (const card of missing) {
          cards.put(card);
          inserted += 1;
        }

        meta.put({ key: 'seedVersion', value: SEED_VERSION });
      };
    };

    tx.oncomplete = () => resolve({ inserted, version: SEED_VERSION });
    tx.onerror = () => reject(tx.error || new Error('系统字卡写入失败'));
    tx.onabort = () => reject(tx.error || new Error('系统字卡写入被取消'));
  });
}
