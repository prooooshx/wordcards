import { addEntry, deleteEntry, getEntries } from './entries.js';

const KIND = 'favorite';

export async function getFavorites() {
  return getEntries(KIND, { descending: true });
}

export async function getFavoriteCardIds() {
  const favorites = await getFavorites();
  return new Set(favorites.map((item) => item.cardId).filter(Boolean));
}

/** 收藏/取消收藏一张字卡，返回最新状态。 */
export async function toggleFavoriteCard(card) {
  const favorites = await getFavorites();
  const found = favorites.find((item) => item.cardId === card.id);
  if (found) {
    await deleteEntry(found.id);
    return false;
  }

  await addEntry(KIND, {
    cardId: card.id,
    text: card.text,
    module: card.module,
    source: card.source
  });
  return true;
}

export async function removeFavorite(id) {
  await deleteEntry(id);
  return id;
}
