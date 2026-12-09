import {
  STORES,
  readOne,
  readAll,
  writeOne,
  removeOne,
  updateOne
} from './db.js';

const MAX_TEXT_LENGTH = 500;
const MAX_TAGS = 8;
const MAX_TAG_LENGTH = 16;

function newId(prefix = 'card') {
  if (globalThis.crypto?.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeText(text) {
  return String(text ?? '').trim();
}

export function normalizeTags(input) {
  const raw = Array.isArray(input) ? input : String(input ?? '').split(/[,，、\s]+/);
  const seen = new Set();
  const tags = [];

  for (const item of raw) {
    const tag = String(item).trim().slice(0, MAX_TAG_LENGTH);
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    tags.push(tag);
    if (tags.length >= MAX_TAGS) break;
  }

  return tags;
}

function assertCardText(text) {
  const value = normalizeText(text);
  if (!value) throw new Error('字卡内容不能为空');
  if (value.length > MAX_TEXT_LENGTH) {
    throw new Error(`字卡内容最多 ${MAX_TEXT_LENGTH} 字`);
  }
  return value;
}

function sortCards(a, b) {
  const sourceOrder = (a.source === 'system' ? 0 : 1) - (b.source === 'system' ? 0 : 1);
  if (sourceOrder !== 0) return sourceOrder;
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return a.text.localeCompare(b.text, 'zh-CN');
}

export async function getMeta(key) {
  const record = await readOne(STORES.META, key);
  return record ? record.value : undefined;
}

export async function setMeta(key, value) {
  return writeOne(STORES.META, { key, value });
}

export async function getAllCards() {
  const cards = await readAll(STORES.CARDS);
  return cards.sort(sortCards);
}

export async function getCardsByModule(module) {
  const cards = await readAll(STORES.CARDS, 'by_module', module);
  return cards.sort(sortCards);
}

export async function getCard(id) {
  return readOne(STORES.CARDS, id);
}

export async function getCardStats() {
  const cards = await readAll(STORES.CARDS);
  const stats = {};

  for (const card of cards) {
    const item = stats[card.module] || { total: 0, enabled: 0, system: 0, custom: 0, disabled: 0 };
    item.total += 1;
    if (card.enabled) item.enabled += 1;
    else item.disabled += 1;
    if (card.source === 'system') item.system += 1;
    else item.custom += 1;
    stats[card.module] = item;
  }

  return stats;
}

export async function createCustomCard({ module, text, tags }) {
  const value = assertCardText(text);
  const now = Date.now();
  const card = {
    id: newId('card'),
    module,
    text: value,
    tags: normalizeTags(tags),
    source: 'custom',
    enabled: true,
    createdAt: now,
    updatedAt: now
  };

  await writeOne(STORES.CARDS, card);
  return card;
}

export async function updateCustomCard(id, { text, tags }) {
  const value = assertCardText(text);
  const normalizedTags = normalizeTags(tags);

  return updateOne(STORES.CARDS, id, (card) => {
    if (card.source !== 'custom') throw new Error('系统字卡不能编辑');
    return {
      ...card,
      text: value,
      tags: normalizedTags,
      updatedAt: Date.now()
    };
  });
}

export async function deleteCustomCard(id) {
  const card = await readOne(STORES.CARDS, id);
  if (!card) throw new Error('字卡不存在');
  if (card.source !== 'custom') throw new Error('系统字卡不能删除');
  await removeOne(STORES.CARDS, id);
  return id;
}

export async function setCardEnabled(id, enabled) {
  return updateOne(STORES.CARDS, id, (card) => ({
    ...card,
    enabled: Boolean(enabled),
    updatedAt: Date.now()
  }));
}

export { MAX_TEXT_LENGTH };
