import {
  STORES,
  readAll,
  readOne,
  writeOne,
  removeOne,
  updateOne
} from './db.js';
import { getMeta, setMeta } from './repos.js';
import { todayKey } from '../utils/date.js';

const DEFAULT_REPLY = {
  enabled: true,
  delayMin: 1,
  delayMax: 30,
  burstMin: 1,
  burstMax: 3,
  readNoReplyChance: 0.1,
  cardModules: ['chat']
};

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
  description = ''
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
    reply: { ...DEFAULT_REPLY, cardModules: [...DEFAULT_REPLY.cardModules] },
    createdAt: now,
    updatedAt: now,
    lastMessageAt: now,
    unread: 0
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

    return next;
  });
}

export async function deleteContact(id) {
  const contact = await readOne(STORES.CONTACTS, id);
  if (!contact) return null;

  await removeOne(STORES.CONTACTS, id);

  const activeId = await getActiveContactId();
  if (activeId === id) {
    const contacts = await getContacts();
    await setActiveContactId(contacts[0]?.id || null);
  }

  return contact;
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
