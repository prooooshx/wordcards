import {
  STORES,
  openDB,
  readAll,
  readOne,
  writeOne,
  updateOne,
  transactionDone
} from './db.js';
import { letterPreview } from '../services/letter-logic.js';

let lastCreatedAt = 0;

function newId() {
  if (globalThis.crypto?.randomUUID) return `letter_${crypto.randomUUID()}`;
  return `letter_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

function nextTime(preferred) {
  const base = Number(preferred) || Date.now();
  lastCreatedAt = Math.max(base, lastCreatedAt + 1);
  return lastCreatedAt;
}

export function compareLetters(a, b) {
  if (a.createdAt !== b.createdAt) return a.createdAt - b.createdAt;
  return String(a.id).localeCompare(String(b.id));
}

/**
 * 新建一封信。
 * direction: out = 用户寄出，in = 梦角寄来。
 */
export async function addLetter(contactId, {
  direction = 'out',
  text = '',
  cards = [],
  meta = {},
  status = 'sent',
  createdAt
} = {}) {
  const userSide = direction === 'out';
  const letter = {
    id: newId(),
    contactId,
    direction: userSide ? 'out' : 'in',
    sender: userSide ? 'user' : 'contact',
    text: String(text || ''),
    cards: (Array.isArray(cards) ? cards : [])
      .map((card) => ({
        id: card.id || null,
        text: String(card.text || '').trim()
      }))
      .filter((card) => card.text),
    meta: meta && typeof meta === 'object' ? meta : {},
    createdAt: nextTime(createdAt),
    readAt: direction === 'out' ? nextTime(createdAt) : null,
    status
  };

  await writeOne(STORES.LETTERS, letter);
  return letter;
}

/** 所有信件，按时间倒序（最新在前）。 */
export async function getAllLetters() {
  const letters = await readAll(STORES.LETTERS);
  return letters.sort((a, b) => compareLetters(b, a));
}

export async function getLetter(id) {
  return readOne(STORES.LETTERS, id);
}

export async function getLettersForContact(contactId) {
  return readAll(
    STORES.LETTERS,
    'by_contact_time',
    IDBKeyRange.bound([contactId, 0], [contactId, Number.MAX_SAFE_INTEGER])
  ).then((letters) => letters.sort(compareLetters));
}

export async function markLetterRead(id, readAt = Date.now()) {
  return updateOne(STORES.LETTERS, id, (letter) => {
    if (letter.readAt) return letter;
    return { ...letter, readAt, status: 'read' };
  });
}

export async function deleteLettersForContact(contactId) {
  const letters = await getLettersForContact(contactId);
  if (!letters.length) return 0;

  const db = await openDB();
  const tx = db.transaction(STORES.LETTERS, 'readwrite');
  const store = tx.objectStore(STORES.LETTERS);
  for (const letter of letters) store.delete(letter.id);
  await transactionDone(tx);
  return letters.length;
}

export { letterPreview };
