import { getCardsByModule, getMeta, setMeta } from '../store/repos.js';
import { ensureSeed } from '../store/seed.js';
import {
  applyContactActivity,
  getContact,
  getContacts,
  markContactRead,
  setContactSchedule
} from '../store/contacts.js';
import {
  addMessage,
  addMessages,
  getRecentMessages,
  markUserMessagesRead
} from '../store/messages.js';
import {
  computeDelayMs,
  distributeTimes,
  isLongAbsence,
  pickBurstCount,
  pickReplyCards,
  randomInt,
  shouldReadNoReply
} from './reply-logic.js';
import { playReceive } from './sound.js';

const MAX_TIMEOUT = 2147483647;

const listeners = new Set();
const timers = new Map();
const tokens = new Map();

let activeContactId = null;
let lastOpenedAt = 0;
let startPromise = null;

function emit(event) {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch (error) {
      console.warn('回复引擎事件处理失败', error);
    }
  }
}

export function subscribeReplyEvents(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** 聊天页挂载/卸载时告知引擎，避免把正在看消息算成未读。 */
export function setActiveChat(contactId) {
  activeContactId = contactId || null;
  if (activeContactId) {
    markContactRead(activeContactId).catch(() => {});
  }
}

function isVisible() {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

function isChatActive(contactId) {
  return activeContactId === contactId && isVisible();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function bumpToken(contactId) {
  const next = (tokens.get(contactId) || 0) + 1;
  tokens.set(contactId, next);
  return next;
}

function clearTimer(contactId) {
  const timer = timers.get(contactId);
  if (timer) clearTimeout(timer);
  timers.delete(contactId);
}

function clearSchedule(contactId) {
  return setContactSchedule(contactId, null).catch(() => {});
}

function scheduleTimer(contactId, at) {
  clearTimer(contactId);
  const token = bumpToken(contactId);
  const wait = Math.max(400, at - Date.now());
  const timer = setTimeout(() => {
    timers.delete(contactId);
    deliver(contactId, { token }).catch((error) => {
      console.warn('回复发送失败', error);
    });
  }, Math.min(wait, MAX_TIMEOUT));
  timers.set(contactId, timer);
}

async function loadReplyCards(contact) {
  await ensureSeed().catch(() => {});
  const modules = Array.isArray(contact.reply?.cardModules) && contact.reply.cardModules.length
    ? contact.reply.cardModules
    : ['chat'];

  const lists = await Promise.all(
    modules.map((module) => getCardsByModule(module).catch(() => []))
  );

  return lists.flat().filter((card) => card.enabled !== false && String(card.text || '').trim());
}

async function loadRecentCardIds(contactId) {
  try {
    const recent = await getRecentMessages(contactId, 24);
    return recent
      .filter((message) => message.type === 'card' && message.cardId)
      .map((message) => message.cardId)
      .slice(-10);
  } catch {
    return [];
  }
}

async function markReadFor(contactId, readAt) {
  try {
    const updated = await markUserMessagesRead(contactId, readAt);
    if (updated.length) emit({ type: 'read', contactId, readAt, messages: updated });
  } catch (error) {
    console.warn('已读状态更新失败', error);
  }
}

function toMessage(card) {
  return {
    sender: 'contact',
    type: 'card',
    text: card.text,
    cardId: card.id,
    module: card.module,
    meta: { tags: Array.isArray(card.tags) ? card.tags.slice(0, 2) : [] },
    status: 'sent'
  };
}

async function finishBatch(contactId, messages) {
  if (!messages.length) return;
  const lastAt = messages[messages.length - 1].createdAt;
  const active = isChatActive(contactId);

  try {
    await applyContactActivity(contactId, {
      lastMessageAt: lastAt,
      unreadDelta: active ? 0 : messages.length
    });
    if (active) await markContactRead(contactId);
  } catch (error) {
    console.warn('联系人消息状态更新失败', error);
  }
}

/** 已读不回时补一条状态消息，让聊天里有明确反馈。 */
async function sendReadNoReplyStatus(contact, { catchUp, since, dueAt }, now) {
  const stillExists = await getContact(contact.id).catch(() => null);
  if (!stillExists) return;

  let createdAt = now;
  try {
    const latest = await getRecentMessages(contact.id, 1);
    const latestAt = latest[latest.length - 1]?.createdAt || 0;
    createdAt = Math.min(
      now,
      Math.max(latestAt + 1000, Number(dueAt) || 0, Number(since) || 0)
    );
  } catch {
    createdAt = now;
  }

  const data = {
    sender: 'contact',
    type: 'notice',
    text: '已读不回',
    meta: { kind: 'readNoReply' },
    status: 'sent',
    createdAt
  };

  const messages = catchUp
    ? await addMessages(contact.id, [data])
    : [await addMessage(contact.id, data)];

  emit({ type: 'messages', contactId: contact.id, messages });
  await finishBatch(contact.id, messages);
}

async function deliverCatchUp(contact, { since, dueAt }, now) {
  const cards = await loadReplyCards(contact);
  if (!cards.length) return;

  const recentIds = await loadRecentCardIds(contact.id);
  const longAbsence = isLongAbsence(now, since, dueAt);
  const count = longAbsence
    ? randomInt(1, 3)
    : Math.min(5, pickBurstCount(contact.reply));

  const picks = pickReplyCards(cards, {
    count,
    recentIds,
    preferTag: longAbsence ? '想念' : null
  });
  if (!picks.length) return;

  let latestAt = 0;
  try {
    const latest = await getRecentMessages(contact.id, 1);
    latestAt = latest[latest.length - 1]?.createdAt || 0;
  } catch {
    latestAt = 0;
  }

  const baseFrom = longAbsence
    ? now - 10 * 60 * 1000
    : Math.min(Math.max(Number(dueAt) || 0, Number(since) || 0), now - count * 1000);
  const from = Math.min(now - count * 1000, Math.max(baseFrom, latestAt + 1000));
  const times = distributeTimes(picks.length, Math.max(0, from), now);

  const stillExists = await getContact(contact.id).catch(() => null);
  if (!stillExists) return;

  const messages = await addMessages(
    contact.id,
    picks.map((card, index) => ({
      ...toMessage(card),
      createdAt: times[index]
    }))
  );

  emit({ type: 'messages', contactId: contact.id, messages });
  await finishBatch(contact.id, messages);
  playReceive();
}

async function deliverScheduled(contact, token) {
  const cards = await loadReplyCards(contact);
  if (!cards.length) return;

  const recentIds = await loadRecentCardIds(contact.id);
  const picks = pickReplyCards(cards, {
    count: pickBurstCount(contact.reply),
    recentIds
  });
  if (!picks.length) return;

  const created = [];
  emit({ type: 'typing', contactId: contact.id, typing: true });

  try {
    await sleep(900 + Math.random() * 1100);
    if (tokens.get(contact.id) !== token) return;

    for (let index = 0; index < picks.length; index += 1) {
      if (index > 0) {
        await sleep(1200 + Math.random() * 2600);
        if (tokens.get(contact.id) !== token) break;
      }

      const stillExists = await getContact(contact.id).catch(() => null);
      if (!stillExists) break;

      const message = await addMessage(contact.id, toMessage(picks[index]));
      created.push(message);
      emit({ type: 'messages', contactId: contact.id, messages: [message] });
      playReceive();
    }
  } finally {
    if (tokens.get(contact.id) === token) {
      emit({ type: 'typing', contactId: contact.id, typing: false });
    }
  }

  await finishBatch(contact.id, created);
}

/**
 * 生成一次回复。scheduled 时逐条延时发送；catchUp 时补写历史时间戳。
 */
async function deliver(contactId, {
  token,
  catchUp = false,
  since = 0,
  dueAt = 0
} = {}) {
  if (token !== undefined && tokens.get(contactId) !== token) return;

  let contact;
  try {
    contact = await getContact(contactId);
  } catch {
    return;
  }

  if (!contact) return;
  await clearSchedule(contactId);

  if (!contact.reply?.enabled) {
    emit({ type: 'typing', contactId, typing: false });
    return;
  }

  const now = Date.now();
  const readAt = catchUp
    ? Math.min(now, Math.max(Number(dueAt) || now, Number(since) || 0))
    : now;

  await markReadFor(contactId, readAt);

  if (shouldReadNoReply(contact.reply)) {
    await sendReadNoReplyStatus(contact, { catchUp, since, dueAt }, now);
    return;
  }

  if (catchUp) {
    await deliverCatchUp(contact, { since, dueAt }, now);
  } else {
    await deliverScheduled(contact, token);
  }
}

/** 清空聊天后取消所有待发送回复。 */
export async function cancelAllReplies() {
  let contacts = [];
  try {
    contacts = await getContacts();
  } catch {
    contacts = [];
  }

  for (const contact of contacts) {
    clearTimer(contact.id);
    bumpToken(contact.id);
    if (contact.nextReplyAt) await clearSchedule(contact.id);
  }
}

/** 用户发出任意消息后调用：安排下一次回复。 */
export async function notifyUserMessage(contactId) {
  try {
    const contact = await getContact(contactId);
    if (!contact) return;

    if (!contact.reply?.enabled) {
      clearTimer(contactId);
      bumpToken(contactId);
      await clearSchedule(contactId);
      emit({ type: 'typing', contactId, typing: false });
      return;
    }

    const at = Date.now() + computeDelayMs(contact.reply);
    await setContactSchedule(contactId, at);
    scheduleTimer(contactId, at);
  } catch (error) {
    console.warn('回复调度失败', error);
  }
}

async function resumeAll(since) {
  let contacts;
  try {
    contacts = await getContacts();
  } catch {
    return;
  }

  const now = Date.now();

  for (const contact of contacts) {
    if (!contact.reply?.enabled) {
      if (contact.nextReplyAt) await clearSchedule(contact.id);
      continue;
    }

    if (!contact.nextReplyAt) continue;

    if (contact.nextReplyAt <= now) {
      clearTimer(contact.id);
      const token = bumpToken(contact.id);
      await deliver(contact.id, {
        token,
        catchUp: true,
        since,
        dueAt: contact.nextReplyAt
      }).catch((error) => {
        console.warn('离线补收失败', error);
      });
    } else {
      scheduleTimer(contact.id, contact.nextReplyAt);
    }
  }
}

function saveOpenedTime() {
  lastOpenedAt = Date.now();
  setMeta('lastOpenedAt', lastOpenedAt).catch(() => {});
}

function handleVisibility() {
  if (document.visibilityState === 'hidden') {
    saveOpenedTime();
    return;
  }

  const since = lastOpenedAt || Date.now();
  lastOpenedAt = Date.now();
  setMeta('lastOpenedAt', lastOpenedAt).catch(() => {});
  resumeAll(since).catch((error) => {
    console.warn('恢复回复调度失败', error);
  });
}

/**
 * 启动时补收离开期间的到期回复，并恢复未到期的计时器。
 * 幂等，重复调用不会重复注册。
 */
export function startReplyEngine() {
  if (startPromise) return startPromise;

  startPromise = (async () => {
    try {
      const stored = Number(await getMeta('lastOpenedAt'));
      lastOpenedAt = Number.isFinite(stored) && stored > 0 ? stored : Date.now();
      await setMeta('lastOpenedAt', Date.now());
      await ensureSeed().catch(() => {});
      await resumeAll(lastOpenedAt);
    } catch (error) {
      console.warn('回复引擎启动失败', error);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', saveOpenedTime);
    }
  })();

  return startPromise;
}
