import { getCardsByModule } from '../store/repos.js';
import { ensureSeed } from '../store/seed.js';
import {
  applyLetterActivity,
  getContact,
  getContacts,
  setLetterSchedule
} from '../store/contacts.js';
import { addLetter } from '../store/letters.js';
import {
  computeLetterDelayMs,
  pickLetterCardCount,
  pickLetterCards
} from './letter-logic.js';
import { playReceive } from './sound.js';
import { showToast } from '../components/toast.js';

const MAX_TIMEOUT = 2147483647;

const listeners = new Set();
const timers = new Map();
const tokens = new Map();

let startPromise = null;

function emit(event) {
  for (const listener of [...listeners]) {
    try {
      listener(event);
    } catch (error) {
      console.warn('信件事件处理失败', error);
    }
  }
}

export function subscribeLetterEvents(listener) {
  if (typeof listener !== 'function') return () => {};
  listeners.add(listener);
  return () => listeners.delete(listener);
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

async function loadLetterCards() {
  await ensureSeed().catch(() => {});
  const cards = await getCardsByModule('letter').catch(() => []);
  return cards.filter((card) => card.enabled !== false && String(card.text || '').trim());
}

async function deliverLetter(contactId, { token, catchUp = false } = {}) {
  if (token !== undefined && tokens.get(contactId) !== token) return;

  const contact = await getContact(contactId).catch(() => null);
  if (!contact) return;

  await setLetterSchedule(contactId, null).catch(() => {});
  if (token !== undefined && tokens.get(contactId) !== token) return;

  const cards = await loadLetterCards();
  const count = pickLetterCardCount(cards.length);
  if (!count) return;

  const picks = pickLetterCards(cards, count);
  if (!picks.length) return;
  if (token !== undefined && tokens.get(contactId) !== token) return;

  const letter = await addLetter(contactId, {
    direction: 'in',
    cards: picks.map((card) => ({ id: card.id, text: card.text })),
    meta: { cardCount: picks.length, catchUp },
    createdAt: Date.now()
  });

  await applyLetterActivity(contactId, {
    lastLetterAt: letter.createdAt,
    unreadDelta: 1
  }).catch(() => {});

  emit({ type: 'letter', contactId, letter });
  playReceive();
  showToast(`收到一封来自 ${contact.name} 的信`, 2600);
}

function scheduleTimer(contactId, at) {
  clearTimer(contactId);
  const token = bumpToken(contactId);
  const wait = Math.max(500, at - Date.now());

  const timer = setTimeout(() => {
    timers.delete(contactId);
    deliverLetter(contactId, { token }).catch((error) => {
      console.warn('信件发送失败', error);
    });
  }, Math.min(wait, MAX_TIMEOUT));

  timers.set(contactId, timer);
}

/** 用户寄出一封信后，安排梦角在 10～45 秒内回信。 */
export async function scheduleLetterReply(contactId) {
  try {
    const contact = await getContact(contactId);
    if (!contact) return null;

    const at = Date.now() + computeLetterDelayMs();
    await setLetterSchedule(contactId, at);
    scheduleTimer(contactId, at);
    return at;
  } catch (error) {
    console.warn('回信调度失败', error);
    return null;
  }
}

async function resumeLetterSchedules() {
  let contacts;
  try {
    contacts = await getContacts();
  } catch {
    return;
  }

  const now = Date.now();

  for (const contact of contacts) {
    if (!contact.letterReplyAt) continue;

    if (Number(contact.letterReplyAt) <= now) {
      clearTimer(contact.id);
      const token = bumpToken(contact.id);
      await deliverLetter(contact.id, { token, catchUp: true }).catch((error) => {
        console.warn('回信补收失败', error);
      });
    } else {
      scheduleTimer(contact.id, Number(contact.letterReplyAt));
    }
  }
}

function handleVisibility() {
  if (document.visibilityState === 'visible') {
    resumeLetterSchedules().catch((error) => {
      console.warn('恢复回信调度失败', error);
    });
  }
}

/** 启动时恢复未完成的回信，并在回到前台时补收。 */
export function startLetterEngine() {
  if (startPromise) return startPromise;

  startPromise = (async () => {
    try {
      await ensureSeed().catch(() => {});
      await resumeLetterSchedules();
    } catch (error) {
      console.warn('信箱引擎启动失败', error);
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibility);
    }
  })();

  return startPromise;
}
