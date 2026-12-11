import {
  STORES,
  readAll,
  readOne,
  writeOne,
  removeOne,
  updateOne
} from './db.js';
import { getMeta, setMeta } from './repos.js';
import { deleteMessagesForContact } from './messages.js';
import { deleteLettersForContact } from './letters.js';
import { deleteEntriesForContact } from './entries.js';
import { todayKey } from '../utils/date.js';

const DEFAULT_REPLY = {
  enabled: true,
  delayMin: 3,
  delayMax: 30,
  burstMin: 1,
  burstMax: 3,
  readNoReplyChance: 0.1,
  cardModules: ['chat']
};

function clampInteger(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
}

function clampChance(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(1, Math.max(0, number));
}

/** 把表单/旧数据里的回复设置收敛到安全范围。 */
export function normalizeReply(input = {}, base = DEFAULT_REPLY) {
  const source = input && typeof input === 'object' ? input : {};

  const delayMin = clampInteger(source.delayMin, base.delayMin, 0, 300);
  const delayMax = Math.max(
    delayMin,
    clampInteger(source.delayMax, Math.max(base.delayMax, delayMin), 0, 300)
  );
  const burstMin = clampInteger(source.burstMin, base.burstMin, 1, 9);
  const burstMax = Math.max(
    burstMin,
    clampInteger(source.burstMax, Math.max(base.burstMax, burstMin), 1, 9)
  );

  return {
    enabled: 'enabled' in source ? Boolean(source.enabled) : base.enabled,
    delayMin,
    delayMax,
    burstMin,
    burstMax,
    readNoReplyChance: clampChance(source.readNoReplyChance, base.readNoReplyChance),
    cardModules: Array.isArray(source.cardModules) && source.cardModules.length
      ? source.cardModules.filter((item) => typeof item === 'string')
      : [...base.cardModules]
  };
}

function newId() {
  if (globalThis.crypto?.randomUUID) return `contact_${crypto.randomUUID()}`;
  return `contact_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value || ''));
}

export async function getContacts() {
  const contacts = await readAll(STORES.CONTACTS);
  return contacts.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
}

export async function getContact(id) {
  return readOne(STORES.CONTACTS, id);
}

export async function getActiveContactId() {
  return (await getMeta('activeContactId')) || null;
}

export async function setActiveContactId(id) {
  return setMeta('activeContactId', id || null);
}

export async function getActiveContact() {
  const [contacts, activeId] = await Promise.all([getContacts(), getActiveContactId()]);
  if (!contacts.length) return null;
  return contacts.find((contact) => contact.id === activeId) || contacts[0];
}

export async function createContact({
  name,
  avatarMediaId = null,
  relationLabel = '',
  togetherSince,
  description = '',
  reply
}) {
  const value = String(name || '').trim();
  if (!value) throw new Error('请填写联系人名称');
  if (value.length > 24) throw new Error('名称最多 24 个字');

  const date = togetherSince || todayKey();
  if (!validDate(date)) throw new Error('请选择在一起的日期');

  const now = Date.now();
  const contact = {
    id: newId(),
    name: value,
    avatarMediaId: avatarMediaId || null,
    relationLabel: String(relationLabel || '').trim().slice(0, 30),
    togetherSince: date,
    description: String(description || '').trim().slice(0, 500),
    reply: normalizeReply(reply),
    createdAt: now,
    updatedAt: now,
    lastMessageAt: now,
    unread: 0,
    nextReplyAt: null,
    letterUnread: 0,
    letterReplyAt: null,
    lastLetterAt: 0
  };

  await writeOne(STORES.CONTACTS, contact);

  const activeId = await getActiveContactId();
  if (!activeId) await setActiveContactId(contact.id);

  return contact;
}

export async function updateContact(id, patch) {
  return updateOne(STORES.CONTACTS, id, (contact) => {
    const next = { ...contact, updatedAt: Date.now() };

    if ('name' in patch) {
      const value = String(patch.name || '').trim();
      if (!value) throw new Error('请填写联系人名称');
      if (value.length > 24) throw new Error('名称最多 24 个字');
      next.name = value;
    }

    if ('avatarMediaId' in patch) {
      next.avatarMediaId = patch.avatarMediaId || null;
    }

    if ('relationLabel' in patch) {
      next.relationLabel = String(patch.relationLabel || '').trim().slice(0, 30);
    }

    if ('togetherSince' in patch) {
      if (!validDate(patch.togetherSince)) throw new Error('请选择在一起的日期');
      next.togetherSince = patch.togetherSince;
    }

    if ('description' in patch) {
      next.description = String(patch.description || '').trim().slice(0, 500);
    }

    if ('reply' in patch) {
      next.reply = normalizeReply(patch.reply, contact.reply || DEFAULT_REPLY);
    }

    return next;
  });
}

export async function deleteContact(id) {
  const contact = await readOne(STORES.CONTACTS, id);
  if (!contact) return null;

  await deleteMessagesForContact(id);
  await deleteLettersForContact(id);
  await deleteEntriesForContact(id);
  await removeOne(STORES.CONTACTS, id);

  const activeId = await getActiveContactId();
  if (activeId === id) {
    const contacts = await getContacts();
    await setActiveContactId(contacts[0]?.id || null);
  }

  return contact;
}

/** 记录待回复时间；回复引擎重启后会据此补收。 */
export async function setContactSchedule(id, nextReplyAt) {
  return updateOne(STORES.CONTACTS, id, (contact) => ({
    ...contact,
    nextReplyAt: nextReplyAt || null
  }));
}

/** 更新最后消息时间与未读数。 */
export async function applyContactActivity(
  id,
  { lastMessageAt = 0, unreadDelta = 0, markRead = false } = {}
) {
  return updateOne(STORES.CONTACTS, id, (contact) => ({
    ...contact,
    lastMessageAt: Math.max(contact.lastMessageAt || 0, Number(lastMessageAt) || 0),
    unread: markRead
      ? 0
      : Math.max(0, (contact.unread || 0) + Number(unreadDelta || 0))
  }));
}

export async function markContactRead(id) {
  return updateOne(STORES.CONTACTS, id, (contact) => {
    if (!contact.unread && contact.lastReadAt) return { ...contact, unread: 0 };
    return { ...contact, unread: 0, lastReadAt: Date.now() };
  });
}

export async function setLetterSchedule(id, replyAt) {
  return updateOne(STORES.CONTACTS, id, (contact) => ({
    ...contact,
    letterReplyAt: replyAt || null
  }));
}

export async function applyLetterActivity(id, {
  lastLetterAt = 0,
  unreadDelta = 0
} = {}) {
  return updateOne(STORES.CONTACTS, id, (contact) => ({
    ...contact,
    lastLetterAt: Math.max(contact.lastLetterAt || 0, Number(lastLetterAt) || 0),
    letterUnread: Math.max(0, (contact.letterUnread || 0) + Number(unreadDelta || 0))
  }));
}

export async function getProfile() {
  const value = await getMeta('profile');
  return {
    name: value?.name || '我',
    avatarMediaId: value?.avatarMediaId || null
  };
}

export async function saveProfile({ name, avatarMediaId }) {
  const profile = {
    name: String(name || '').trim().slice(0, 24) || '我',
    avatarMediaId: avatarMediaId || null
  };
  await setMeta('profile', profile);
  return profile;
}

export { DEFAULT_REPLY };
